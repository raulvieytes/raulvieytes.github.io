---
name: ver-y-publicar
description: Shows the site with the pending changes and publishes them. Use when the person says things like "mostrame cómo queda", "quiero verlo", "publicalo", "subilo", "dale, mandalo", "¿ya está en la página?", "deshacé lo último", "show me", "publish it", "is it live?".
---

# Show and publish

## Show
```bash
bundle exec ruby script/check.rb                 # must say 0 error(s)
bundle exec jekyll serve --port 4000             # in the background; if the port is taken, use another
```
Open each changed page at phone and desktop width and look at it yourself first, with whatever browser tool you have. Then give the person the exact link (`http://localhost:4000/…`, which opens only on this computer) or a screenshot, and say in a line or two what changed. Stop the server when they are done; only the one you started.

If Ruby is not installed, see "Commands" in AGENTS.md. If it cannot be, say that there is no preview, and show the text before and after instead.

## Publish
1. **Ask**: "¿Lo publico?", in their language, after they have seen it. "Quedó lindo" is not a yes. That yes covers only what they saw. Push nothing before it: the repository is public.
2. **Commit and push** only the files of this change, named one by one (`git status --short` first; not `Gemfile.lock` unless it is the change):
   ```bash
   git add <files> && git commit -m "Agrega el cuento «Título»"
   git push -u origin HEAD
   gh pr create --base main --title "Agrega el cuento «Título»" --body "What changed, in one or two lines"
   ```
3. **Wait for the check**, then merge. If it is red, do not merge: read it, fix it, show it again. "no checks reported" right after creating it: wait a few seconds and repeat.
   ```bash
   gh pr checks <number> --watch
   gh pr merge <number> --squash
   ```
4. **Confirm that it is live.** Merging is not enough: the deploy takes a few minutes. If the second command prints nothing, wait a few seconds and repeat.
   ```bash
   sha=$(gh pr view <number> --json mergeCommit --jq .mergeCommit.oid)
   id=$(gh run list --workflow jekyll.yml --commit "$sha" --json databaseId --jq '.[0].databaseId'); echo "$id"
   gh run watch "$id" --exit-status
   curl -s "https://raulvieytes.github.io/<page>?v=$sha" | grep -c "some new words"    # 1 or more
   ```
   Only then say that it is published, with the link. If the deploy fails, the old site stays up: say so and look at `gh run view "$id" --log-failed`.

If `gh` is missing or asks to log in, the person has to run `gh auth login`: explain it in one line and wait.

## Undo something published
On a new branch from an up-to-date `main`, `git revert <sha>`, then the same steps, yes included. Undoing a new page makes its address stop working.

## Never
- Push to `main`, force a push, or merge with a red check.
- Publish something the person has not seen, or without their yes in this conversation.
