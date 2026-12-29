"""Estimate a per-song lyric timing offset from the actual audio with Whisper.

Downloads the song audio with yt-dlp, transcribes word timestamps with
faster-whisper, aligns them to LRCLIB's word-synced lyrics and reports the
median offset (audio_time - lyric_time) in seconds.

Usage (with the whisper venv Python):
    python calibrate.py <videoId-or-url> [--audio path] [--model base.en]
"""

from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import wave
from pathlib import Path

import numpy as np
import yaml


def log(*args: object) -> None:
    print(*args, file=sys.stderr, flush=True)


def write_cookies_file(dest: Path) -> Path | None:
    candidates = []
    if os.environ.get("YTM_BROWSER_JSON"):
        candidates.append(Path(os.environ["YTM_BROWSER_JSON"]))
    candidates.append(Path(__file__).resolve().parent.parent / "ytm-curator" / "data" / "browser.json")
    for src in candidates:
        try:
            data = json.loads(src.read_text(encoding="utf-8"))
        except Exception:
            continue
        cookie = data.get("cookie") or ""
        if not cookie:
            continue
        lines = ["# Netscape HTTP Cookie File"]
        exp = str(int(time.time()) + 86400 * 30)
        for part in cookie.split(";"):
            part = part.strip()
            if not part or "=" not in part:
                continue
            name, value = part.split("=", 1)
            domain = "music.youtube.com" if name.startswith("__Host-") else ".youtube.com"
            secure = "TRUE" if name.startswith("__Secure") or name.startswith("__Host") else "FALSE"
            lines.append("\t".join([domain, "TRUE", "/", secure, exp, name, value]))
        dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return dest
    return None


def yt_dlp_base(cookies: Path | None) -> list[str]:
    cmd = ["yt-dlp", "--no-playlist", "--no-progress", "--no-warnings"]
    if cookies:
        cmd += ["--cookies", str(cookies)]
    cmd += ["--no-js-runtimes", "--js-runtimes", "node"]
    return cmd


