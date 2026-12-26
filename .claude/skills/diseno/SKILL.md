---
name: diseno
description: How the design of the site works. Read before changing styles, layouts, widths, navbar, cards, backgrounds, fonts, book pages, /linktree or the reading pages (lector, Aa panel). Use for "cambiá el fondo", "achicá el título", "se ve mal en el celular", "change the design", "the page looks wrong".
---

# Design

Work from the root of the repository, on a branch of its own ("Before you push" in AGENTS.md). Colours are in AGENTS.md.

## Where styles live
- `_tailwind.css`: colours, fonts, widths, and what several pages share (navbar, cards, `.obra`, `.fondo-cuadro`). Jekyll builds `assets/css/styles.css` from it.
- `assets/css/<name>.css`: one page's own styles. The page asks for it with `estilos: <name>` in its front matter (`inicio`, `panoramica`, `linktree`, `acerca`, `no-encontrada`). These files do not go through Tailwind: plain CSS, no `@apply`.
- `assets/css/lector.css`, `ajustes.css`: the reading pages.
- `<style>` inside a layout only for values that come from the front matter (`libro.html`, `lector.html`, `fondo-cuadro.html`). Keep it before the content, or the page jumps while loading.
- `assets/js/navegacion.js`, on every page: previous/next without reloading and with the ← → keys (any link with `rel="prev"` or `rel="next"` in `.libro-nav` or `.lector-nav`), and backgrounds asked for in advance.

## Fonts
Files and licences are in `assets/fonts/`; `@font-face` and names in `_tailwind.css`; `_layouts/root.html` preloads the main ones. `literata.woff2` and its italic are cut to optical sizes 12 to 72 and weights 400 to 800 (`subset-font` from npm, `variationAxes`): lighter, and almost nothing here is smaller than 12 px. `font-display: block`, so that text never shows first in another font. Pages use the classes `font-special-elite`, `font-literata`. The name (navbar, `/linktree`) is in Lacquer, `font-lacquer`: shown in lower case with CSS, and the file has only the letters of the name, so for any other text subset it again from the full font.

## Change the backgrounds of `/` and `/panoramica/`
Files: `fondo-libros-*` (from `cuadro-25.jpg`) and `fondo-pano-*` (from `cuadro-9.jpg`), each as `ancho-hd` (3840 px wide) and `alto-hd`
(1860 px wide, the middle 60% of the width, for screens of 3:4 or narrower) and `movil` (the same, smaller, for phones), in AVIF with a WebP fallback. `_includes/fondo-cuadro.html` shows
them, from `cuadro` and `cuadro_color` in the front matter of the page. They are not plain crops:
the painting was enlarged and cleaned, and 600 rows of texture from its own top strip were added above, so that the painted symbols fall **below** the phrase instead of behind it. The original `cuadro-*` files are untouched.

- `.fondo-cuadro` in `_tailwind.css` places the image; its numbers (892, 1076, 3079 x 3080, at the scale of the original painting) are the position of the symbols in it.
- `404.html` uses the same include with `cuadro: rostro`, the whole painting, and places it in `assets/css/no-encontrada.css`.
- Each page sets `--simbolos` (`assets/css/inicio.css`, `panoramica.css`), the height where the symbols start. If a phrase, its size or the navbar changes, adjust it.
- `.bajo-simbolos` leaves the gap for the symbols above the first card.
- For a new image: AVIF with 4:4:4 colour, quality 50 to 60 (WebP and ordinary JPEG smear the purple lettering), under about
  1 MB. The names come from `cuadro` in the front matter (`fondo-<cuadro>-ancho-hd` and `-alto-hd`, each `.avif` and `.webp`). For a new name: change `cuadro` and `cuadro_color` (its main colour), rename the entry in `script/fondos.mjs`, run it with that name and delete the old files. `sips` cannot make AVIF 4:4:4; use
  `sharp` or `avifenc`. Then look at the header, the menu and the phrases, which sit directly on the painting.

