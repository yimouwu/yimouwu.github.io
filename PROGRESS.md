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

## Publication demos, open-source contribution, and campus naming

- Baseline. `5e9e9ce`. Two animated publication thumbnails lack play buttons, RoboMemory has a still image, the CV link points at a missing path, and the VPGGT fine-tuning table is collapsed by default.
- Acceptance. `python3 tests/check_publications.py` must preserve eight numerical table checks, validate the new H.264/AAC RoboMemory demo under 25 MiB, and detect 54 still frames (1.80 s at 30 fps) before the attached clip, with unchanged content duration within 0.15 s. The linked CV must be one page, distinguish Hong Kong and Shenzhen, and retain CUHK-Shenzhen for the honors.
- Browser acceptance. `SITE_ORIGIN=http://127.0.0.1:8766 node tests/check_publications_browser.cjs` must verify that the RoboMemory, IJRR, and UAV thumbnails animate silently and can be clicked to play, that each Demo link uses the same media, and that the personal site hides the draft Blog and shows the open-source entry and working CV link. On desktop and mobile, the VPGGT TL;DR must align with the Abstract within 1 CSS px and the fine-tuning table must be visible outside the collapsible panels. All existing test expectations remain in force.
- Deploy to `origin/main`; re-run the browser check on the custom domain and verify the new media and CV bytes.
- Local result. PASS for eight tables, four H.264 media fixtures, the 54-frame intro, and the one-page CV. The final RoboMemory MP4 is 109.800 s and 8,962,267 bytes, with its source audio delayed by 1.8 s. `ffmpeg -v error -xerror -i assets/images/publication/RoboMemory/demo.mp4 -f null -` decoded it to completion. LaTeX built the CV and the rendered page confirmed both school locations.
- Browser result. A first pass found the CSS separator exposed as part of the Demo link's accessible name. Giving the decorative slash empty alternate text resolved it. The same browser check then passed at desktop and 390 px. GitHub reported 17,090 stars when the guide was checked. The campus wording follows the CUHK-Shenzhen official FAQ, which identifies CUHK as the degree issuer.
