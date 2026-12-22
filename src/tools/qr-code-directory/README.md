# QR Code Directory

PVH (Vacation Homes by Provident) guest QR table tent: edit the text, background photo, QR image and 1–8 icons, then download A4 at 300 DPI as JPEG, PNG or PDF.

- `index.tsx` frames the designer's PVH Table Tent Studio: plain HTML/CSS/JS in `public/tools/qr-code-directory/studio/`. No build step.
- All artwork is drawn by `draw()` in `studio/js/app.js`; defaults are in `DEFAULTS()`. `studio/js/assets.js` holds the default photo, white PVH logo, placeholder QR and Material icon names as data.
- Changed from the designer's zip: the studio's own logo/title bar is removed (the app shows the tool title), plus the unused Figtree font link; `aside` is `position:relative` so its hidden file inputs no longer add a second page scrollbar.
- Needs `fonts.googleapis.com` / `fonts.gstatic.com` (Google Sans Flex, Material Symbols Outlined).
- Text and library icons are remembered in localStorage (`pvh-tent-studio-v1`); uploaded images are not.
- The default QR is a placeholder: upload the real one and scan a test print.

To move it elsewhere, copy this folder and `public/tools/qr-code-directory/`.
- On narrow screens the export buttons wrap and the preview fits the width (it overflowed sideways).
