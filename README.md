# Raúl Vieytes

Personal site of the writer Raúl Vieytes: https://raulvieytes.github.io/

Built with [Jekyll](https://jekyllrb.com/docs/) and [Tailwind CSS](https://rubygems.org/gems/jekyll-tailwindcss).
Every push to `main` publishes the site.

## Local development
```bash
bundle install
bundle exec jekyll serve --livereload   # http://localhost:4000
bundle exec ruby script/check.rb        # finds broken links, images and stories
```
Restart the server after changing `_config.yml`.

## Making changes
[AGENTS.md](AGENTS.md) says which file to edit for each change (books, stories, menu, backgrounds) and what to watch for.
It is written for coding agents and works just as well for people.
