#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/docs
cp -R ./*.html assets css js dist/
find docs -maxdepth 1 -name '*.md' -exec cp {} dist/docs/ \;
cat > dist/arena-toque.html <<'HTML'
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>GOGHOS · Arena 4×4</title>
  <script>location.replace('arena-batalha.html' + location.search + location.hash);</script>
</head>
<body><a href="arena-batalha.html">Abrir a arena GOGHOS</a></body>
</html>
HTML
