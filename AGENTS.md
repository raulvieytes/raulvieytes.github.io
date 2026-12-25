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
  stories that are skipped or lack a title or image, and differences between the two book lists.
  Its `WARN` lines are known problems. If the build fails, the reason is above the `from …` lines.
- `jekyll build` without `--strict_front_matter` hides YAML errors: exit code 0, and the story is published
  with no title and today's date. CI builds with it, so a YAML error stops the deploy and the old site stays up.
- Two workflows: `jekyll.yml` deploys, and stops only on a YAML error or an empty stylesheet; `control.yml` runs the
  check on pull requests and on `main`, and shows red without stopping the deploy.
- **macOS:** `bundle install` adds `arm64-darwin` lines to `Gemfile.lock`; leave them out of an unrelated commit.
  If it stops with "Your bundle only supports platforms…", run `bundle lock --add-platform arm64-darwin`.

## Where things are

| To change | Edit |
| --- | --- |
| Book list: blurbs, covers, order, links | `index.html` (`/`) **and** `libros.html` (`/libros`) |
| One book's page and its chapter list | `kelper.html`, `belgrano.html`, `lafinur.html`, `hotel-mastoraba.html`, `historias.html`, `anotaciones.html`, `fritikos.html` |
| Chapter PDFs | `assets/pdf/<book>/` |
| Stories, and their grid at `/panoramica/` | `_posts/YYYY-MM-DD-slug.md`; `panoramica.html` generates the grid |
| About page | `about.md` (text), `_layouts/about.html` (photo, styles) |
| Navbar, phone menu, footer | `_includes/header.html`, `navigation.html`, `footer.html`; styles in `_tailwind.css`; links in `_data/navigation.yaml` |
| Colours | `@theme static` in `_tailwind.css`; see "Colours" |
| Fonts | Files and licences in `assets/fonts/`; `@font-face` and names in `_tailwind.css`; `_layouts/root.html` preloads the three main ones. Pages use the classes `font-special-elite`, `font-literata` |
| Icons | `favicon.ico`, `apple-touch-icon.png`, both made from `assets/img/sello-rv-alpha.png` (2.9 MB: pages use `sello-rv-chico.png`) |

**`index.html` and `libros.html` are two hand-written copies of the book list**, with the same books in the same order.
`index.html` is the current one; `libros.html` has older text for 7 of 9 books and one older cover. Put every change in both.
Do not copy text from `libros.html` to `index.html`. Their background and card styles are shared: `_includes/catalogo-estilos.html`.

**`_data/books.yaml` is not used by any page**: editing it changes nothing on the site.
Everything else goes through `_layouts/root.html` → `default.html` → `post.html` or `about.html`.

## Recipes

### Change a blurb or replace a cover
1. `grep -n "Book title" index.html libros.html` and edit the block in both files. The old text may differ
   between them. The book's own page has a separate, longer text: leave it unless asked.
2. Never overwrite a `cuadro…` image: they are paintings shared by stories, covers and backgrounds. Add a new
   file and change the references. To see who uses one: `grep -rn --exclude-dir=.git --exclude-dir=_site "name.jpg" .`
