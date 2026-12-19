#!/usr/bin/env bash
# The Pages build fills in the URL, executable name and release checksums.
# Wrap the installer so a partial download cannot start installing.
(
  set -euo pipefail
  die() { printf '%s\n' "$*" >&2; exit 1; }
  command_name='__COMMAND__'
  base='__BASE__'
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
  mkdir -p "$dest"
  [[ ! -d "$dest/$exe" ]] || die "Destination is a directory: $dest/$exe"
  tmp=$(mktemp -d "$dest/.$command_name.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 "$base/$archive" -o "$tmp/$archive"
  if command -v sha256sum >/dev/null; then
    actual=$(sha256sum < "$tmp/$archive")
  elif command -v shasum >/dev/null; then
    actual=$(shasum -a 256 < "$tmp/$archive")
  else
    die "Install sha256sum or shasum to verify the download."
  fi
  [[ ${actual%% *} == "$digest" ]] || die "Checksum mismatch for $archive"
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
  mv -f "$tmp/$exe" "$dest/$exe"
  printf 'Installed %s\n' "$dest/$exe"
  case ":$PATH:" in
    *":$dest:"*) ;;
    *) printf 'Add to your shell profile: export PATH=%q:$PATH\n' "$dest" ;;
  esac
)
