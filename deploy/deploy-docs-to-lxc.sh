#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DOCS_DIR="$ROOT_DIR/docs-site"

PVE_HOST=${PVE_HOST:-hal9000@192.168.1.201}
DOCS_CTID=${DOCS_CTID:-120}
DOCS_ROOT=${DOCS_ROOT:-/var/www/tellstory-docs}
TMP_ARCHIVE=${TMP_ARCHIVE:-/tmp/tellstory-docs-static.tar.gz}
MKDOCS_BIN=${MKDOCS_BIN:-"$ROOT_DIR/.venv/bin/mkdocs"}

SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10 "$PVE_HOST")

say() {
  printf '\n==> %s\n' "$*"
}

if [ ! -x "$MKDOCS_BIN" ]; then
  echo "MkDocs not found at $MKDOCS_BIN. Create the venv and install docs-site/requirements.txt first." >&2
  exit 1
fi

say "Building docs with MkDocs"
(cd "$DOCS_DIR" && "$MKDOCS_BIN" build --strict)

if [ ! -f "$DOCS_DIR/site/index.html" ]; then
  echo "MkDocs build did not produce docs-site/site/index.html" >&2
  exit 1
fi

say "Checking Proxmox access and LXC $DOCS_CTID"
"${SSH[@]}" "sudo /usr/sbin/pct status $DOCS_CTID | grep -q running"

say "Creating docs archive"
tar -C "$DOCS_DIR/site" \
  --exclude='*/.DS_Store' \
  --exclude='*/Thumbs.db' \
  -czf "$TMP_ARCHIVE" \
  .

cleanup() {
  rm -f "$TMP_ARCHIVE"
}
trap cleanup EXIT

say "Uploading archive to Proxmox host"
scp "$TMP_ARCHIVE" "$PVE_HOST:$TMP_ARCHIVE"

say "Deploying docs archive into LXC $DOCS_CTID"
"${SSH[@]}" "sudo /usr/sbin/pct exec $DOCS_CTID -- bash -lc '
  set -euo pipefail
  install -d -o www-data -g www-data \"$DOCS_ROOT\"
  find \"$DOCS_ROOT\" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
'"
"${SSH[@]}" "sudo /usr/sbin/pct push $DOCS_CTID $TMP_ARCHIVE /tmp/tellstory-docs-static.tar.gz --perms 0644"
"${SSH[@]}" "sudo /usr/sbin/pct exec $DOCS_CTID -- bash -lc '
  set -euo pipefail
  tar -xzf /tmp/tellstory-docs-static.tar.gz -C \"$DOCS_ROOT\"
  chown -R www-data:www-data \"$DOCS_ROOT\"
  rm -f /tmp/tellstory-docs-static.tar.gz
  nginx -t
  systemctl reload nginx
'"
"${SSH[@]}" "rm -f $TMP_ARCHIVE"

say "Verifying TellStory docs vhost from inside LXC $DOCS_CTID"
"${SSH[@]}" "sudo /usr/sbin/pct exec $DOCS_CTID -- curl -fsSI -H 'Host: docs.tellstory-ui.lan' http://127.0.0.1/ | head -n 1"

say "Done"
cat <<EOF
TellStory docs static files are deployed to LXC $DOCS_CTID:$DOCS_ROOT.

Next checks:
  curl -H 'Host: docs.tellstory-ui.lan' -I http://10.0.10.105/
  curl -kI https://docs.tellstory-ui.lan/
EOF
