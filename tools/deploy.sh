#!/bin/bash
# サイトに必要なファイルだけを .deploy/ に集めて、Cloudflare Pages に送る。
# 使い方： bash tools/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT="seikaku-lab"

npm test >/dev/null || { echo "テストが通らないので送りません"; exit 1; }

rm -rf .deploy
mkdir .deploy
cp index.html favicon.svg .deploy/
cp -R css js img og .deploy/
find .deploy -name ".DS_Store" -delete

wrangler pages deploy .deploy --project-name "$PROJECT" --branch main --commit-dirty=true
