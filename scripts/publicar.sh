#!/usr/bin/env bash
# Salva os dados no repositório (sem perder ações feitas no painel durante a mineração) e publica o site.
set -e
MSG="${1:-atualizar dados}"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A data/
if ! git diff --cached --quiet; then
  git commit -qm "$MSG"
  for i in 1 2 3 4 5; do
    if git pull -q --rebase -X theirs origin main && git push -q origin HEAD:main; then break; fi
    sleep $((i * 5))
  done
fi
node minerar.mjs site
cd site
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "$MSG"
git push -q -f "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" gh-pages
