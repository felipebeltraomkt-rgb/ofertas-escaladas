#!/usr/bin/env bash
# Traz o site publicado (com as miniaturas já salvas) para a pasta site/
rm -rf site
git clone -q --depth 1 -b gh-pages "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" site || mkdir -p site
rm -rf site/.git
