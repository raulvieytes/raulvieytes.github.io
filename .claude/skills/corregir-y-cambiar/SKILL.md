---
name: corregir-y-cambiar
description: Small changes to what the site already has. Use when the person asks to correct a phrase or a typo, or to change a title, blurb, book comment, cover, picture, "Acerca de mí", email or menu link, with things like "corregí esta frase", "cambiá la tapa de…", "poné esta foto", "cambié de mail", "fix this sentence", "change the cover", "update my email".
---

# Correct and change

Work from the root of the repository, on a branch of its own ("Before you push" in AGENTS.md).
Change only what was asked, with the exact words given. If you see another mistake, report it; do not touch it.

## Find it
"Where things are" in AGENTS.md says which file holds each thing. For a phrase, search a few words in a row without quotes, accents or italics in them:
```bash
grep -rniE "words in a row" _posts _libros _capitulos _data ./*.html ./*.md _includes _layouts
```
The same text can be in several places (some stories are also chapters of "Historias exquisitas"; a blurb and the comment of its book differ): list them and ask whether to change all. If the person did not say the new words, ask.

## Change it
- **Phrase in a chapter**: edit `_capitulos/<book>/….html`, only those words, leaving the tags. The PDF offered on that page keeps the old words: say so, and offer to replace it if they send a new one (`libros-y-capitulos` skill).
- **Title**: a story, `title:`; a chapter, its line in `indice:` of the book's page; a book, `titulo` in `_data/books.yaml` and `title:` of its page. Never the file name or the `permalink`.
- **Blurb or comment**: "Change a blurb or replace a cover" in AGENTS.md. The blurb is on `/` (`_data/books.yaml`), the comment in the book's page.
- **Cover or picture**:
  ```bash
  node script/foto.mjs "/path/to/photo.jpg" nombre-nuevo --origen 'Pintura de Raúl Vieytes'    # who made it, and its licence if it is not theirs: ask. Prints the address to use
  # put that address in `tapa` (_data/books.yaml) or `image` (the story)
  node script/revisar.mjs
  ```
  After changing a cover, look at `/` and at a chapter on a phone: `recorte` and `foco` in `_data/books.yaml` say which part shows. Belgrano and Lafinur also use a copy of their cover as background (`fondo_imagen`). The photo of Acerca de mí is in `_layouts/about.html`.
  For a story, offer to change `banda`, the title's colour, to one from the new picture. If the old file was `tapa-provisoria-*`, delete it; leave any other.
- **Email, menu link**: "Change the contact email or the Instagram account" and "Rename a menu item" in AGENTS.md. Test that a new link opens.
- **Quotes in YAML**: inside `'…'` write `'` as `''`.
- **Remove something**: its address stops working for whoever has it. Say so, and wait for a clear yes.

## Check
`bundle exec ruby script/check.rb` must say `0 error(s)`. `git diff` must show only what was asked. Tell the person the before and the after.

Go on with the `ver-y-publicar` skill: show it, and publish only after a clear yes.

## Never
- Overwrite an image, above all `cuadro-*.jpg`: they are the author's paintings, used in several places.
- Change an address that is already published.
