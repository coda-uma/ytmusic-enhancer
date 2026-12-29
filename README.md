# YT Music Sync & Volume

Unpacked browser extension for OpenCode's built-in desktop browser. It adds, on every load of music.youtube.com:

- Synced, karaoke-style lyrics with click-to-seek
- Ambient background tinted from the album cover
- Mouse-wheel volume control (1% per notch) on the YouTube Music volume popup
- Responsive album-art placement

## Install (OpenCode desktop)

1. Open OpenCode Settings → **Browser** (not the server Extensions page).
2. Find the **Extensions** section, then the **Add an extension** row and click **Add**.
3. In the dialog footer, click **Add from a folder** / **Choose folder**.
4. Select this folder (`ytmusic-enhancer`, the one containing `manifest.json`).
5. Review **YT Music Sync & Volume** and confirm with **Add**.
6. Refresh the YouTube Music tab once. The tweaks now re-apply automatically on future refreshes.

## Files

- `manifest.json` — Manifest V3 content script declaration, scoped to `https://music.youtube.com/*`
- `content.js` — self-contained injector (no external scripts, no stored credentials)

To update behavior later, edit `content.js` in a copy and re-add/review the folder from OpenCode.
