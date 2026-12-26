# AGENTS.md

Personal site of the writer Raúl Vieytes, in Spanish. Jekyll 4 + Tailwind v4
(`jekyll-tailwindcss`): building needs no Node; the commands of `script/` do. Every push to `main` deploys to https://raulvieytes.github.io/ through
`.github/workflows/jekyll.yml`. There is no staging: check before pushing.

## Commands

```bash
bundle install                          # Ruby 3.4, as in CI
bundle exec jekyll serve --livereload   # http://localhost:4000; restart after editing _config.yml
bundle exec ruby script/check.rb        # strict build in a temp dir + checks; run after every change
```

- `script/check.rb` must end with `0 error(s)`. It finds broken links, images and anchors (also wrong case),
  stories that are skipped or lack a title or image, incomplete books, chapters that do not match their book's `indice`, pictures without measures, pages without the preview of shared links, and material without an origin.
  Three `WARN` lines are expected (Antágono and Pobreza, "Próximamente", and the origins to confirm): fix any other. If the build fails, the reason is above the `from …` lines.
- A YAML error in a page stops the build (`strict_front_matter` in `_config.yml`), and so does a Tailwind error: the deploy fails and the old site stays up.
- Two workflows: `jekyll.yml` deploys, and stops only if the build fails, the stylesheet is empty or some material has no origin ("Assets"); `control.yml` runs the
  check on pull requests and on `main`, and shows red without stopping the deploy.
- `Gemfile.lock` covers macOS (Apple chip), Linux and Windows. On another system, `bundle lock --add-platform <name>`; leave it out of an unrelated commit.
- The Node commands of `script/` install what they need the first time, in `node_modules` (ignored by git). Never run `npm install` by hand here: it removes packages.

## Skills
Step-by-step guides for what the author asks most, in `.claude/skills/`. Claude Code loads them by itself; **any other agent: read the matching file before starting.**

| Request | File |
| --- | --- |
| Add or replace a chapter, publish a new book, from PDFs | `.claude/skills/libros-y-capitulos/SKILL.md` |
| Add a story | `.claude/skills/agregar-cuento/SKILL.md` |
| Correct a phrase; change a blurb, comment, cover, picture, menu link or email | `.claude/skills/corregir-y-cambiar/SKILL.md` |
| Change the design: styles, layouts, backgrounds, fonts, navbar, reading pages | `.claude/skills/diseno/SKILL.md` |
| Show how it looks; publish | `.claude/skills/ver-y-publicar/SKILL.md` |

The person who asks may not program: talk to them in plain words, in their language, and run the commands yourself.

## Where things are

| To change | Edit |
| --- | --- |
| Book list: blurbs, covers, order, links | `_data/books.yaml`; `index.html` generates the list |
| Phrases at the top of `/` and `/panoramica/` | `index.html`, `panoramica.html` |
| Styles of one page | `assets/css/<name>.css`, chosen with `estilos:` in its front matter |
| Backgrounds | `cuadro` (`/`, `/panoramica/`, `404.html`) or `fondo_imagen` (books) in the front matter; see the `diseno` skill |
| Previous / next at the foot of a book | `_includes/libro-nav.html`; the order comes from `_data/books.yaml` |
| Pictures: reserved space, soft copy while loading, light copies | `_includes/imagen.html`; see "Pictures" |
| Preview of shared links (WhatsApp, Facebook, X): picture, title, opening words | `_includes/compartir.html`, `script/compartir.mjs`; see "Shared links" |
| One book's page: comment, chapter list, colours, background | Front matter and text of `_libros/<book>.html` |
| Layout of all book pages | `_layouts/libro.html`, with the `.obra` styles in `_tailwind.css` |
| Reading page of the stories and chapters | `_includes/lector.html`, filled by `_layouts/post.html` and `_layouts/lectura.html`; `assets/css/lector.css`, `assets/js/lector.js`; see the `diseno` skill |
| "Aa" panel of the reading pages | `_includes/ajustes.html`, `assets/css/ajustes.css`, `assets/js/ajustes.js` |
| Chapter PDFs | `assets/pdf/<book>/` |
| Text of a chapter | `_capitulos/<book>/NN-<slug>.html`; see "Text of the chapters" |
| Stories, and their grid at `/panoramica/` | `_posts/YYYY-MM-DD-slug.md`; `panoramica.html` generates the grid |
| About page | `about.md` (text), `_layouts/about.html` (photo) |
| Navbar, phone menu (the site has no footer) | `_includes/header.html`, `navigation.html`; styles in `_tailwind.css`; links in `_data/navigation.yaml` |
| `/linktree`, the page linked from Instagram | `linktree.html`; see the `diseno` skill |
| Colours | `@theme static` in `_tailwind.css`; see "Colours" |
| Fonts | Files and licences in `assets/fonts/`; `@font-face` and names in `_tailwind.css`; see the `diseno` skill |
| Icons | `favicon.ico`, `apple-touch-icon.png`, both made from `assets/img/sello-rv-alpha.png` (2.9 MB: pages use `sello-rv-chico.png`) |

