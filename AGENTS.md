# Repository Overview

## Project Description

This repository is the **personal academic website of Yimou (Kevin) Wu** (M.Phil. @ CUHK),
published via **GitHub Pages** at the custom domain in `CNAME` (`yimouwu.com`).

- **What it does:** Serves a static, single-page academic homepage listing a bio,
  publications, blog posts, teaching, and awards, plus standalone project pages
  (e.g. `vpggt/`) and blog entries.
- **Main purpose:** Present research (embodied AI / robot learning) in a clean,
  fast, dependency-free static site.
- **Key technologies:**
  - Plain **HTML5 + CSS3 + vanilla JavaScript** (no framework, no build step).
  - **Google Fonts** (DM Sans, Spectral on the homepage) loaded via CDN.
  - **Python 3** scripts used only as one-off generators to author large HTML/CSS
    files (`write_css.py`, `write_page.py`, `append_modal.py`); they are not part
    of any runtime or CI pipeline.
  - Hosting: **GitHub Pages** (served directly from the repository root).

## Architecture Overview

- **Static site, no backend.** Everything is pre-rendered HTML served as-is.
- **Entry point:** `index.html` (homepage). It links to:
  - Homepage stylesheet `assets/css/home.css`
  - Shared script `assets/js/main.js` (theme, background tabs, GitHub star count,
    and publication videos)
  - Media under `assets/images/` (profile photos, publication teasers, blog covers,
    demo videos).
- **Sub-pages are self-contained:** project pages (`vpggt/index.html`) and blog
  posts (`blog/<slug>/index.html`) often inline their own `<style>` and scripts
  rather than reusing the global assets.
- **Data flow:** None at runtime — the browser loads static files and fonts from
  the Google CDN. Theme preference is the only client-side state (toggled in
  `main.js`).

## Directory Structure

```
.
├── index.html                 # Homepage / main entry point
├── CNAME                       # GitHub Pages custom domain (yimouwu.com)
├── LICENSE
├── .gitignore
├── assets/
│   ├── css/
│   │   ├── home.css            # Homepage styles and theme tokens
│   │   ├── style.css           # Legacy stylesheet used by the blog post
│   │   └── write_css.py        # One-off Python generator for style.css
│   ├── js/
│   │   ├── main.js             # Canvas bg, theme toggle, video modal
│   │   └── append_modal.py     # One-off Python helper
│   └── images/                 # Profile, publication teasers, blog covers, videos
│       └── publication/        # Per-paper media (teasers + demo .mp4)
├── blog/
│   └── robot-intelligence-embodiment/index.html
└── vpggt/
    ├── index.html              # Standalone VPGGT project page
    ├── write_page.py           # One-off generators for the page
    └── write_page_v2.py
```

> Note: untracked stray directories `Users/` and `opt/` may appear in the working
> tree; they are **not** part of the site and should not be committed.

## Development Workflow

### Build / Run
There is **no build step**. To preview locally, serve the repo root with any static
server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

### Deploy
Push to the default branch (`main`); GitHub Pages serves the root automatically.
The `CNAME` file pins the custom domain.

### Editing conventions
- Prefer **editing `index.html`, `home.css`, and `main.js` directly**. The
  `*.py` "writer" scripts were used to emit these files once; if you re-run them,
  they overwrite the targets, so keep them in sync or avoid running them after
  manual edits.
- Keep the page framework-free and dependency-light; do not introduce a bundler
  unless there is a clear need.
- Use the existing CSS custom properties (`:root` tokens like `--width`, `--accent`)
  for consistent styling.

### Testing
Run `python3 tests/check_publications.py` for the publication table, media,
and CV checks (requires FFmpeg and Poppler). To check previews, video seeking,
and responsive layout with Playwright and Chrome,
run `SITE_ORIGIN=https://yimouwu.com node tests/check_publications_browser.cjs`
or point `SITE_ORIGIN` at a local server that supports HTTP byte ranges.
Verify other changes by:
1. Opening the page in a browser (local server above).
2. Checking the browser console for errors.
3. Confirming all links, images, and `<video>` sources resolve (relative paths).
4. Testing both light and dark themes and a mobile viewport width.

### Lint / Format
No configured linter or formatter. Keep indentation and formatting consistent with
the surrounding file (2-space indentation in HTML/CSS/JS).

## PROJECT_MEMORY

- Branch: `main`.
- Last-known-good site commit: `f16ac1c9676fff947bd36c91db7a765200001daa`.
- In progress: None. The homepage bio and mentor title are verified on the custom domain. A replacement LinkedIn URL needs verification from the account’s Public profile & URL page.
- Next command on resume: `git status --short --branch`.
- Open blockers: Future VPGGT point-cloud demos need exported scenes. The Hugging Face link can be added after weights are published. The MPhil start month and the three approximate award months need confirmation.
