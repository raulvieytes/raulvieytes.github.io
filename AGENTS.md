# AGENTS.md

Personal site of the writer Raúl Vieytes, in Spanish. Jekyll 3.10 (`github-pages` gem) + Tailwind v4
(`jekyll-tailwindcss`, no Node). Every push to `main` deploys to https://raulvieytes.github.io/ through
`.github/workflows/jekyll.yml`. There is no staging: check before pushing.

## Commands

```bash
bundle install                          # Ruby 3.4, as in CI
bundle exec jekyll serve --livereload   # http://localhost:4000; restart after editing _config.yml
bundle exec ruby script/check.rb        # strict build in a temp dir + checks; run after every change
```

- `script/check.rb` must end with `0 error(s)`. It finds broken links, images and anchors (also wrong case),
  stories that are skipped or lack a title or image, incomplete books, chapters that do not match their book's `indice`, and pictures without measures.
  Two `WARN` lines are expected (Antágono and Pobreza, "Próximamente"): fix any other. If the build fails, the reason is above the `from …` lines.
- `jekyll build` without `--strict_front_matter` hides YAML errors: exit code 0, and the story is published
  with no title and today's date. CI builds with it, so a YAML error stops the deploy and the old site stays up.
- Two workflows: `jekyll.yml` deploys, and stops only on a YAML error or an empty stylesheet; `control.yml` runs the
  check on pull requests and on `main`, and shows red without stopping the deploy.
- **macOS:** `bundle install` adds `arm64-darwin` lines to `Gemfile.lock`; leave them out of an unrelated commit.
  If it stops with "Your bundle only supports platforms…", run `bundle lock --add-platform arm64-darwin`.
- The Node commands of `script/` install what they need the first time, in `node_modules` (ignored by git). Never run `npm install` by hand here: it removes packages.

## Skills
Step-by-step guides for what the author asks most, in `.claude/skills/`. Claude Code loads them by itself; **any other agent: read the matching file before starting.**

| Request | File |
| --- | --- |
| Add or replace a chapter, publish a new book, from PDFs | `.claude/skills/libros-y-capitulos/SKILL.md` |
| Add a story | `.claude/skills/agregar-cuento/SKILL.md` |
| Correct a phrase; change a blurb, comment, cover, picture, menu link or email | `.claude/skills/corregir-y-cambiar/SKILL.md` |
| Show how it looks; publish | `.claude/skills/ver-y-publicar/SKILL.md` |

The person who asks may not program: talk to them in plain words, in their language, and run the commands yourself.

## Where things are

| To change | Edit |
| --- | --- |
| Book list: blurbs, covers, order, links | `_data/books.yaml`; `index.html` generates the list |
| Previous / next at the foot of a book | `_includes/libro-nav.html`; the order comes from `_data/books.yaml` |
| Pictures: reserved space, soft copy while loading, light copies | `_includes/imagen.html`; see "Pictures" |
| One book's page: comment, chapter list, colours, background | Front matter and text of `_libros/<book>.html` |
| Layout of all book pages | `_layouts/libro.html`, with the `.obra` styles in `_tailwind.css` |
| Reading page of the stories and chapters | `_includes/lector.html`, filled by `_layouts/post.html` and `_layouts/lectura.html`; `assets/css/lector.css`, `assets/js/lector.js`. See "Reading pages" |
| "Aa" panel of the reading pages | `_includes/ajustes.html`, `assets/css/ajustes.css`, `assets/js/ajustes.js` |
| Chapter PDFs | `assets/pdf/<book>/` |
| Text of a chapter | `_capitulos/<book>/NN-<slug>.html`; see "Text of the chapters" |
| Stories, and their grid at `/panoramica/` | `_posts/YYYY-MM-DD-slug.md`; `panoramica.html` generates the grid |
| About page | `about.md` (text), `_layouts/about.html` (photo, styles) |
| Navbar, phone menu (the site has no footer) | `_includes/header.html`, `navigation.html`; styles in `_tailwind.css`; links in `_data/navigation.yaml` |
| `/linktree`, the page linked from Instagram | `linktree.html`; see "Linktree" |
| Colours | `@theme static` in `_tailwind.css`; see "Colours" |
| Fonts | Files and licences in `assets/fonts/`; `@font-face` and names in `_tailwind.css`; `_layouts/root.html` preloads the main ones. `literata.woff2` and its italic are cut to optical sizes 12 to 72 and weights 400 to 800 (`subset-font` from npm, `variationAxes`): lighter, and almost nothing here is smaller than 12 px. `font-display: block`, so that text never shows first in another font. Pages use the classes `font-special-elite`, `font-literata`. The name (navbar, `/linktree`) is in Lacquer, `font-lacquer`: shown in lower case with CSS, and the file has only the letters of the name, so for any other text subset it again from the full font |
| Icons | `favicon.ico`, `apple-touch-icon.png`, both made from `assets/img/sello-rv-alpha.png` (2.9 MB: pages use `sello-rv-chico.png`) |

