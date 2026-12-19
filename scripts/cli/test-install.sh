#!/usr/bin/env bash
# Supply the exact Pages artifact in place of the network before deployment.
set -euo pipefail
export site=apps/site/dist
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
export KEYLINE_INSTALL_DIR="$sandbox/with spaces"
curl() {
  local url target
  while [[ $# -gt 0 ]]; do
    case "$1" in
      https://*) url=$1 ;;
      -o) shift; target=$1 ;;
    esac
    shift
  done
  cp "$site/cli/${url##*/}" "$target"
  if [[ ${corrupt:-} == yes ]]; then printf 'corrupt' >> "$target"; fi
}
# Use a fresh Bash just like curl | bash. Sourcing under errexit masks
# the expected checksum failure on the system Bash shipped by macOS.
run_installer() {
  { declare -f curl; cat "$site/install.sh"; } | "$BASH"
}
run_installer
exe=$(node -p "require('./project.json').command + (process.platform === 'win32' ? '.exe' : '')")
installed="$KEYLINE_INSTALL_DIR/$exe"
cp "$installed" "$sandbox/original"
export corrupt=yes
if run_installer 2>"$sandbox/error"; then
  echo 'Accepted a corrupt download' >&2
  exit 1
fi
grep -q 'Checksum mismatch' "$sandbox/error" || { cat "$sandbox/error" >&2; exit 1; }
cmp "$installed" "$sandbox/original"
node scripts/cli/test.mjs "$installed" --pages
