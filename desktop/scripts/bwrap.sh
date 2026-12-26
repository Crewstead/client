#!/bin/sh
# Builds bubblewrap (https://github.com/containers/bubblewrap, LGPL-2.1-or-later) as one static
# program, in an Alpine container, for the Linux app: the computer service runs commands in it when
# the computer has no bwrap of its own. The source is the release tarball, checked by its hash; its
# licence and a link to that source ship beside the program (build-bwrap/).
set -eu
VERSION=0.13.1
SHA256=0e85c8702248b8dd64144f594147553650cdd0e4c951690345faace79c217c4d
out="$(cd "$(dirname "$0")/.." && pwd)/build-bwrap"
rm -rf "$out" && mkdir -p "$out"
docker run --rm -v "$out:/out" -e VERSION="$VERSION" -e SHA256="$SHA256" alpine:3.22 sh -euc '
  apk add --no-cache -q build-base meson libcap-dev libcap-static curl xz
  cd /tmp
  curl -fsSL -o bwrap.tar.xz \
    "https://github.com/containers/bubblewrap/releases/download/v$VERSION/bubblewrap-$VERSION.tar.xz"
  echo "$SHA256  bwrap.tar.xz" | sha256sum -c -
  tar -xf bwrap.tar.xz && cd "bubblewrap-$VERSION"
  meson setup build -Dprefer_static=true -Dc_link_args=-static -Dman=disabled -Dtests=false \
    -Dselinux=disabled -Dbash_completion=disabled -Dzsh_completion=disabled
  meson compile -C build
  strip build/bwrap
  cp build/bwrap COPYING /out/
  echo "bubblewrap $VERSION: https://github.com/containers/bubblewrap/releases/tag/v$VERSION" > /out/SOURCE
  chown -R "$(stat -c %u:%g /out)" /out
'
"$out/bwrap" --version