Books and chapters are Jekyll collections (`_libros/`, `_capitulos/`, declared in `_config.yml` with their layouts). Their address is the `permalink` of each file, not its folder.
**`_data/books.yaml` is the only list of books.** A book without `url` shows "Próximamente" instead of a link and is skipped by
previous/next. Antágono and Pobreza have placeholder covers
(`tapa-provisoria-*.webp`): when the real cover arrives, change `tapa` and delete them. `libros.html` only redirects the old address `/libros` to `/`.
The other pages go through `_layouts/root.html` → `default.html` → `post.html`, `lectura.html`, `libro.html` or `about.html`; `index.html`, `panoramica.html` and `404.html` stop at `default`, and `linktree.html` uses `root` alone.

## Recipes

### Change a blurb or replace a cover
1. Edit the book in `_data/books.yaml` (single quotes; write `'` inside as `''`). The book's own page has a separate, longer
   text: leave it unless asked.
2. Never overwrite a `cuadro…` image: they are paintings shared by stories, covers and backgrounds. Add a new
   file and change the references. To see who uses one: `grep -rn --exclude-dir=.git --exclude-dir=_site "name.jpg" .`
3. Use `/assets/img/…` paths, never `raw.githubusercontent.com`, and then do "Pictures" below.

### Pictures
Show every photo with `{% include imagen.html src="/assets/img/x.jpg" alt="…" sizes="…" %}`. It reserves the space (no jumps), shows a tiny soft
copy while loading (`previa`, written inside the page), and serves WebP copies from `assets/img/chicas/`. All that comes from `_data/imagenes.yaml`.
Bring a new photo in with `node script/foto.mjs "photo.png" new-name`: upright, at most 1600 px, without its hidden data (place, camera), never over another one; it prints the address to use.
After adding or changing a picture, story image or cover, run `node script/revisar.mjs` (it runs `script/imagenes.mjs` and the check). It keeps existing copies: if you replace a file under the
same name, delete its copies first. Without it the page still works with the original file, and the check warns.
The copies are 700, 1080 and up to 1400 px wide (a small picture is copied only if it is heavy). `sizes` must say the width at which the picture is really shown, margins included, or phones download more than they need.

If a style crops a photo, choose the part that shows with `--lugar`, not `object-position`: it places the photo and its soft copy together.

### Add a story
`script/cuento.mjs` makes the file from the author's document (steps in the `agregar-cuento` skill). What it writes, in `_posts/YYYY-MM-DD-slug.md`:
```yaml
---
title: "Título del cuento"
layout: post
author: Raúl Vieytes
image: /assets/img/nombre.jpg
banda: '#d0246f'   # title colour, from the painting; optional
---
```
- The title is quoted (a `:` breaks YAML otherwise). `image` is required. The first paragraph is the grid card's text.
  Nothing else to edit: the story appears in the grid, newest first, at `/YYYY/MM/DD/slug.html`. A future date is not published.
- Each paragraph is a `<p>` with a blank line around it, with the classes of the chapters (`centro`, `derecha`, `aire`). Older stories use Markdown, where `-Hola` is a paragraph and `- Hola` turns into a bullet list.
- Renaming the file of a published story breaks its links. Same-date stories sort by file name.

### Add a book
`node script/libro.mjs nuevo` makes `_libros/<slug>.html` and its entry in `_data/books.yaml`, before the unfinished books or in place of one with the same title; `agregar` adds the chapters (steps in the
`libros-y-capitulos` skill). The fields of the page are explained in `_layouts/libro.html`; the text below them is the author's comment (may be empty). Never put HTML layout or `<style>` in a book page: change the layout for all of them.

### Rename a menu item
`_data/navigation.yaml`; for Panorámica, also `volver_titulo` in `_layouts/post.html`. The tab says "Raúl Vieytes" in all of them. The current page is marked by comparing `page.url` with `url:`
in `_includes/navigation.html`, so keep both equal. `/linktree` takes its links from the same file.
To **add** one: its line there and its icon in `linktree.html`. Then see whether the links still fit in the navbar (if not, raise `56rem`, three times in `header.html`) and look at `/linktree` at 320x568, where nothing may scroll.