def download_audio(url: str, workdir: Path, cookies: Path | None) -> tuple[Path, str, str, float]:
    out_tpl = str(workdir / "audio.%(ext)s")
    dl_args = [
        "-f", "bestaudio/best",
        "--no-simulate",
        "--print", "after_move:OC_META:%(track)s\t%(artist)s\t%(duration)s",
        "-o", out_tpl,
        url,
    ]
    res = subprocess.run(yt_dlp_base(cookies) + dl_args, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
    if res.returncode != 0:
        # Saved cookies can be signed out / not entitled to streams (yt-dlp only sees storyboards).
        # Fall back to cookie-less alternate clients that still serve audio.
        log("yt-dlp with cookies failed; retrying with alternate clients:", (res.stderr or "").strip().splitlines()[-1:] or "")
        alt_cmd = ["yt-dlp", "--no-playlist", "--no-progress", "--no-warnings",
                   "--no-js-runtimes", "--js-runtimes", "node",
                   "--extractor-args", "youtube:player_client=android_vr,ios"] + dl_args
        res = subprocess.run(alt_cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
    if res.returncode != 0:
        raise RuntimeError("yt-dlp download failed: " + (res.stderr or "")[-300:])
    meta_line = next((ln for ln in res.stdout.splitlines() if ln.startswith("OC_META:")), "")
    parts = meta_line[len("OC_META:"):].split("\t") if meta_line else []
    title = parts[0].strip() if len(parts) > 0 else ""
    artist = parts[1].strip() if len(parts) > 1 else ""
    try:
        duration = float(parts[2]) if len(parts) > 2 else 0.0
    except ValueError:
        duration = 0.0
    files = sorted(
        (p for p in workdir.rglob("audio.*") if p.is_file() and p.suffix != ".txt"),
        key=lambda p: p.stat().st_size,
        reverse=True,
    )
    if not files:
        raise RuntimeError("yt-dlp produced no audio file: " + (res.stdout or "")[-200:])
    return files[0], title, artist, duration


def to_wav(src: Path, dest: Path) -> None:
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(dest)]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    if res.returncode != 0:
        raise RuntimeError("ffmpeg failed: " + (res.stderr or "")[-200:])


def read_wav_float(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def transcribe(wav: Path, model_name: str) -> list[dict]:
    from faster_whisper import WhisperModel

    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    audio = read_wav_float(wav)
    segments, _info = model.transcribe(audio, language="en", word_timestamps=True, beam_size=5, vad_filter=False)
    words: list[dict] = []
    for seg in segments:
        for w in seg.words or []:
            words.append({"start": float(w.start), "word": str(w.word)})
    return words


def fetch_lrclib(title: str, artist: str, duration: float) -> dict | None:
    def get_json(url: str):
        req = urllib.request.Request(url, headers={"User-Agent": "opencode-ytm-lyrics/1.0", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=15) as res:
            return json.loads(res.read().decode("utf-8"))

    params = urllib.parse.urlencode({"artist_name": artist, "track_name": title})
    try:
        d = get_json("https://lrclib.net/api/get?" + params)
        if isinstance(d, dict) and d.get("lyricsfile"):
            return d
    except Exception:
        pass
    try:
        arr = get_json("https://lrclib.net/api/search?" + params)
    except Exception:
        return None
    if not isinstance(arr, list):
        return None
    cands = [x for x in arr if isinstance(x, dict) and x.get("lyricsfile")]
    if not cands:
        return None
    cands.sort(key=lambda x: abs(float(x.get("duration") or 0) - duration))
    return cands[0]


def lyric_words_from_file(lyricsfile: str) -> list[dict]:
    doc = yaml.safe_load(lyricsfile) or {}
    out: list[dict] = []
    for line in doc.get("lines") or []:
        for w in line.get("words") or []:
            if w and w.get("text") and w.get("start_ms") is not None:
                out.append({"raw": str(w["text"]), "start": float(w["start_ms"]) / 1000.0})
    return out


def norm(text: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", text.lower().replace("\u2019", "'"))


def align_offset(lwords: list[dict], wwords: list[dict]) -> dict:
    ln = [norm(w["raw"]) for w in lwords]
    wn = [norm(w["word"]) for w in wwords]
    lidx = [i for i, x in enumerate(ln) if x]
    widx = [i for i, x in enumerate(wn) if x]
    ln = [ln[i] for i in lidx]
    wn = [wn[i] for i in widx]
    sm = difflib.SequenceMatcher(None, ln, wn, autojunk=False)
    deltas: list[tuple[float, float]] = []
    for block in sm.get_matching_blocks():
        for k in range(block.size):
            li = lidx[block.a + k]
            wi = widx[block.b + k]
            lyr_t = lwords[li]["start"]
            wh_t = wwords[wi]["start"]
            deltas.append((lyr_t, wh_t - lyr_t))
    if not deltas:
        raise RuntimeError("no lyric words matched the transcript")
    vals = [d for _, d in deltas]
    med = statistics.median(vals)
    inliers = [d for d in vals if abs(d - med) <= 1.5]
    offset = statistics.median(inliers) if inliers else med
    mad = statistics.median([abs(d - offset) for d in inliers]) if inliers else 0.0
    quarters = []
    for q in range(4):
        chunk = deltas[int(len(deltas) * q / 4): int(len(deltas) * (q + 1) / 4)]
        chunk_in = [d for _, d in chunk if abs(d - offset) <= 1.5]
        if chunk_in:
            quarters.append(round(statistics.median(chunk_in), 2))
    confidence = "high" if len(inliers) >= 15 and mad <= 0.35 else ("medium" if len(inliers) >= 8 and mad <= 0.6 else "low")
    return {
        "offset_sec": round(offset, 2),
        "matched_words": len(deltas),
        "inliers": len(inliers),
        "mad_sec": round(mad, 2),
        "quarter_offsets": quarters,
        "confidence": confidence,
        "match_ratio": round(sm.ratio(), 3),
    }


def video_id_from(value: str) -> tuple[str, str]:
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", value):
        return value, f"https://music.youtube.com/watch?v={value}"
    m = re.search(r"(?:[?&]v=|youtu\.be/)([A-Za-z0-9_-]{11})", value)
    if not m:
        raise SystemExit("Could not find a YouTube video id in: " + value)
    return m.group(1), value


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--audio", help="Use an existing audio file instead of downloading")
    ap.add_argument("--model", default="base.en")
    ap.add_argument("--title", default="")
    ap.add_argument("--artist", default="")
    ap.add_argument("--duration", type=float, default=0.0)
    args = ap.parse_args()

    vid, url = video_id_from(args.video)
    work = Path(tempfile.mkdtemp(prefix="oc-align-"))
    try:
        cookies = write_cookies_file(work / "cookies.txt")
        title, artist, duration = args.title, args.artist, args.duration
        if args.audio:
            audio_path = Path(args.audio)
        else:
            audio_path, meta_title, meta_artist, meta_duration = download_audio(url, work, cookies)
            title = title or meta_title
            artist = artist or meta_artist
            duration = duration or meta_duration
        if not title or not artist:
            raise SystemExit("Could not determine title/artist; pass --title and --artist")
        lr = fetch_lrclib(title, artist, duration)
        if not lr:
            raise SystemExit("No word-synced lyrics found on LRCLIB for " + title)
        lwords = lyric_words_from_file(lr.get("lyricsfile") or "")
        if not lwords:
            raise SystemExit("LRCLIB lyricsfile has no timed words for " + title)
        wav = work / "audio16k.wav"
        to_wav(audio_path, wav)
        wwords = transcribe(wav, args.model)
        result = align_offset(lwords, wwords)
        result.update({"videoId": vid, "title": lr.get("trackName") or title, "artist": lr.get("artistName") or artist})
        print(json.dumps(result, ensure_ascii=False))
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
