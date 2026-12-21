# POCKET KNIFE — the lousuper.dev browser extension

A Manifest V3 browser extension with the everyday lousuper.dev tools in
your toolbar. No build step, no network calls, no host permissions —
everything is computed locally in the popup.

## What it does

- **Popup quick tools** (vanilla JS + WebCrypto): SHA-256 hash of any
  text you type, one-click UUID v4 generation, and one-click 20-character
  password generation, with a copy button for the last result. The last
  result is kept in `chrome.storage.local` so reopening the popup is not
  a blank slate.
- **Right-click menu**:
  - *Open in lousuper.dev* (on a text selection) — opens the matching
    full tool in a new tab: JWT-looking selections go to the JWT Decoder,
    JSON-looking selections to the JSON Formatter, and everything else to
    the Hash Generator.
  - *Open lousuper.dev* — opens the site.

## Permissions

Only `contextMenus` and `storage`. No `host_permissions` — the extension
cannot read or modify any web page.

## Install (developer mode)

1. Open `chrome://extensions` (or the equivalent in a Chromium browser).
2. Enable **Developer mode**.
3. Click **Load unpacked** and choose this `packages/extension/` folder.

To ship it, zip the folder contents and submit through the browser's
extension store like any other Manifest V3 extension.

MIT licensed.
