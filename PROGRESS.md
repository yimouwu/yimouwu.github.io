# Verification log

## Publication and project page update

- Hypothesis. Static HTML and compressed native video can deliver both updates within GitHub Pages limits.
- Check. `python3 tests/check_publications.py` must pass with exact paper table values, existing local publication assets and valid targets, playable H.264 videos, no VPGGT audio streams, and each new web asset under 25 MiB.
- Browser smoke. Run `SITE_ORIGIN=http://127.0.0.1:8766 node tests/check_publications_browser.cjs` against a local server with HTTP byte range support. Expect playable and seekable videos within 0.1 s of the requested position, no uncaught browser errors, scrollable tables on mobile and a working dark-mode modal.
- Deployment. Push the passed gate to `origin/main` and compare the remote ref. Check the published routes and media after GitHub Pages updates.
- Baseline. `369f242` with untracked repository instructions and existing local assets preserved.
- Initial checks. The unchanged page was missing all eight tables. The built-in Python server also ignored video range requests. The same seek assertion passed with a range-capable server. A homepage network check identified a pre-existing optional blog cover with a working placeholder, verified against the baseline.
- Local result. PASS for eight paper tables, updated publication links, and three H.264 videos. PASS in Chrome for desktop and 390 px mobile playback and seeking, responsive tables, dark-mode modal, and no new local errors. The two VPGGT videos have no audio stream. Media sizes are 16,614,003 B, 25,874,267 B, and 1,791,520 B.
- Published result. `7ca9a6309086b1a323437a4a462fc2a3916fbccd` pushed to `origin/main`. GitHub Pages workflow run `46567120645` completed successfully. `SITE_ORIGIN=https://yimouwu.com node tests/check_publications_browser.cjs` passed against the deployed pages. HTTP byte-range requests returned `206` with the expected MP4 sizes. `ffmpeg -v error -xerror -nostdin -i <mp4> -f null -` decoded all three videos end to end.
- Pending research. Few-shot adaptation is outside the reported results. Interactive point-cloud scenes and the weights link depend on the corresponding release assets.

## VPGGT presentation and OmniPiano preview

- Baseline. `616ff45`. The VPGGT homepage card displays a demo frame, the project author styles vary, the PRC figure uses the wrong crop, and the OmniPiano cover is static.
- Acceptance. `python3 tests/check_publications.py` must retain all eight table checks and the three media checks. `SITE_ORIGIN=http://127.0.0.1:8766 node tests/check_publications_browser.cjs` must verify the exact overview and PRC asset paths, all four author URLs with uniform regular styling, and centering within 1 CSS px on desktop and mobile. The OmniPiano thumbnail must advance without clicks, be muted and inline, and loop. With reduced motion enabled, it must stay paused while the existing modal still plays the audio-capable clip. Preserve all existing playback, seeking, and responsive checks.
- Deployment. Re-run the browser acceptance check at `SITE_ORIGIN=https://yimouwu.com` after the Pages workflow succeeds.
- Local result. The baseline browser check failed on missing author links. Setting the preview's autoplay property after parsing left the video unloaded in Chrome, while calling `play()` started the muted video. The final browser check passed at 1365 px and 390 px, including automatic playback, returning to the start after seeking to the last 0.5 s, and opening the unmuted modal with reduced motion enabled. The eight table and three media checks passed.
- Published result. `a6ec780dd01d6fc73d9c3c1b9c87776c9e1a809d` pushed to `origin/main`. GitHub Pages run `46571533249` succeeded. `SITE_ORIGIN=https://yimouwu.com node tests/check_publications_browser.cjs` passed again. The published PRC image and project HTML matched the repository copies byte for byte.
