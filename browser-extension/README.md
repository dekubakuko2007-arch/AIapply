# AIapply Browser Companion (experimental)

This Manifest V3 extension is a zero-cloud-browser-cost execution path. It uses the user's existing Chrome session and a dedicated reusable employer tab while keeping the AIapply dashboard open. It does not launch a remote browser.

## Install for development
1. Open chrome://extensions.
2. Enable Developer mode.
3. Choose Load unpacked and select this folder.
4. Open the AIapply feature preview, go to Profile & engine, and select Test extension.

## Current scope
- Dashboard-to-extension message bridge with origin allowlisting.
- Opens supported HTTPS ATS application URLs in a dedicated employer tab; the dashboard remains open.
- Inspects visible form controls and reports labels, types, required flags and select options.
- Connects selected dashboard queue items to employer pages, inspects visible fields, and fills only explicitly approved, non-sensitive values.
- Never fills password, file, checkbox or radio controls.
- Does not click Submit, accept legal declarations, answer screening questions, bypass CAPTCHA, or sign in.
- No telemetry or external browser vendor is used.

## Security notes
The extension is connected to the selected dashboard application queue. The dashboard opens each queued employer URL, receives page snapshots, requests AI field mapping from the configured provider, displays proposals for candidate review, and sends only approved field values. It intentionally has no employer-site auto-submit capability. Live testing with an authenticated Chrome profile and real ATS forms is still required before production use.