Books and chapters are Jekyll collections (`_libros/`, `_capitulos/`, declared in `_config.yml` with their layouts). Their address is the `permalink` of each file, not its folder.
**`_data/books.yaml` is the only list of books.** A book without `url` shows "Próximamente" instead of a link and is skipped by
previous/next. Antágono and Pobreza have placeholder covers
(`tapa-provisoria-*.webp`): when the real cover arrives, change `tapa` and delete them. If a page moves, put its old address in `redirect_from:` in the front matter of the new one, as `index.html` does with `/libros/`.
The other pages go through `_layouts/root.html` → `default.html` → `post.html`, `lectura.html`, `libro.html` or `about.html`; `index.html`, `panoramica.html` and `404.html` stop at `default`, and `linktree.html` uses `root` alone.

## Recipes

### Change a blurb or replace a cover
1. Edit the book in `_data/books.yaml` (single quotes; write `'` inside as `''`). The book's own page has a separate, longer
   text: leave it unless asked.
2. Never overwrite a `cuadro…` image: they are paintings shared by stories, covers and backgrounds. Add a new
   file and change the references. To see who uses one: `grep -rn --exclude-dir=.git --exclude-dir=_site "name.jpg" .`
3. Use `/assets/img/…` paths, never `raw.githubusercontent.com`, and then do "Pictures" below.

### Pictures
Every picture, in short: free and with its origin in `_data/origenes.yaml` ("Assets"); the original is never touched or overwritten; the page serves light copies of it; its space is reserved; a soft, blurred copy written inside the page shows while it loads; and it has an `alt` text in Spanish, or `alt=""` if it only decorates.
A picture in the page follows the steps below. A painting behind the whole page is a background: see "Add a full-page background" in the `diseno` skill.

