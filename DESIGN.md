# Design

How everything public about Huddle Recorder for Slack looks: the website (`site/`) and the Chrome Web Store images (`store/src/`). The controls the extension draws inside Slack have their own styles, in `extension/content/`; here they are only reproduced.

The tokens live in `site/site.css`. If you change one, change it here too.

## Principles

1. **Always dark.** Dark background, light text, on every page and store screenshot, whatever the system preference. Only the promo tile and the social images are light (see Pieces). There is no light version. `color-scheme: dark` is declared so native controls match.
2. **One accent.** Salmon pink is for signals: the timeline that plays at the top, step numbers, link underlines. Never for words: headings are white, in one color. Every screenful should have a touch of it, or the page goes flat.
3. **Say it once.** A picture next to a text shows what the text cannot. Never place a picture that contains the text it sits beside, such as a whole store slide.
4. **Show the detail, at a size you can read.** Crop to the panel or the button being explained. Text inside a picture is never smaller than the caption under it.
5. **The content decides the layout.** Steps are a list, facts are a table, a promise is a big sentence. No grids of identical cards.
6. **Self-contained.** No external fonts, scripts, images or analytics: the page keeps the same promise as the extension.

## Color

| Token | Value | Used for |
|---|---|---|
| `--bg` | `#1d1c1d` | Page background |
| `--glow` | `#3b2a3e` | The aubergine glow of the background gradient |
| `--ink` | `#ffffff` | All text: headings, body, links |
| `--quiet` | `#d6d3d6` | Captions and the footer only |
| `--line` | `rgba(255, 255, 255, 0.18)` | Dividers |
| `--accent` | `#ff4f6d` | Link underlines, step numbers, the active shot, focus ring |

The background is `radial-gradient(circle at 80% 20%, var(--glow) 0%, var(--bg) 55%)`. On the website it is fixed to the window and the content scrolls over it, so there are no bands of different backgrounds.

Contrast (WCAG), against the lightest point of the gradient, `--glow`, and against `--bg`:

| Pair | On `--glow` | On `--bg` | Needed |
|---|---|---|---|
| `--ink` | 13.2 | 17.0 | 4.5 |
| `--quiet` | 8.9 | 11.4 | 4.5 |
| `--accent` | 4.2 | 5.3 | 3 (large text and graphics) |

- Links are white with an accent underline.

The `--ui-*` tokens (red `#e01e5a`, green `#007a5a`, grays) are the extension's own colors inside Slack. Use them only to reproduce its controls, never for the page.

## Type

System fonts, no downloads: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. File names use `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.

| Element | Size | Weight |
|---|---|---|
| Page title | 40 to 50 px, each sentence on its own line, line height 1.05, tracking -0.03em | 700 |
| Section heading | 30 to 46 px, line height 1.08, tracking -0.025em | 700 |
| Step or list heading | 22 px | 700 |
| Lead | 20 to 22 px | 400 |
| Body | 18 px, line height 1.6, 62 characters at most | 400 |
| Caption | 15 px, `--quiet` | 400 |

Sentence case everywhere. No labels in capitals above headings.

## Shape and space

- Radius: 12 px for pictures of the video, 8 px for the extension's panels.
- Sections are separated by space (72 to 144 px), not by boxes or background changes. Thin lines only divide rows of a list.
- Shadows only under things that float in real life: the video frame and the extension's panels.
- Content is 1120 px wide at most, with 24 px margins. Everything becomes one column under 820 px.

## Pieces

- **The director** (`.director`, top of the page). A video frame and, under it, a timeline with the three situations that decide the shot; the salmon bar shows how much of each has played. The order is the whole meeting, a shared screen, one person talking. It plays in a loop, five seconds per shot, until the visitor chooses one. The shots change with the same fade as the recorded video: 400 ms, linear, the new one over the old one. It works without JavaScript (radio buttons) and does not play with `prefers-reduced-motion`; in both cases it starts, and stays, on the grid. Never start on the slide: its white flashes while the page loads.
- **The extension's controls** (`.ui-*`). HTML copies of the real bar, reminder, panels and messages, a little larger than the originals, with a `--line` border so they stand out from the page, which is as dark as they are. Their texts are not written in the pages: `%%key%%` is replaced by the message of that name in `extension/_locales/`, in the language of the page, so they always match the extension.
- **The shots** (`.shot`). Nilo's video loops, `grid.mp4` and `speaker.mp4`, and a slide, `slide.webp`, in `site/img/`, used exactly as he delivers them (1024×576: the frame is 616 px wide on a computer and 912 px at most). The names and the presenter's camera over the slide are HTML, placed and sized like the extension does, in units of the frame's width. The `.webp` with the name of a video is its still picture, for before it loads and for `prefers-reduced-motion`. The people come from stock footage.

- **The store badge** (`site/img/chrome-web-store.png`). Google's official one, the variant with a border, for dark backgrounds, from the [branding guidelines](https://developer.chrome.com/docs/webstore/branding). It always links to the extension's page in the store. 206 px wide, never more: it is a button, not a banner. Rounded corners (10 px) and a shadow make it look like one, and it rises a little on hover. Google allows resizing it but not recoloring or translating it, and there is no Spanish version. The line about compatible browsers goes under it.

- **The logo** (`assets/icon.svg`). Never recolored, redrawn or put inside a shape. It is dark gray, so when it is the main thing in an image, the background is light.

- **The promo tile and the social images** (`store/src/promo-small.html`, `store/src/social.html`). The exception to "always dark", because of the logo: a light background (`#f6f1e9`) with dark text. The idea is that the huddle comes out edited: the shots over the timeline of a video editor, with the playhead on the shot shown above it. The tile is the simple version (logo, name, the grid); the social image, one per language, has the headline and the three shots. The timeline stays thin, with short clips of uneven length: large, it stops looking like a timeline.

- **The store screenshots** (`store/src/slides.html`). The store shows them about 590 px wide, less than half their size: one idea, a title of five words at most at 80 px, and one big picture. No paragraphs, no captions.

## Languages

English at the root and Spanish in `es/`, with the same structure. Write each one, do not translate word for word. In Spanish a huddle is a "junta", as in Slack. Check both at every width: Spanish runs longer.