### Change the backgrounds of `/` and `/panoramica/`
Files: `fondo-libros-*` (from `cuadro-25.jpg`) and `fondo-pano-*` (from `cuadro-9.jpg`), each as `ancho-hd` (3840 px wide) and `alto-hd`
(1860 px wide, the middle 60% of the width, for screens of 3:4 or narrower) and `movil` (the same, smaller, for phones), in AVIF with a WebP fallback. `_includes/fondo-cuadro.html` shows
them, from `cuadro` and `cuadro_color` in the front matter of the page. They are not plain crops:
the painting was enlarged and cleaned, and 600 rows of texture from its own top strip were added above, so that the painted symbols fall **below** the phrase instead of behind it. The original `cuadro-*` files are untouched.

- `.fondo-cuadro` in `_tailwind.css` places the image; its numbers (892, 1076, 3079 x 3080, at the scale of the original painting) are the position of the symbols in it.
- Each page sets `--simbolos`, the height where the symbols start. If a phrase, its size or the navbar changes, adjust it.
- `.bajo-simbolos` leaves the gap for the symbols above the first card.
- For a new image: AVIF with 4:4:4 colour, quality 50 to 60 (WebP and ordinary JPEG smear the purple lettering), under about
  1 MB, new file names, old files deleted, `cuadro_color` set to its main colour, and "Fast backgrounds" below. `sips` cannot make AVIF 4:4:4; use
  `sharp` or `avifenc`. Then look at the header, the menu and the phrases, which sit directly on the painting.

### Fast backgrounds
They all show at once a tiny copy written inside the page (`_data/fondos.yaml`), until the real one covers it. On `/`, `/panoramica/` and Anotaciones, phones get a lighter file (`-movil`, `fondo_movil` in a book), never narrower than their screen: the painting would grow.
- `node script/revisar.mjs` remakes the tiny copies. After replacing one of those three, run also `node script/fondos.mjs <libros|pano|anotaciones>`, for its phone file. Without them, phones or the first instant show the old picture.
- A background cannot be transparent: its soft copy, underneath, would show through.
- `root.html` preloads the background. The `media` of the preloads and of the styles must match, or two files are downloaded.
- Do not give the background `fetchpriority="high"`: it delays the first cover. The covers after the first have `baja` instead (`imagen.html`).
- A script in `root.html` asks for the background of a page when its link is pointed at with a mouse or the phone menu opens. It reads that page's preloads, so there is no list to keep.

### Colours
Defined once, in `@theme static` in `_tailwind.css`. Use them as classes (`bg-violeta`, `text-tinta`) or, inside a page's
`<style>`, as `var(--color-violeta)`. They name the colours the site already had, plus `tinta`, `noche` and `barra` for the menu.

| Name | Value | Used for | Text that reads well on it |
| --- | --- | --- | --- |
| `tinta` | `#241a2b` | text and menu | `papel`, `crema` |
| `noche` | `#3d1440` | current page in the menu | `papel`, `amarillo` |
| `violeta` | `#833085` | book cards; current page in the phone menu | white, `papel`, `amarillo` |
| `amarillo` | `#facc15` | links on `violeta` | `tinta`, `noche` |
| `ocre` | `#9a6700` | links on the cream cards of Panorámica | `papel` |
| `crema` | `#f9f8e0` | phrases on a painting | `tinta`, `violeta` |
| `papel` | `#fbf6df` | page of Kelper, cards of Panorámica, buttons of `/linktree` | `tinta`, `violeta` |
| `arena` | `#eae3c9` | page of Acerca de mí | `tinta`, `violeta` |
| `barra` | `#efe8d0` | navbar, phone menu | `tinta`, `violeta` |

- Reuse one of these before adding a colour. Never put `amarillo` or `crema` on a light background, nor grey text on a painting.
- **The author chose the colours of the content; do not "improve" them**, even where contrast is low: the white and yellow
  phrases on `/`, the colour-changing words (`.texto-colores`), and each book page's own palette (teal in Fríticos and
  Mastoraba, light blue in Belgrano, the rainbow in Lafinur). Those stay as literal values in the front matter of their page.