Show every photo with `{% include imagen.html src="/assets/img/x.jpg" alt="…" sizes="…" %}`. It reserves the space (no jumps), shows a tiny soft
copy while loading (`previa`, written inside the page), and serves WebP copies from `assets/img/chicas/`. All that comes from `_data/imagenes.yaml`.
Bring a new photo in with `node script/foto.mjs "photo.png" new-name --origen 'Pintura de Raúl Vieytes'` (where it comes from, and its licence if it is not the author's; see "Assets"): upright, at most 1600 px, without its hidden data (place, camera), never over another one; it prints the address to use.
After adding or changing a picture, story image or cover, run `node script/revisar.mjs` (it runs `script/imagenes.mjs`, `script/fondos.mjs`, `script/compartir.mjs` and the check). It keeps existing copies: if you replace a file under the
same name, delete its copies first. Without it the page still works with the original file, and the check warns.
The copies are 700, 1080 and up to 1400 px wide (a small picture is copied only if it is heavy). `sizes` must say the width at which the picture is really shown, margins included, or phones download more than they need.

If a style crops a photo, choose the part that shows with `--lugar`, not `object-position`: it places the photo and its soft copy together.

### Shared links
`_includes/compartir.html` writes the preview tags of every page except `404.html`. The words are always the author's, never written for the preview: the first 200 letters of a story or chapter
(without headings or epigraph), the blurb of a book, the phrase of `/` and `/panoramica/`. The picture is the story's `image`, the book's `tapa`, or `compartir:` in the front matter of the other pages.
`script/compartir.mjs`, run by `script/revisar.mjs`, makes its 1200x630 JPG in `assets/img/compartir/`: covers and photos whole, paintings filling it. So a new story, book or cover needs no extra step, and the check fails if the JPG is missing.
It keeps the ones that exist: if you replace a picture under the same name, delete its JPG first. The apps remember a preview for days: a link already shared may go on showing the old one.

### Add a story
`script/cuento.mjs` makes the file from the author's document (steps in the `agregar-cuento` skill). What it writes, in `_posts/YYYY-MM-DD-slug.md`:
```yaml
---
title: "Título del cuento"
image: /assets/img/nombre.jpg
banda: '#d0246f'   # title colour, from the painting; optional
---
```
- `layout` and `author` come from `defaults` in `_config.yml`. The title is quoted (a `:` breaks YAML otherwise). `image` is required. The first paragraph is the grid card's text.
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

### Colours
Defined once, in `@theme static` in `_tailwind.css`. Use them as classes (`bg-violeta`, `text-tinta`) or, in CSS, as `var(--color-violeta)`.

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

### Change the contact email or the Instagram account
Email: `about.md` (twice on one line) and `Correo` in `_data/navigation.yaml` (menu and `/linktree`). Instagram: the same two files.

### Design
Read the `diseno` skill first. Always: use the named colours; pages add no outer width or padding (`--ancho`, `--lectura`, `--aire-*` give it); give `header` and `nav` no background; use the white fade, never a shadow, to hint at scrolling; fonts on the site itself.

## Traps
- **GitHub Pages is stricter than `jekyll serve`.** File names are case-sensitive there. Book pages take the final slash (`/lafinur/`; Kelper and Belgrano are under `/libros/`); `/acerca-de-mi` and `/linktree` do not.
- Any new file in the root is published unless it starts with `_` or `.`, or is in `exclude:` in `_config.yml`.
- Git keeps every version of an image or PDF for ever. Bring photos in with `script/foto.mjs` ("Pictures"). No spaces or capitals in new names.

## Text of the chapters
Each chapter is a page of the site, made from its PDF. The file in `_capitulos/` is the source from then on: **correct it by hand, there**.
Its front matter is only `libro` (the `carpeta` of the book's page), `pdf` (as in the book's `indice`) and `permalink`. Title, number and order come from `indice`,
where each chapter is one line, `- { numero: '1.', titulo: '…', pdf: '…' }`: the scripts read no other form. The lists open the reading page if there is one, otherwise the PDF.

- **Add, replace, cut a book into chapters:** `script/libro.mjs`; steps in the `libros-y-capitulos` skill. Only PDFs downloaded from Google Docs work: the paragraphs are read from their raw objects.
- **Replacing keeps the corrections made by hand:** it joins the page, a fresh conversion of the old PDF and the new PDF (`git merge-file`, word by word), and lists the clashes. So never change a PDF in `assets/pdf/` directly.
- **`node script/lectura/verificar.mjs <book>`** compares every letter with the PDF, and `--cambios` lists what was corrected by hand. It ends with `0 differ`, unless a word was corrected only on the page:
  that difference stays until the author sends a new PDF. Alignment, verse and italics are not verified: look at the page beside the PDF.
- A `permalink` never changes once published, even if the title does.
- The text carries only what the PDF shows: `p` and `h2` with `centro`, `derecha`, `verso` (`--x`: its indent), `cita`, `sangrada`, `sin-sangria`, `francesa`, `aire` (blank line
  before), `grande`; `span.versalita`; `small` (letters the PDF prints smaller); `img.signo` (a drawn sign inside a line); notes in one final `<section class="notas">`. Also `figure`, `em`, `strong`, `u`, `sub`, and the marks of the notes (`sup.llamada`, `a.volver`). No other styling in these files.
- Greek with accents needs `literata*-greek-ext.woff2`; a few signs (✮ ♱ ∴ ọ) are shown in a font of the visitor's device.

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
**Everything on the site is free material: the author's own work, or pictures, fonts and code under a free licence. Nothing paid, nothing of unknown origin, nothing copied from the internet because it was there.**
- `_data/origenes.yaml` says where each picture, font and script comes from. A new one without its line, or a page that loads something from another site, is an error in the check **and stops the deploy** (`script/licencias.rb`). Never silence it with an invented origin: ask the person, or use something else.
- Free means that anyone may use it on a public site without paying or asking: public domain, CC0, CC BY, CC BY-SA, OFL, MIT, Apache, Unsplash. Not CC NC or ND, "free for personal use", trials, press photos or pictures from a search.
- Fonts and code also keep their licence text beside them (`assets/fonts/LICENCIA-*.txt`).
- "A confirmar" marks what was already here and the author still has to confirm. Do not use it for anything new.