## Add a full-page background
For a painting that covers the screen as it is, like the face of `404.html`:
1. Add its name and original to `ENTEROS` in `script/fondos.mjs` and run `node script/fondos.mjs <name>`. It writes `fondo-<name>-ancho-hd` (2400 px wide), `-alto-hd` (1800, upright screens) and `-movil` (1300, phones), each in AVIF and WebP, and the soft copy in `_data/fondos.yaml`. Each AVIF should stay under about 1 MB.
2. Add `"img/fondo-<name>-*"` to `_data/origenes.yaml`.
3. In the page: `cuadro: <name>`, `cuadro_color` (its average colour, seen before anything loads) and `<div class="fondo-cuadro"></div>`.
4. In the page's stylesheet, set `background-size` and `background-position` on `body .fondo-cuadro`, one value each, so the painting and its soft copy fall in the same place. If there is text on top, darken that part with `.fondo-cuadro::after`: 4.5:1 for text, 3:1 for big titles.

## Fast backgrounds
They all show at once a tiny copy written inside the page (`_data/fondos.yaml`), until the real one covers it. On `/`, `/panoramica/` and Anotaciones, phones get a lighter file (`-movil`, `fondo_movil` in a book), never narrower than their screen: the painting would grow.
- `node script/revisar.mjs` remakes the tiny copies. After replacing one of those three, run also `node script/fondos.mjs <libros|pano|anotaciones>`, for its phone file. Without them, phones or the first instant show the old picture.
- A background cannot be transparent: its soft copy, underneath, would show through.
- `root.html` preloads the background. The `media` of the preloads and of the styles must match, or two files are downloaded.
- Do not give the background `fetchpriority="high"`: it delays the first cover. The next visible pictures have `baja` instead (`imagen.html`), and the rest `lazy`.
- `navegacion.js` asks for the background of a page when its link is pointed at with a mouse or the phone menu opens. It reads that page's preloads, so there is no list to keep.

## Widths
Two only, set in `_tailwind.css`: `--ancho` (72rem: navbar, content) and `--lectura` (48rem: cards with long text). `default.html` already gives the column and its side margin, so a page never adds `container`, `max-w-…` or side
padding to its outer block.
The gaps above and below the content are `--aire-menu` and `--aire-pie` on every page: pages add no top or bottom padding
of their own. `--aire-pie` is 5rem below 64rem, between the last card and the end of the page or the navigation bar, and 3rem above that.
The exceptions: Acerca de mí (0 on phones; from tablet up 1.5rem above, the usual 3rem below) and the book pages (1.5rem above from 64rem up; below that width `.contenido` also leaves room for the navigation bar) and the reading pages (no gaps). Their `--alto` depends on it. If `--aire-menu` changes, adjust `--simbolos` on `/`, `/panoramica/` and `404.html` by the same amount.

## Cards of Libros and Panorámica
Title, text and link share the classes `ficha-titulo`, `ficha-texto` and `ficha-enlace` (`_tailwind.css`); change them there so
both pages stay alike. Libros uses the layout of the Panorámica card (one piece, picture to the edge without a border, 1.5rem between cards, the
whole card tappable) but keeps its own violet: cover on top on phones (below 40rem), at the right of the text above that. On phones covers are shown at 2:3; above
that they are wider and zoomed in, so they lose top or bottom (`recorte` in `books.yaml`: `desde-arriba` shows more of the top; `desde-abajo` keeps the bottom on phones and the top above that). From 80rem up all cards are equally high as long as the blurb stays
under about 410 characters.
Panorámica cards take the violet of Libros on hover. The two are styled separately (`assets/css/inicio.css`, `panoramica.css`), so change both.

## Navbar
Sticky, on every page except `/linktree`, always with its `barra` background (`.barra::before`). Straight edges: the phone menu, used below 56rem because the five links do not fit there, continues the bar, full width, rows of equal height. Do not give
`header` or `nav` a background in a page's styles: it covers that one. The small `translateY` values centre
the letters with the seal, which these fonts draw off-centre: measure the ink again if a font or size changes.