3. Use `/assets/img/…` paths, never `raw.githubusercontent.com`. Cover `<img>` tags carry `width` and `height` (the
   file's own pixel size) and, from the third book on, `loading="lazy"`: update the numbers with the file.

### Add a story
1. Create `_posts/YYYY-MM-DD-slug.md`, lower case, no accents, not a future date:
   ```yaml
   ---
   title: "Título del cuento"
   layout: post
   author: Raúl Vieytes
   image: /assets/img/nombre.jpg
   ---
   ```
2. Quote the title (a `:` breaks YAML otherwise). `image` is required. The first paragraph is the grid card's text.
   Nothing else to edit: the story appears in the grid, newest first, at `/YYYY/MM/DD/slug.html`.
3. Dialogue: `-Hola` is a paragraph, `- Hola` turns into a bullet list. Separate paragraphs with a blank line.
4. Renaming the file of a published story breaks its links. Same-date stories sort by file name.

### Add a book
1. PDFs in `assets/pdf/<slug>/`, cover (portrait) in `assets/img/`.
2. Copy `anotaciones.html` to `<slug>.html`. Change `permalink: /<slug>/`, `title`, the `secciones` list
   (`titulo` + `pdf`), the PDF folder in the link, the `<h1>` and the text.
3. In `index.html` **and** `libros.html`, copy the Lafinur block, from its `<!-- Fila limpia del libro` comment to
   the next one (keep that comment: the check uses it). Change title, blurb, `href`, `src` and `alt`. Same position
   in both; if you were not told where, put it before Antágono, the first of the two unfinished books.

### Rename a menu item
`_data/navigation.yaml`, and the `title:` of the page itself. The current page is marked by comparing `page.url` with `url:`
in `_includes/navigation.html`, so keep both equal. `linktree.html` has its own labels.

### Change the background of `/` and `/libros`
It is the `body::before` rule in `_includes/catalogo-estilos.html`, with two crops of `cuadro-25.jpg`: `fondo-escritorio`
(2880x2320) and `fondo-celular` (1860x2480, for screens of 3:4 or narrower). Each is an AVIF with a WebP fallback. The AVIF
is encoded with 4:4:4 colour on purpose: WebP and ordinary JPEG halve the colour detail and smear the purple lettering.
With `sharp` or `avifenc`, use 4:4:4 and quality around 60. `sips` cannot do either; as a lesser option it makes JPEG:
```bash
sips -g pixelWidth -g pixelHeight assets/img/cuadro-7.jpg     # 3024x3024: pick the largest crop of each shape
sips -c 2436 3024 --cropOffset 0 0 assets/img/cuadro-7.jpg --out /tmp/a.jpg    # -c height width
sips -z 2320 2880 -s formatOptions 35 /tmp/a.jpg --out assets/img/fondo-escritorio-2.jpg
sips -c 3024 2268 assets/img/cuadro-7.jpg --out /tmp/b.jpg
sips -z 2480 1860 -s formatOptions 35 /tmp/b.jpg --out assets/img/fondo-celular-2.jpg
```
Keep each under about 750 KB, use new file names, delete the old files, and set the fallback colour `#7fa3c6` to the
painting's main colour. Then look at the header, the menu and the phrases, which sit directly on the painting: a light
or busy one makes them unreadable. If you end up with one format only, remove the `image-set` lines. Keep the fixed `::before`: `background-attachment: fixed` fails on iPhone.
The backgrounds of `/panoramica/` and other pages are separate; see below.

### Colours
Defined once, in `@theme static` in `_tailwind.css`. Use them as classes (`bg-violeta`, `text-tinta`) or, inside a page's
`<style>`, as `var(--color-violeta)`. They name the colours the site already had, plus `tinta`, `noche` and `barra` for the menu.

| Name | Value | Used for | Text that reads well on it |
| --- | --- | --- | --- |
| `tinta` | `#241a2b` | menu and footer text | `papel`, `crema` |
| `noche` | `#3d1440` | current page in the menu | `papel`, `amarillo` |
| `violeta` | `#833085` | book cards; current page in the phone menu | white, `papel`, `amarillo` |
| `amarillo` | `#facc15` | links on `violeta` | `tinta`, `noche` |
| `crema` | `#f9f8e0` | phrases on a painting | `tinta`, `violeta` |
| `papel` | `#fbf6df` | page of Kelper, Belgrano, Lafinur | `tinta`, `violeta` |
| `arena` | `#eae3c9` | page of the stories and Acerca de mí | `tinta`, `violeta` |
| `barra` | `#efe8d0` | navbar after scrolling, open phone menu | `tinta`, `violeta` |

- Reuse one of these before adding a colour. Never put `amarillo` or `crema` on a light background, nor grey text on a painting.
- **The author chose the colours of the content; do not "improve" them**, even where contrast is low: the white and yellow
  phrases on `/`, the colour-changing words (`.texto-colores`), and each book page's own palette (teal in Fríticos and
  Mastoraba, light blue in Belgrano, the rainbow in Lafinur). Those stay as literal values in their page.

