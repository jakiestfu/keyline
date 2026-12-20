#!/usr/bin/env bash
# Supply the exact Pages artifact in place of the network before deployment.
set -euo pipefail
export site=apps/site/dist
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
export HOME="$sandbox/home" SHELL=/bin/bash
unset ZDOTDIR KEYLINE_NO_MODIFY_PATH
mkdir -p "$HOME"
export KEYLINE_INSTALL_DIR="$sandbox/with spaces"
printf 'export PATH="$HOME/user-bin:$PATH" # keep me\n' > "$sandbox/profile"
cp "$sandbox/profile" "$HOME/.bashrc"
cp "$sandbox/profile" "$HOME/.profile"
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

unset corrupt
run_installer
[[ $(grep -c ' PATH$' "$HOME/.bashrc") == 1 ]]
"$BASH" --noprofile --norc -ec '
  source "$HOME/.profile"
  source "$HOME/.bashrc"
  source "$HOME/.bashrc"
  [[ $(command -v "$1") -ef "$KEYLINE_INSTALL_DIR/$1" ]]
  [[ ${PATH#*"$KEYLINE_INSTALL_DIR"} != *"$KEYLINE_INSTALL_DIR"* ]]
' _ "$exe"

# Refuse to delete a different binary or silently change the user's profile.
printf 'replaced' > "$installed"
if "$BASH" "$site/uninstall.sh" 2>"$sandbox/error"; then exit 1; fi
grep -q 'Unrecognized or modified' "$sandbox/error"
[[ $(cat "$installed") == replaced ]]
cp "$sandbox/original" "$installed"
"$BASH" "$site/uninstall.sh"
"$BASH" "$site/uninstall.sh"
[[ ! -e $installed ]]
cmp "$sandbox/profile" "$HOME/.bashrc"
cmp "$sandbox/profile" "$HOME/.profile"

# Existing PATH and explicit opt-out must both leave startup files alone.
PATH="$KEYLINE_INSTALL_DIR:$PATH" run_installer
cmp "$sandbox/profile" "$HOME/.bashrc"
KEYLINE_NO_MODIFY_PATH=1 run_installer
cmp "$sandbox/profile" "$HOME/.bashrc"
"$BASH" "$site/uninstall.sh"

export SHELL=/bin/zsh ZDOTDIR="$HOME/config"
mkdir -p "$ZDOTDIR"
unset KEYLINE_INSTALL_DIR
cp "$sandbox/profile" "$ZDOTDIR/.zshrc"
run_installer
grep -q ' PATH$' "$ZDOTDIR/.zshrc"
if command -v zsh >/dev/null; then
  zsh -f -c 'source "$ZDOTDIR/.zshrc"; [[ $(command -v "$1") == "$HOME/.local/bin/$1" ]]' _ "$exe"
fi
"$BASH" "$site/uninstall.sh"
cmp "$sandbox/profile" "$ZDOTDIR/.zshrc"
[[ ! -e "$HOME/.local/bin/$exe" ]]
echo 'Installer and uninstall PATH checks passed.'