### Widths
Two only, set in `_tailwind.css`: `--ancho` (72rem: navbar, content) and `--lectura` (48rem: cards with long text). `default.html` already gives the column and its side margin, so a page never adds `container`, `max-w-…` or side
padding to its outer block.
The gaps above and below the content are `--aire-menu` and `--aire-pie` on every page: pages add no top or bottom padding
of their own. `--aire-pie` is 5rem below 64rem, between the last card and the end of the page or the navigation bar, and 3rem above that.
The exceptions: Acerca de mí (0 on phones; from tablet up 1.5rem above, the usual 3rem below) and the book pages (1.5rem above from 64rem up; below that width `.contenido` also leaves room for the navigation bar) and the reading pages (no gaps). Their `--alto` depends on it. If `--aire-menu` changes, adjust `--simbolos` on `/` and `/panoramica/` by the same amount.

### Cards of Libros and Panorámica
Title, text and link share the classes `ficha-titulo`, `ficha-texto` and `ficha-enlace` (`_tailwind.css`); change them there so
both pages stay alike. Libros uses the layout of the Panorámica card (one piece, picture to the edge without a border, 1.5rem between cards, the
whole card tappable) but keeps its own violet: cover on top on phones (below 40rem), at the right of the text above that. On phones covers are shown at 2:3; above
that they are wider and zoomed in, so they lose top or bottom (`recorte: desde-arriba` in `books.yaml` keeps the top). From 80rem up all cards are equally high as long as the blurb stays
under about 410 characters.
Panorámica cards take the violet of Libros on hover. The two are styled separately (`catalogo-estilos.html`, `panoramica.html`), so change both.

### Navbar
Sticky, on every page except `/linktree`, always with its `barra` background (`.barra::before`). Straight edges: the phone menu, used below 56rem because the five links do not fit there, continues the bar, full width, rows of equal height. Do not give
`header` or `nav` a background in a page's `<style>`: it covers that one. The small `translateY` values centre
the letters with the seal, which these fonts draw off-centre: measure the ink again if a font or size changes.

