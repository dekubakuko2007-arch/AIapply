# AIapply Browser Companion (experimental)

This Manifest V3 extension is the intended zero-cloud-browser-cost execution path. It uses the user's existing Chrome session and current tab; it does not launch a remote browser or open a new tab.

## Install for development
1. Open chrome://extensions.
2. Enable Developer mode.
3. Choose Load unpacked and select this folder.
4. Open AIapply's feature preview and use the extension health/connection flow once the dashboard bridge is integrated.

## Current scope
- Dashboard-to-extension message bridge with origin allowlisting.
- Opens a supported HTTPS application URL in the current tab.
- Inspects visible form controls and reports labels, types, required flags and select options.
- Fills only explicitly supplied, non-sensitive text/select values.
- Never fills password, file, checkbox or radio controls.
- Does not click Submit, accept legal declarations, answer screening questions, bypass CAPTCHA, or sign in.
- No telemetry or external browser vendor is used.

## Security notes
The extension is experimental and is not yet wired into the Auto-Apply dashboard orchestration. It intentionally has no employer-site auto-submit capability. Do not treat it as production-ready until the dashboard bridge, authenticated job queue, review UI, event synchronization, and end-to-end tests are implemented.