## Linktree
Same links, names and order as the menu, from `_data/navigation.yaml`. The icon is chosen by address inside `linktree.html` (Lucide, ISC licence); an address it does not know
gets an arrow. The page is opened mostly on phones, from Instagram: everything must fit without scrolling, also at 320x568, and stay light. Sizes are whole pixels and the labels have a
`translateY` in em, so that the letters are centred with the icons: measure again if the font changes. The portrait (`avatar-raul.svg`) is adapted
from a free Unsplash illustration by Alvaro Montoro (https://unsplash.com/illustrations/a-cartoon-illustration-of-a-man-with-a-mustache-6LiLBPBYQpM, Unsplash License), redrawn to look like the photo of
Acerca de mí: no RV seal, no border. The gap from the circle to the letters of the name is `--alto-aire`, and from the letters to the first link one and a half times that: the negative margins of the `h1` trim its box to
the letters, so measure them again if the font or its size changes. The name has no shadow: the `brightness` of the background is what keeps it readable.
`fondo-linktree.webp`, the background, is one of Raúl's paintings.

## Reading pages
Stories and chapters share it (`_includes/lector.html`); `root.html` loads its styles and scripts only there (collections `posts` and `capitulos`).

- **Header:** coloured, with the title and, up to the right edge, the painting (stories) or the book's cover (chapters), cropped to fill the height.
  On phones the picture goes below the title, full width; the cover there is a strip a third of the screen high, and `foco` in `_data/books.yaml` says which part of it shows.
- **Then:** the text, a poster with the next one (the previous one in the last), and a fixed bar, always the same: previous, Índice (chapters), Aa, next, and a line that advances while reading.
- It remembers the place, shows notes without leaving the line (`popover`), and prints black on white without the bar.
- **Each story's title colour** is `banda` (and `banda_texto` if white does not read on it) in its front matter, taken from its painting; without it, `violeta`.
- **Aa panel** (font, size, paper, line spacing, alignment, margins): marks `<html>` with `data-*` and keeps the choice in `localStorage`; nothing chosen, nothing marked. The papers are in `ajustes.css`; the one
  without choosing is `--hoja` in `lector.css`. `ajustes.js` is loaded without `defer`, so that the text never shows first in another style. Atkinson Hyperlegible (OFL) is downloaded only if chosen. The fonts
  have a visible label; the other options, a tooltip and a name for screen readers.
- Special Elite leaves space under its letters: `text-box` trims it in the bar, with margins for the browsers without it (older Firefox).

## Book pages
Their design is `.obra`: title in a coloured band. From 64rem up the page fits the screen and does not scroll (`--alto`): title and
comment on the left, chapters on the right with previous/next under them, and long content scrolls inside its card.
Below 64rem everything is stacked and the page scrolls.
Chapters are numbered `1.` (never "Capítulo 1:"); introductions, epilogues and bibliographies have no number, nor do Fríticos and Anotaciones. A new book's index opens with `Índice de capítulos`, or with the names of its parts. Headings and titles are in sentence case, without a colon at the end, even when the book prints them in capitals.
Chapters open in the same tab.
Behind the cards, a small motif repeated (`fondo_imagen` + `mosaico`), never one picture blown up, whose subject the cards would hide: the cover, or a `fondo-*` file.
Hotel Mastoraba and Anotaciones have no `mosaico`: theirs was drawn for the whole screen. Over any of these backgrounds, and on the reading pages, the navbar is more opaque.
The years of Anotaciones are drawn by `_includes/gurullos.html` (`dibujo: 'gurullos'`): the line tangles more each year, and a new year needs no drawing: add it like any chapter.
Previous and next (`.libro-nav`), nothing else (the catalogue and Panorámica are in the navbar), each keep to their own side, also when the other is missing (then, below 64rem, the link fills the bar), and always sit in the same place: a bar at the bottom of the screen below 64rem, the bottom of the right
column above that, with a fixed height. With a mouse, from 64rem up, `navegacion.js` changes the page in place, so the button under a still
cursor stays lit; without it they are ordinary links. The reader's bar (`.lector-nav`) does the same. Both ask for the neighbouring page in advance (`speculationrules`).
No shadows to hint at scrolling: use the white fade.

Below 64rem that bar is `fixed`, in `barra`, and carries on behind the phone's gesture bar. Do not make it sticky, and keep its `bottom` formula, which Chrome for Android
follows without jumps (developer.chrome.com/docs/css-ui/edge-to-edge). There `html` is `barra` too, because browsers paint their own strip with the page's background; `--fondo` is painted
by `body::before`. `--borde` is the height of the gesture bar; the viewport is `viewport-fit=cover`, so anything else fixed to an edge must leave room for it.
Fonts stay on the site itself (not Google Fonts): otherwise the text jumps while loading.

## Check
Look at every page the change can reach, at 390, 820 and 1440 px wide, and at `/linktree` at 320x568. Then the `ver-y-publicar` skill.
