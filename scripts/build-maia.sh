#!/bin/sh
# Rebuilds public/maia/*.onnx from the official Maia weights (CSSLab/maia-chess, GPL-3.0).
# Needs Leela Chess Zero's converter: brew install lc0
set -e
tmp=$(mktemp -d)
mkdir -p public/maia
for r in 1100 1300 1500 1700 1900; do
  curl -sfL -o "$tmp/maia-$r.pb.gz" "https://github.com/CSSLab/maia-chess/raw/master/maia_weights/maia-$r.pb.gz"
  lc0 leela2onnx --input="$tmp/maia-$r.pb.gz" --output="public/maia/maia-$r.onnx" --onnx-opset=17 > /dev/null
  echo "wrote public/maia/maia-$r.onnx"
done
rm -rf "$tmp"
