#!/bin/sh
# studio kit: render an app's real SwiftUI views offscreen.
# Usage: kit/swiftui-render/build.sh <project-dir> [extra args passed to the renderer]
# Scale: STUDIO_SCALE=4 kit/swiftui-render/build.sh <project-dir> (or pass --scale 4); default 3 pixels per point.
# Expects in <project-dir>/swiftui/:
#   config.sh   sets SOURCES (the app's Swift sources dir) and optionally FRAMEWORKS ("-framework X ...")
#   patch.sh    edits the COPY of the sources in $1 (remove @main, stub side effects, open up state)
#   main.swift  top-level script calling Studio.run { ... Studio.render(...) }
# Writes PNGs to <project-dir>/swiftui/shots. The app's own sources are never modified.
set -e
KIT="$(cd "$(dirname "$0")" && pwd)"
PROJ="$(cd "$1" && pwd)"; shift
DIR="$PROJ/swiftui"
. "$DIR/config.sh"
BUILD="$DIR/build"
rm -rf "$BUILD" && mkdir -p "$BUILD/src" "$DIR/shots"
cp "$SOURCES"/*.swift "$BUILD/src/"
sh "$DIR/patch.sh" "$BUILD/src"
cp "$KIT/StudioRender.swift" "$DIR/main.swift" "$BUILD/src/"
swiftc -swift-version 5 -O -suppress-warnings -o "$BUILD/render" "$BUILD/src"/*.swift $FRAMEWORKS
"$BUILD/render" "$DIR/shots" "$@"
