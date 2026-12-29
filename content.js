(() => {
  if (window.__ocAllInOne || document.getElementById('oc-all-style') || document.getElementById('oc-synced-lyrics')) return;
  window.__ocAllInOne = true;

  const style = document.createElement('style');
  style.id = 'oc-all-style';
  style.textContent = `
    html, body {
      background-color: rgb(var(--oc-amb-bg, 18, 16, 14)) !important;
      background-image:
        radial-gradient(ellipse 48% 60% at 62% 50%, rgba(var(--oc-amb-1, 143, 82, 24), 0.46) 0%, rgba(var(--oc-amb-1, 143, 82, 24), 0.18) 42%, transparent 72%),
        radial-gradient(ellipse 40% 52% at 27% 60%, rgba(var(--oc-amb-2, 90, 48, 22), 0.34) 0%, transparent 72%),
        radial-gradient(ellipse 95% 100% at 50% 45%, rgba(var(--oc-amb-dark, 36, 28, 22), 0.78) 0%, rgba(8, 8, 12, 0.94) 74%, #050507 100%) !important;
      background-attachment: fixed !important;
      background-repeat: no-repeat !important;
    }
    ytmusic-app, ytmusic-app-layout, ytmusic-player-page { background: transparent !important; background-color: transparent !important; }
    ytmusic-nav-bar, ytmusic-mini-guide-renderer, ytmusic-guide-renderer { background: transparent !important; }
    ytmusic-player {
      transform: translate(-60px, 0) scale(0.64) !important;
      transform-origin: center center !important;
    }
    ytmusic-miniplayer { z-index: 6000 !important; }
    tp-yt-iron-dropdown, tp-yt-paper-dialog { z-index: 6500 !important; }
    @media (min-width: 1600px) {
      ytmusic-player { transform: translate(-80px, 0) scale(0.56) !important; }
    }
    @media (max-width: 999px) {
      ytmusic-player { transform: translate(-180px, 200px) scale(0.62) !important; }
    }
    ytmusic-player #song-image, ytmusic-player #song-image img, ytmusic-player #song-media-window { border-radius: 8px !important; }
    ytmusic-description-shelf-renderer.oc-synced-on .non-expandable.description,
    ytmusic-description-shelf-renderer.oc-synced-on #description-button,
    ytmusic-description-shelf-renderer.oc-synced-on .footer,
    ytmusic-description-shelf-renderer.oc-synced-on .strapline-wrapper { display:none !important; }
    #oc-synced-lyrics {
      position: fixed; top: 158px; bottom: 84px;
      left: 52.7vw; right: 2.5vw;
      z-index: 5000; pointer-events: none; overflow: hidden;
      color: #fff; font-family: "YouTube Sans", "YT Sans", "Roboto", "Segoe UI", system-ui, sans-serif;
      -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 9%, black 86%, transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0%, black 9%, black 86%, transparent 100%);
      opacity: 0; visibility: hidden; transition: opacity .35s ease, visibility .35s ease;
    }
    #oc-synced-lyrics.oc-visible { opacity: 1; visibility: visible; }
    #oc-synced-lyrics .oc-inner { will-change: transform; transition: transform .7s cubic-bezier(.22,.61,.36,1); padding: 26px 0; }
    #oc-synced-lyrics .oc-line {
      position: relative;
      font-size: clamp(22px, 2.05vw, 36px); font-weight: 500; line-height: 1.32; letter-spacing: -0.005em;
      padding: clamp(12px, 1vw, 20px) 0; color: rgba(255,255,255,0.42); opacity: 1;
      transition: color .5s ease, opacity .5s ease, text-shadow .5s ease;
      pointer-events: auto !important; cursor: pointer !important; user-select: none !important;
    }
    #oc-synced-lyrics .oc-line:hover { color: rgba(255,255,255,0.72) !important; }
    #oc-synced-lyrics .oc-line.oc-past { color: rgba(255,255,255,0.31); }
    #oc-synced-lyrics .oc-line.oc-active { color: rgba(255,255,255,0.9); text-shadow: 0 0 26px rgba(255,255,255,.10); }
    #oc-synced-lyrics .oc-line.oc-active.oc-karaoke {
      color: rgba(255,255,255,0.32) !important;
      font-weight: 700 !important;
      text-shadow: none !important;
    }
    #oc-synced-lyrics .oc-kseg {
      display: block; position: relative; width: fit-content; max-width: 100%;
    }
    #oc-synced-lyrics .oc-kseg[data-oc-ktext]::after {
      content: attr(data-oc-ktext);
      position: absolute; left: 0; right: 0; top: 0;
      color: #fff; font: inherit; letter-spacing: inherit; line-height: inherit;
      white-space: inherit; overflow-wrap: inherit; word-break: inherit; text-align: inherit;
      pointer-events: none; clip-path: inset(0 calc(100% - var(--oc-k-fill, 0%)) 0 0);
      text-shadow: 0 0 22px rgba(255,255,255,.10);
    }
    #oc-synced-lyrics .oc-line.oc-note { font-size: .76em; color: rgba(255,255,255,0.36); padding-top: 4px; padding-bottom: 4px; }
    #oc-synced-lyrics .oc-line.oc-note.oc-active { color: rgba(255,255,255,0.62); text-shadow: none; }
  `;
  document.head.appendChild(style);

  // ---------- volume wheel: 1% per notch over the YTM volume popup ----------
  (() => {
    if (window.__ocYtmVolumeWheel) return;
    window.__ocYtmVolumeWheel = true;
    const STEP = 1;
    const SEL = 'input[aria-label="Volume"], tp-yt-paper-slider[aria-label="Volume"]';
    const handler = (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const volHost = t.closest(SEL + ', [class*="VolumePopup"], [class*="volumePopup"], [class*="volume-popup"], [class*="volume-slider"], [class*="expand-volume-slider"], yt-slider-shape');
      if (!volHost) return;
      const slider = volHost.matches(SEL) ? volHost : (t.closest(SEL) || volHost.querySelector(SEL) || null);
      if (!slider) return;
      const rect = slider.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const dir = e.deltaY < 0 ? 1 : e.deltaY > 0 ? -1 : 0;
      if (!dir) return;
      const min = Number(slider.min) || 0;
      const max = Number(slider.max) || 100;
      const cur = Number(slider.value);
      if (!Number.isFinite(cur)) return;
      const next = Math.min(max, Math.max(min, cur + dir * STEP));
      if (next === cur) return;
      if (slider.tagName === 'INPUT') {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(slider, String(next));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        // YTM's volume slider is a Polymer paper-slider (step=5, snaps). Drop the step to 1
        // so an exact 1% value sticks, then fire the "change" event YTM listens to on drag.
        if (Number(slider.step) !== STEP) slider.step = STEP;
        slider.value = next;
        slider.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      }
    };
    window.addEventListener('wheel', handler, { capture: true, passive: false });
  })();

  // ---------- lyrics overlay ----------
  const root = document.createElement('div');
  root.id = 'oc-synced-lyrics';
  const inner = document.createElement('div');
  inner.className = 'oc-inner';
  root.appendChild(inner);
  document.body.appendChild(root);

  const cache = new Map();
  let rows = [], lineEls = [], activeIdx = -1, currentKey = '', trackDuration = 0, karaokeEl = null;
  let karaokeRows = [], karaokeHost = null, karaokeText = '';
  let currentVideoId = '', currentOffset = 0, offsetsRaw = '', offsetsCache = {};
  function getOffsets() {
    try {
      const raw = localStorage.getItem('ocSyncOffsets') || '';
      if (raw !== offsetsRaw) {
        offsetsRaw = raw;
        offsetsCache = raw ? (JSON.parse(raw) || {}) : {};
      }
    } catch (e) { offsetsCache = {}; }
    return offsetsCache;
  }
  function getOffset(vid) {
    if (!vid) return 0;
    const o = Number(getOffsets()[vid]);
    return Number.isFinite(o) ? o : 0;
  }

  function getVideo() {
    const vids = Array.from(document.querySelectorAll('video'));
    return vids.find(v => !v.paused && !v.ended) || vids[0] || null;
  }
  function getTrack() {
    const mp = document.querySelector('ytmusic-miniplayer');
    if (mp) {
      const tEl = mp.querySelector('.ytmusicTrackInfoTitle');
      const title = (tEl?.getAttribute('title') || tEl?.textContent || '').trim();
      const links = Array.from(mp.querySelectorAll('a')).map(a => (a.textContent || '').trim()).filter(Boolean);
      let artist = links.length ? links[0] : '';
      if (!artist) { const m = (mp.innerText || '').replace(/\s+/g, ' ').match(/^(.+?)\s*•/); if (m) artist = m[1].trim(); }
      return title ? { title, artist } : null;
    }
    const bar = document.querySelector('ytmusic-player-bar');
    if (bar) {
      const title = (bar.querySelector('.title')?.textContent || '').trim();
      const byline = (bar.querySelector('.byline')?.textContent || '').replace(/\s+/g, ' ').trim();
      return title ? { title, artist: byline.split('•')[0].trim() } : null;
    }
    return null;
  }
  function getLyricsShelf() {
    const all = Array.from(document.querySelectorAll('ytmusic-description-shelf-renderer'));
    return all.find(el => el.closest('ytmusic-tab-renderer') && el.querySelector('.description')) || null;
  }
  function parseLrc(text) {
    const out = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const stamps = Array.from(raw.matchAll(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g));
      const txt = raw.replace(/\[[^\]]*\]/g, '').trim();
      if (!stamps.length || !txt) continue;
      for (const m of stamps) {
        const frac = m[3] ? Number('0.' + m[3]) : 0;
        out.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text: txt, note: false });
      }
    }
    out.sort((a, b) => a.time - b.time);
    return out;
  }
  function parseYamlScalar(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (s.startsWith("'")) {
      if (s.endsWith("'") && s.length >= 2) s = s.slice(1, -1);
      return s.replace(/''/g, "'");
    }
    if (s.startsWith('"')) {
      try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); }
    }
    return s;
  }
  function parseWordSync(yamlText) {
    const lines = [];
    let cur = null, curWord = null, inWords = false;
    for (const raw of String(yamlText || '').split(/\r?\n/)) {
      if (!raw.trim()) continue;
      if (/^-\s+text:\s*/.test(raw)) {
        const text = parseYamlScalar(raw.replace(/^-\s+text:\s*/, ''));
        cur = { text, startMs: null, endMs: null, words: [] };
        lines.push(cur);
        curWord = null; inWords = false;
        continue;
      }
      if (!cur) continue;
      if (/^\s+words:\s*$/.test(raw)) { inWords = true; curWord = null; continue; }
      const wordMatch = raw.match(/^\s+-\s+text:\s*(.*)$/);
      if (inWords && wordMatch) {
        curWord = { text: parseYamlScalar(wordMatch[1]), startMs: null };
        cur.words.push(curWord);
        continue;
      }
      const startMatch = raw.match(/^\s+start_ms:\s*(\d+)/);
      if (startMatch) {
        const v = Number(startMatch[1]);
        if (curWord) curWord.startMs = v; else cur.startMs = v;
        continue;
      }
      const endMatch = raw.match(/^\s+end_ms:\s*(\d+)/);
      if (endMatch) { const v = Number(endMatch[1]); if (!curWord) cur.endMs = v; }
    }
    const out = [];
    for (const l of lines) {
      if (l.startMs === null || !l.text) continue;
      const lineStart = l.startMs / 1000;
      const lineEnd = (l.endMs !== null ? l.endMs / 1000 : lineStart + Math.max(0.5, l.text.length * 0.13));
      const ws = (l.words || []).filter(w => w.text && w.startMs !== null);
      let wordData = null;
      if (ws.length) {
        let acc = 0;
        const words = ws.map((w, i) => {
          const start = w.startMs / 1000;
          const end = i + 1 < ws.length ? Math.max(start + 0.05, ws[i + 1].startMs / 1000) : Math.max(start + 0.05, lineEnd);
          const c0 = acc;
          acc += w.text.length;
          return { text: w.text, start, end, c0, c1: acc };
        });
        wordData = { words, total: Math.max(acc, l.text.length, 1) };
      }
      out.push({ time: lineStart, text: l.text, note: false, words: wordData });
    }
    return out;
  }
  function buildRows(lines, duration) {
    const out = [];
    if (lines.length && lines[0].time > 9) out.push({ time: 0, text: '♪', note: true });
    lines.forEach((ln, i) => {
      out.push(ln);
      const next = lines[i + 1];
      const end = next ? next.time : duration;
      if (next && next.time - ln.time > 17) out.push({ time: ln.time + 6, text: '♪', note: true });
      else if (!next && end - ln.time > 16) out.push({ time: ln.time + 8, text: '♪', note: true });
    });
    return out;
  }
  async function fetchSynced(artist, title, duration) {
    const key = (artist + '|' + title).toLowerCase();
    if (cache.has(key)) return cache.get(key);
    let best = null;
    try {
      const params = new URLSearchParams({ artist_name: artist, track_name: title });
      let res = await fetch('https://lrclib.net/api/get?' + params.toString(), { headers: { Accept: 'application/json' } });
      if (res.ok) { const d = await res.json(); if (d && d.syncedLyrics) best = d; }
      if (!best) {
        const sres = await fetch('https://lrclib.net/api/search?' + params.toString(), { headers: { Accept: 'application/json' } });
        if (sres.ok) {
          const arr = await sres.json();
          const cands = (Array.isArray(arr) ? arr : []).filter(x => x && x.syncedLyrics);
          if (cands.length) { cands.sort((a, b) => Math.abs((a.duration || 0) - duration) - Math.abs((b.duration || 0) - duration)); best = cands[0]; }
        }
      }
    } catch (e) { best = null; }
    let parsed = null;
    if (best && best.lyricsfile) {
      const wordLines = parseWordSync(best.lyricsfile);
      if (wordLines && wordLines.length) parsed = wordLines;
    }
    if ((!parsed || !parsed.length) && best && best.syncedLyrics) parsed = parseLrc(best.syncedLyrics);
    cache.set(key, parsed);
    return parsed;
  }
  function clearKaraoke() {
    if (karaokeHost && karaokeHost.isConnected) karaokeHost.textContent = karaokeText;
    karaokeRows.forEach(r => {
      r.el.classList.remove('oc-kseg');
      r.el.removeAttribute('data-oc-ktext');
      r.el.style.removeProperty('--oc-k-fill');
    });
    if (karaokeEl && karaokeEl.isConnected) {
      karaokeEl.classList.remove('oc-karaoke');
      karaokeEl.removeAttribute('data-oc-ktext');
      karaokeEl.style.removeProperty('--oc-k-fill');
      karaokeEl.style.removeProperty('--oc-k-top');
    }
    karaokeEl = null; karaokeRows = []; karaokeHost = null; karaokeText = '';
  }
  // Split a wrapped lyric line into its visual rows (measured from the real
  // line boxes) so the karaoke fill sweeps row 1, then row 2, ... in order.
  function measureVisualSegments(el, text) {
    const node = el.firstChild;
    const whole = [{ start: 0, end: text.length, text }];
    if (!node || node.nodeType !== 3 || !text) return whole;
    try {
      const range = document.createRange();
      const re = /\S+/g;
      const words = [];
      let m;
      while ((m = re.exec(text))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const rects = range.getClientRects();
        let rect = null;
        for (let i = 0; i < rects.length; i++) { if (rects[i].height > 0) { rect = rects[i]; break; } }
        if (!rect) continue;
        words.push({ start: m.index, end: m.index + m[0].length, top: rect.top });
      }
      if (words.length < 2) return whole;
      const groups = [];
      let cur = null;
      for (const w of words) {
        if (!cur || Math.abs(w.top - cur.top) > 4) {
          cur = { top: w.top, start: w.start, end: w.end };
          groups.push(cur);
        } else {
          cur.end = w.end;
        }
      }
      if (groups.length < 2) return whole;
      const segs = [];
      for (const g of groups) {
        const t = text.slice(g.start, g.end);
        if (t) segs.push({ start: g.start, end: g.end, text: t });
      }
      return segs.length > 1 ? segs : whole;
    } catch (e) { return whole; }
  }
  function startKaraoke(el, row) {
    const text = row.text || '';
    const segs = measureVisualSegments(el, text);
    el.classList.add('oc-karaoke');
    el.textContent = '';
    karaokeRows = segs.map(seg => {
      const rEl = document.createElement('div');
      rEl.className = 'oc-kseg';
      rEl.textContent = seg.text;
      rEl.dataset.ocKtext = seg.text;
      rEl.style.setProperty('--oc-k-fill', '0%');
      el.appendChild(rEl);
      return { el: rEl, start: seg.start, end: seg.end };
    });
    karaokeEl = el; karaokeHost = el; karaokeText = text;
  }
  function clearOverlay() {
    clearKaraoke();
    root.classList.remove('oc-visible');
    inner.replaceChildren();
    inner.style.transform = 'translateY(0px)';
    rows = []; lineEls = []; activeIdx = -1;
    document.querySelectorAll('ytmusic-description-shelf-renderer.oc-synced-on').forEach(el => el.classList.remove('oc-synced-on'));
  }
  function render(lines, duration) {
    clearKaraoke();
    rows = buildRows(lines, duration);
    inner.replaceChildren();
    lineEls = rows.map(row => {
      const el = document.createElement('div');
      el.className = 'oc-line' + (row.note ? ' oc-note' : '');
      el.textContent = row.text;
      el.dataset.ocTime = String(Math.round(row.time * 100) / 100);
      el.title = 'Jump to this part';
      inner.appendChild(el);
      return el;
    });
    activeIdx = -1;
    inner.style.transform = 'translateY(0px)';
    root.classList.add('oc-visible');
    const sh = getLyricsShelf();
    if (sh) sh.classList.add('oc-synced-on');
  }
  function updateActive(time) {
    if (!rows.length) return;
    let idx = -1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].time <= time + 0.05) idx = i; else break;
    }
    if (idx === activeIdx) return;
    activeIdx = idx;
    clearKaraoke();
    lineEls.forEach((el, i) => {
      el.classList.toggle('oc-active', i === idx);
      el.classList.toggle('oc-past', i < idx);
    });
    if (idx >= 0 && lineEls[idx]) {
      const el = lineEls[idx];
      const target = root.clientHeight * 0.42;
      if (!rows[idx].note) startKaraoke(el, rows[idx]);
      const offset = target - (el.offsetTop + el.offsetHeight / 2);
      inner.style.transform = 'translateY(' + Math.round(offset) + 'px)';
    }
  }
  function computeFillPercent(row, time) {
    if (row && row.words && row.words.words && row.words.words.length) {
      const { words, total } = row.words;
      if (time <= words[0].start) return 0;
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (time < w.start) return Math.max(0, Math.min(100, (w.c0 / total) * 100));
        if (time <= w.end) {
          const prog = Math.max(0, Math.min(1, (time - w.start) / Math.max(0.05, w.end - w.start)));
          return Math.max(0, Math.min(100, ((w.c0 + (w.c1 - w.c0) * prog) / total) * 100));
        }
      }
      return 100;
    }
    const start = row ? row.time : 0;
    const next = activeIdx + 1 < rows.length ? rows[activeIdx + 1].time : null;
    const txt = (row && row.text) || '';
    const span = next && next > start ? next - start : Math.max(2.2, txt.length * 0.135);
    const dur = Math.max(0.8, Math.min(span, Math.max(1.5, txt.length * 0.13)));
    return Math.max(0, Math.min(100, ((time - start) / dur) * 100));
  }
  function karaokeLoop() {
    try {
      if (karaokeEl && karaokeEl.isConnected && activeIdx >= 0 && rows.length) {
        const v = getVideo();
        if (v) {
          const pct = computeFillPercent(rows[activeIdx], (v.currentTime || 0) - currentOffset);
          if (karaokeRows.length > 1) {
            const filled = (pct / 100) * karaokeText.length;
            for (const r of karaokeRows) {
              const span = Math.max(1, r.end - r.start);
              const local = Math.max(0, Math.min(1, (filled - r.start) / span)) * 100;
              r.el.style.setProperty('--oc-k-fill', local.toFixed(2) + '%');
            }
          } else if (karaokeRows.length === 1) {
            karaokeRows[0].el.style.setProperty('--oc-k-fill', pct.toFixed(2) + '%');
          }
        }
      }
    } catch (e) {}
    requestAnimationFrame(karaokeLoop);
  }
  requestAnimationFrame(karaokeLoop);

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest('.oc-line') : null;
    if (!target) return;
    if (!root.classList.contains('oc-visible')) return;
    const val = target.dataset.ocTime;
    if (val === undefined) return;
    const time = Number(val);
    if (!Number.isFinite(time)) return;
    const v = getVideo();
    if (!v) return;
    e.preventDefault();
    e.stopPropagation();
    const targetTime = time + currentOffset;
    const max = Number.isFinite(v.duration) ? v.duration : targetTime;
    v.currentTime = Math.min(Math.max(0, targetTime), max);
  }, true);

  let ticking = false;
  async function tick() {
    if (ticking) return;
    ticking = true;
    try {
      const lyricsTab = Array.from(document.querySelectorAll('[role="tab"]')).find(t => t.getAttribute('aria-selected') === 'true' && /^lyrics$/i.test((t.textContent || '').trim()));
      const shelf = getLyricsShelf();
      const onWatch = location.pathname.startsWith('/watch') && !!document.querySelector('ytmusic-player-page');
      const video = getVideo();
      if (!lyricsTab || !shelf || !onWatch || !video) {
        if (currentKey) { currentKey = ''; clearOverlay(); }
        return;
      }
      const track = getTrack();
      if (!track || !track.title || !track.artist) return;
      const key = (track.artist + '|' + track.title).toLowerCase();
      if (key !== currentKey) {
        currentKey = key; trackDuration = video.duration || 0;
        clearOverlay();
        const lines = await fetchSynced(track.artist, track.title, trackDuration);
        if (key !== currentKey) return;
        if (lines && lines.length) render(lines, trackDuration);
      }
      currentVideoId = new URLSearchParams(location.search).get('v') || '';
      currentOffset = getOffset(currentVideoId);
      if (rows.length) updateActive((video.currentTime || 0) - currentOffset);
    } finally {
      ticking = false;
    }
  }
  setInterval(tick, 250);
  tick();
  let ksegResizeTimer = null;
  window.addEventListener('resize', () => {
    if (!karaokeEl) return;
    clearTimeout(ksegResizeTimer);
    ksegResizeTimer = setTimeout(() => {
      if (!rows.length || activeIdx < 0) return;
      const v = getVideo();
      const t = v ? (v.currentTime || 0) - currentOffset : null;
      if (t === null) return;
      clearKaraoke();
      activeIdx = -1;
      updateActive(t);
    }, 150);
  });

  // ---------- adaptive album-color ambient ----------
  const docEl = document.documentElement;
  let lastSrc = '';
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn;
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h;
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hslToRgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [Math.round(hue2rgb(p, q, h + 1 / 3) * 255), Math.round(hue2rgb(p, q, h) * 255), Math.round(hue2rgb(p, q, h - 1 / 3) * 255)];
  }
  async function sampleCover(src) {
    try {
      const res = await fetch(src, { mode: 'cors' });
      if (!res.ok) return null;
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0, 32, 32);
      const data = ctx.getImageData(0, 0, 32, 32).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      if (!n) return null;
      r /= n; g /= n; b /= n;
      const hsl = rgbToHsl(r, g, b);
      const hue = hsl[0];
      const sat = Math.min(0.82, Math.max(0.50, hsl[1] * 1.25));
      const primary = hslToRgb(hue, sat, 0.40);
      const hueDeg = hue * 360;
      const secondHue = (hueDeg >= 155 && hueDeg <= 305) ? hueDeg + 38 : hueDeg - 26;
      const secondary = hslToRgb(secondHue / 360, Math.min(0.74, Math.max(0.42, hsl[1] * 1.05)), 0.27);
      const dark = hslToRgb((hueDeg + 8) / 360, 0.26, 0.075);
      const bg = hslToRgb(hue, 0.22, 0.035);
      return { primary, secondary, dark, bg };
    } catch (e) { return null; }
  }
  async function updateAmbient() {
    const img = document.querySelector('ytmusic-player #song-image img') || document.querySelector('ytmusic-miniplayer img');
    if (!img) return;
    const src = img.currentSrc || img.src;
    if (!src || src === lastSrc) return;
    lastSrc = src;
    const cols = await sampleCover(src);
    if (!cols) { lastSrc = ''; return; }
    const cur = img.currentSrc || img.src;
    if (cur !== src) return;
    docEl.style.setProperty('--oc-amb-1', cols.primary.join(', '));
    docEl.style.setProperty('--oc-amb-2', cols.secondary.join(', '));
    docEl.style.setProperty('--oc-amb-dark', cols.dark.join(', '));
    docEl.style.setProperty('--oc-amb-bg', cols.bg.join(', '));
  }
  setInterval(updateAmbient, 1100);
  updateAmbient();
})();
