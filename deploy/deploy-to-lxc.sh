#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

PVE_HOST=${PVE_HOST:-hal9000@192.168.1.201}
CTID=${CTID:-120}
APP_ROOT=${APP_ROOT:-/var/www/tellstory-ui}
TMP_ARCHIVE=${TMP_ARCHIVE:-/tmp/tellstory-ui-static.tar.gz}
STATIC_ITEMS=(index.html favicon.png favicon.svg ink-full.js systems.js css src config plugins examples prompts server deploy/tellstory-auth-gateway.service)

SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10 "$PVE_HOST")

say() {
  printf '\n==> %s\n' "$*"
}

require_file() {
  if [ ! -e "$ROOT_DIR/$1" ]; then
    echo "Missing required static item: $1" >&2
    exit 1
  fi
}

say "Checking Proxmox access and LXC $CTID"
"${SSH[@]}" "sudo /usr/sbin/pct status $CTID | grep -q running"

say "Validating static deploy allowlist"
for item in "${STATIC_ITEMS[@]}"; do
  require_file "$item"
done

say "Creating static archive"
tar -C "$ROOT_DIR" \
  --exclude='*/.DS_Store' \
  --exclude='*/Thumbs.db' \
  -czf "$TMP_ARCHIVE" \
  "${STATIC_ITEMS[@]}"

cleanup() {
  rm -f "$TMP_ARCHIVE"
}
trap cleanup EXIT

say "Uploading archive to Proxmox host"
scp "$TMP_ARCHIVE" "$PVE_HOST:$TMP_ARCHIVE"

say "Deploying archive into LXC $CTID"
"${SSH[@]}" "sudo /usr/sbin/pct exec $CTID -- bash -lc '
  set -euo pipefail
  install -d -o www-data -g www-data \"$APP_ROOT\"
  find \"$APP_ROOT\" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
'"
"${SSH[@]}" "sudo /usr/sbin/pct push $CTID $TMP_ARCHIVE /tmp/tellstory-ui-static.tar.gz --perms 0644"
"${SSH[@]}" "sudo /usr/sbin/pct exec $CTID -- bash -lc '
  set -euo pipefail
  tar -xzf /tmp/tellstory-ui-static.tar.gz -C \"$APP_ROOT\"
  chown -R www-data:www-data \"$APP_ROOT\"
  rm -f /tmp/tellstory-ui-static.tar.gz
  if [ -f "$APP_ROOT/server/tellstory_auth_gateway.py" ] && [ -d /opt/tellstory-auth-gateway ]; then
    install -m 0755 "$APP_ROOT/server/tellstory_auth_gateway.py" /opt/tellstory-auth-gateway/tellstory_auth_gateway.py
    python3 -m py_compile /opt/tellstory-auth-gateway/tellstory_auth_gateway.py
    if systemctl is-active --quiet tellstory-auth-gateway.service; then
      systemctl restart tellstory-auth-gateway.service
    fi
  fi
  nginx -t
  systemctl reload nginx
'"
"${SSH[@]}" "rm -f $TMP_ARCHIVE"

say "Verifying TellStory UI from inside LXC $CTID"
"${SSH[@]}" "sudo /usr/sbin/pct exec $CTID -- curl -fsSI http://127.0.0.1/ | head -n 1"

say "Done"
cat <<EOF
TellStory UI static files are deployed to LXC $CTID:$APP_ROOT.

Next checks:
  curl -I http://10.0.10.105/
  curl -kI https://tellstory-ui.lan/
  curl -kI https://tellstory-ui.home.lan/
EOF
