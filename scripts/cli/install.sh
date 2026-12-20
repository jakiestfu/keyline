#!/usr/bin/env bash
# The Pages build fills in the URL, executable name and release checksums.
# Wrap the installer so a partial download cannot start installing.
(
  set -euo pipefail
  die() { printf '%s\n' "$*" >&2; exit 1; }
  command_name='__COMMAND__'
  base='__BASE__'
  operation='__OPERATION__'
  dest=${KEYLINE_INSTALL_DIR:-"$HOME/.local/bin"}
  case "$(uname -s)" in
    Darwin) os=darwin ;;
    Linux) os=linux ;;
    MINGW*|MSYS*|CYGWIN*) os=win32 ;;
    *) die "Unsupported OS: $(uname -s)" ;;
  esac
  machine=$(uname -m)
  if [[ $os == darwin && $(sysctl -n hw.optional.arm64 2>/dev/null || true) == 1 ]]; then
    machine=arm64
  elif [[ $os == win32 ]]; then
    machine=${PROCESSOR_ARCHITEW6432:-${PROCESSOR_ARCHITECTURE:-$machine}}
  fi
  case "$machine" in
    x86_64|amd64|AMD64) arch=x64 ;;
    aarch64|arm64|ARM64) arch=arm64 ;;
    *) die "Unsupported architecture: $machine" ;;
  esac
  case "$os-$arch" in
    # __ARCHIVES__
    *) die "Missing download for $os-$arch" ;;
  esac

  exe=$command_name
  if [[ $os == win32 ]]; then exe+=.exe; fi
  if [[ $os == win32 ]]; then dest=$(cygpath -u "$dest"); fi
  case "$dest" in
    *:*|*$'\n'*|*$'\r'*) die 'Install directory cannot contain a colon or newline.' ;;
    /*) ;;
    *) dest="$PWD/$dest" ;;
  esac
  dest=${dest%/}
  [[ -n $dest ]] || die 'Use a dedicated install directory.'
  receipt="$dest/.$command_name.sha256"
  checksum() {
    local sum
    if command -v sha256sum >/dev/null; then
      sum=$(sha256sum < "$1") || return 1
    else
      sum=$(shasum -a 256 < "$1") || return 1
    fi
    printf '%s\n' "${sum%% *}"
  }

  # One exact, shell-escaped line. Keep existing PATH entries (including user
  # exports for this directory) intact, even when a login shell reads two files.
  printf -v quoted '%q' "$dest"
  entry="case \":\$PATH:\" in *:$quoted:*) ;; *) export PATH=$quoted:\"\$PATH\" ;; esac # $command_name PATH"
  zshrc="${ZDOTDIR:-$HOME}/.zshrc"
  if [[ $operation == uninstall ]]; then
    if [[ -e $dest/$exe || -L $dest/$exe ]]; then
      [[ -f $dest/$exe && ! -L $dest/$exe && -s $receipt && -f $receipt && ! -L $receipt ]] ||
        die "Cannot verify this installation. Left $dest/$exe and shell settings untouched."
      actual=$(checksum "$dest/$exe") || die "Could not verify $dest/$exe"
      [[ $actual == "$(<"$receipt")" ]] ||
        die "Unrecognized or modified executable. Left $dest/$exe and shell settings untouched."
      rm -- "$dest/$exe"
    fi
    for profile in "$zshrc" "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.bash_login" "$HOME/.profile"; do
      [[ -f $profile ]] && grep -Fqx -- "$entry" "$profile" || continue
      # Write through the original file to preserve permissions and symlinks.
      tmp=$(mktemp)
      trap 'rm -f -- "$tmp"' EXIT
      managed="$entry" awk '$0 != ENVIRON["managed"]' "$profile" > "$tmp"
      cat "$tmp" > "$profile"
      rm -f -- "$tmp"
      trap - EXIT
      printf 'Removed PATH entry from %s\n' "$profile"
    done
    rm -f -- "$receipt"
    printf 'Uninstalled %s. Open a new terminal.\n' "$command_name"
    exit 0
  fi
  [[ $operation == install ]] || die "Use the generated installer from Pages."
  add_path() {
    local profile=$1
    if [[ -f $profile ]] && grep -Fqx -- "$entry" "$profile"; then return; fi
    if [[ -s $profile && -n $(tail -c 1 "$profile") ]]; then printf '\n' >> "$profile"; fi
    printf '%s\n' "$entry" >> "$profile"
    printf 'Added PATH entry to %s\n' "$profile"
  }
  mkdir -p "$dest"
  [[ ! -d "$receipt" ]] || die "Destination is a directory: $receipt"
  [[ ! -d "$dest/$exe" ]] || die "Destination is a directory: $dest/$exe"
  tmp=$(mktemp -d "$dest/.$command_name.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 "$base/$archive" -o "$tmp/$archive"
  [[ $(checksum "$tmp/$archive") == "$digest" ]] || die "Checksum mismatch for $archive"
  if [[ $os == win32 ]]; then
    # Git Bash's GNU tar cannot extract ZIPs. Use Windows' libarchive tar.
    if command -v unzip >/dev/null; then
      unzip -q "$tmp/$archive" "$exe" -d "$tmp"
    else
      windows_root=$(cygpath -u "${SYSTEMROOT:-${SystemRoot:-C:/Windows}}")
      (cd "$tmp" && "$windows_root/System32/tar.exe" -xf "$archive" "$exe")
    fi
  else
    tar -xf "$tmp/$archive" -C "$tmp" "$exe"
  fi
  chmod 755 "$tmp/$exe"
  "$tmp/$exe" --version
  checksum "$tmp/$exe" > "$tmp/receipt"
  mv -f "$tmp/$exe" "$dest/$exe"
  mv -f "$tmp/receipt" "$receipt"
  printf 'Installed %s\n' "$dest/$exe"
  if [[ :$PATH: == *":$dest:"* || ${KEYLINE_NO_MODIFY_PATH:-} == 1 ]]; then exit 0; fi
  case "${SHELL:-bash}" in
    */zsh|zsh) add_path "$zshrc" ;;
    */bash|bash|*/bash.exe)
      add_path "$HOME/.bashrc"
      # Login Bash reads only the first matching profile.
      login="$HOME/.bash_profile"
      for file in .bash_profile .bash_login .profile; do
        if [[ -f $HOME/$file ]]; then login="$HOME/$file"; break; fi
      done
      if [[ $os != linux || -f $login ]]; then add_path "$login"; fi
      ;;
    *) printf 'Add %s to PATH in your shell settings.\n' "$dest"; exit 0 ;;
  esac
  printf 'Open a new terminal, or run now: export PATH=%s:$PATH\n' "$quoted"
)