### Linktree
Same links, names and order as the menu, from `_data/navigation.yaml`. The icon is chosen by address inside `linktree.html` (Lucide, ISC licence); an address it does not know
gets an arrow. The page is opened mostly on phones, from Instagram: everything must fit without scrolling, also at 320x568, and stay light. Sizes are whole pixels and the labels have a
`translateY` in em, so that the letters are centred with the icons: measure again if the font changes. The portrait (`avatar-raul.svg`) is adapted
from a free Unsplash illustration by Alvaro Montoro (https://unsplash.com/illustrations/a-cartoon-illustration-of-a-man-with-a-mustache-6LiLBPBYQpM, Unsplash License), redrawn to look like the photo of
Acerca de mí: no RV seal, no border. The gap from the circle to the letters of the name is `--aire`, and from the letters to the first link one and a half times that: the negative margins of the `h1` trim its box to
the letters, so measure them again if the font or its size changes. The name has no shadow: the `brightness` of the background is what keeps it readable.
`fondo-linktree.webp`, the background, is one of Raúl's paintings.

### Change the contact email
`about.md` (twice on one line) and `Correo` in `_data/navigation.yaml` (menu and `/linktree`).

## Traps
- **GitHub Pages is stricter than `jekyll serve`.** File names are case-sensitive there. Book pages take the final slash (`/lafinur/`; Kelper and Belgrano are under `/libros/`).
- Any new file in the root is published unless it starts with `_` or `.`, or is in `exclude:` in `_config.yml`. That list
  replaces Jekyll's defaults, so keep `Gemfile`, `Gemfile.lock`, `node_modules` and `vendor` in it.
- Git keeps every version of an image or PDF for ever. Bring photos in with `script/foto.mjs` ("Pictures"). No spaces or capitals in new names.

## Reading pages

### The reader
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

### Text of the chapters
Each chapter is a page of the site, made from its PDF. The file in `_capitulos/` is the source from then on: **correct it by hand, there**.
Its front matter is only `libro` (the `carpeta` of the book's page), `pdf` (as in the book's `indice`) and `permalink`. Title, number and order come from `indice`,
where each chapter is one line, `- { numero: '1.', titulo: '…', pdf: '…' }`: the scripts read no other form. The lists open the reading page if there is one, otherwise the PDF.

- **Add, replace, cut a book into chapters:** `script/libro.mjs`; steps in the `libros-y-capitulos` skill. Only PDFs downloaded from Google Docs work: the paragraphs are read from their raw objects.
- **Replacing keeps the corrections made by hand:** it joins the page, a fresh conversion of the old PDF and the new PDF (`git merge-file`, word by word), and lists the clashes. So never change a PDF in `assets/pdf/` directly.
- **`node script/lectura/verificar.mjs <book>`** compares every letter with the PDF, and `--cambios` lists what was corrected by hand. It ends with `0 differ`, unless a word was corrected only on the page:
  that difference stays until the author sends a new PDF. Alignment, verse and italics are not verified: look at the page beside the PDF.
- A `permalink` never changes once published, even if the title does.
- The text carries only what the PDF shows: `p` and `h2` with `centro`, `derecha`, `verso` (`--x`: its indent), `cita`, `sangrada`, `sin-sangria`, `francesa`, `aire` (blank line
  before), `grande`; `span.versalita`; `small` (letters the PDF prints smaller); `img.signo` (a drawn sign inside a line); notes in one final `<section class="notas">`. Also `figure`, `em`, `strong`, `u`, and the marks of the notes (`sup.llamada`, `a.volver`). No other styling in these files.
- Greek with accents needs `literata*-greek-ext.woff2`; a few signs (✮ ♱ ∴ ọ) use the reader's own font.

## Book pages
Their design is `.obra`: title in a coloured band. From 64rem up the page fits the screen and does not scroll (`--alto`): title and
comment on the left, chapters on the right with previous/next under them, and long content scrolls inside its card.
Below 64rem everything is stacked and the page scrolls.
Same labels in every book: chapters are numbered `1.` (never "Capítulo 1:"; introductions, epilogues and bibliographies have no number), and the index opens with a
heading in sentence case, without a colon (`Índice de capítulos`). Every title and heading of an index is in sentence case, even when the book prints it in capitals.
Chapters open in the same tab.
Behind the cards, a small motif repeated (`fondo_imagen` + `mosaico`), never one picture blown up, whose subject the cards would hide: the cover, or a `fondo-*` file.
Hotel Mastoraba and Anotaciones have no `mosaico`: theirs was drawn for the whole screen. There the navbar gets a stronger background.
The years of Anotaciones are drawn by `_includes/gurullos.html` (`dibujo: 'gurullos'`): the line tangles more each year, and a new year needs no drawing: add it like any chapter.
Previous and next (`.libro-nav`), nothing else (the catalogue and Panorámica are in the navbar), each keep to their own side, also when the other is missing (then, below 64rem, the link fills the bar), and always sit in the same place: a bar at the bottom of the screen below 64rem, the bottom of the right
column above that, with a fixed height. With a mouse, from 64rem up, a small script in `root.html` changes the page in place, so the button under a still
cursor stays lit; without it they are ordinary links. The reader's bar (`.lector-nav`) does the same. Both ask for the neighbouring page in advance (`speculationrules`).
No shadows to hint at scrolling: use the white fade.

Below 64rem that bar is `fixed`, in `barra`, and carries on behind the phone's gesture bar. Do not make it sticky, and keep its `bottom` formula, which Chrome for Android
follows without jumps (developer.chrome.com/docs/css-ui/edge-to-edge). There `html` is `barra` too, because browsers paint their own strip with the page's background; `--fondo` is painted
by `body::before`. `--borde` is the height of the gesture bar; the viewport is `viewport-fit=cover`, so anything else fixed to an edge must leave room for it.

Keep a page's `<style>` before its content, and fonts on the site itself (not Google Fonts): either one moved makes the text
jump while loading.

## Text
- Everything a visitor reads is in rioplatense Spanish (voseo: "podés", "tenés").
- Stories, blurbs, the about page and the one-line phrases belong to the author. Irony, invented authors, odd words and
  inconsistent facts are deliberate. Never correct, complete, translate or restyle them: paste what you are given, report
  a suspected typo instead of fixing it, and ask for a missing blurb instead of writing one.

## Before you push
Never edit on `main`: one branch per change, from an up-to-date `main`. The commands here and in the skills are plain `git` and `gh`; the user's own rules come first (another tool, such as GitButler, or when to push).
The repository is public: a pushed branch can already be read, and a merge publishes the site. Wait for a clear yes before pushing new texts or pictures, and always before merging.
Run the check, then look at each page you touched in a browser at phone and desktop width, and follow the previous/next links if you touched a book.
Merge pull requests into `main` with a squash merge.

## Assets
Use only free material: the author's own work, or fonts, images and code under a free licence. Nothing paid, and nothing
of unknown origin.
