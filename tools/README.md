# Site tools

The first and last need Playwright: `export PLAYWRIGHT_DIR=<folder of an installed playwright package>`.

- **Check the site** at 13 screen sizes, plus every control, keyboard, reduced motion and speed: `node tools/check.mjs`
  Quicker: run `controls` and `sizes` side by side (`PART=sizes node tools/check.mjs`), then `speed` on its own.
  Prints PASS/FAIL lines and exits 1 on a failure. Screenshots go to the temp folder (`SHOTS_DIR` changes that).
- **Check it in Safari's engine** (Mac only, nothing to install, about 10 seconds). Do this before every release: iPhones have faults Chrome doesn't show.
  `swiftc tools/safari.swift -o /tmp/sf-safari && /tmp/sf-safari .`
- **Redraw the share picture** (`preview.png`, 1200x630) from `tools/share.html`:
  `npx playwright screenshot --viewport-size=1200,630 --wait-for-timeout=2500 "file://$PWD/tools/share.html" preview.png`
  After changing it, raise the `?v=` number on `preview.png` in `index.html`, or chat apps keep the old picture.