### Widths
Two only, set in `_tailwind.css`: `--ancho` (72rem: navbar, content, footer) and `--lectura` (48rem: cards with long text, class
`lectura`). `default.html` already gives the column and its side margin, so a page never adds `container`, `max-w-…` or side
padding to its outer block. For a background from edge to edge, put `a-sangre` on that block.

### Cards of Libros and Panorámica
Title, text and link share the classes `ficha-titulo`, `ficha-texto` and `ficha-enlace` (`_tailwind.css`); change them there so
both pages stay alike. Covers are all shown at 2:3. On desktop card and cover have the same height; the
longest blurb (Historias, 920 characters) sets the cover's 16rem, so a longer one would stick out. Panorámica cards have no
border; on hover they take the violet of Libros. Their yellow link keeps a violet label, because yellow on `papel` is unreadable.

### Navbar
Sticky, on every page except `/linktree`. Transparent at the top; `header.html` adds `.con-fondo` after 8 px of scroll and
`barra` fades in. Straight edges: the phone menu continues the bar, full width, rows of equal height. Do not give
`header` or `nav` a background in a page's `<style>`: it breaks the transparency. The small `translateY` values centre
the letters, which these fonts draw off-centre.

### Other backgrounds
`/panoramica/` has its painting in `.fondo-panoramica` in `panoramica.html`: the painted part of `cuadro-9.jpg` (rows 0 to
2480; below them the file is plain light blue), in two crops, each as AVIF with a WebP fallback. A `papel` veil in CSS
(`::after`) lightens it; the image files keep their full colour. The phrase needs its dark `text-shadow`: plain `crema` is unreadable there.

### Change the contact email
`about.md` (twice on one line) and `email:` in `_config.yml`, which feeds `/linktree` and is still a placeholder.

## Traps
- **GitHub Pages is stricter than `jekyll serve`.** File names are case-sensitive there. `/libros/` works locally and is a
  404 live: link to `/libros`. Book pages take the final slash (`/lafinur/`; Kelper and Belgrano are under `/libros/`).
- Any new file in the root is published unless it starts with `_` or `.`, or is in `exclude:` in `_config.yml`. That list
  replaces Jekyll's defaults, so keep `Gemfile`, `Gemfile.lock`, `node_modules` and `vendor` in it.
- Git keeps every version of an image or PDF for ever. Shrink images over 1600 px first (macOS):
  `sips -Z 1600 -s formatOptions 75 in.jpg --out assets/img/nombre.jpg`. No spaces or capitals in new names.

## Reading pages
Story text (`.cuerpo-del-cuento`) is justified and hyphenated, 18 px on phones, where the white card fills the width. The rules
are repeated in `_layouts/post.html`, `historias.html` and `anotaciones.html`. Chapter PDFs open in the same tab.

Keep a page's `<style>` before its content, and fonts on the site itself (not Google Fonts): either one moved makes the text
jump while loading.

## Text
- Everything a visitor reads is in rioplatense Spanish (voseo: "podés", "tenés").
- Stories, blurbs, the about page and the one-line phrases belong to the author. Irony, invented authors, odd words and
  inconsistent facts are deliberate. Never correct, complete, translate or restyle them: paste what you are given, report
  a suspected typo instead of fixing it, and ask for a missing blurb instead of writing one.

## Before you push
Run the check, then look at each page you touched in a browser at phone and desktop width, and at both `/` and `/libros`.
Merge pull requests into `main` with a squash merge.

## Assets
Use only free material: the author's own work, or fonts, images and code under a free licence. Nothing paid, and nothing
of unknown origin.
