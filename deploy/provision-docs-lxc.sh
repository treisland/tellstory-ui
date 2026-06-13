#!/usr/bin/env bash
set -euo pipefail

DOCS_ROOT=${DOCS_ROOT:-/var/www/tellstory-docs}
NGINX_SITE=${NGINX_SITE:-/etc/nginx/sites-available/tellstory-docs}
NGINX_ENABLED=${NGINX_ENABLED:-/etc/nginx/sites-enabled/tellstory-docs}
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
CONFIG_SOURCE=${CONFIG_SOURCE:-"$SCRIPT_DIR/lxc-docs-nginx.conf"}

if [ "$(id -u)" -ne 0 ]; then
  echo "provision-docs-lxc.sh must run as root inside the LXC" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y --no-install-recommends nginx ca-certificates curl

mkdir -p "$DOCS_ROOT"
chown -R www-data:www-data "$DOCS_ROOT"

if [ -f "$CONFIG_SOURCE" ]; then
  cp "$CONFIG_SOURCE" "$NGINX_SITE"
else
  cat > "$NGINX_SITE" <<'NGINX'
server {
    listen 80;
    server_name _;

    root /var/www/tellstory-docs;
    index index.html;

    error_page 404 /404.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
NGINX
fi

rm -f /etc/nginx/sites-enabled/default
ln -sfn "$NGINX_SITE" "$NGINX_ENABLED"

nginx -t
systemctl enable nginx
systemctl restart nginx

curl -fsS -H 'Host: docs.tellstory-ui.lan' http://127.0.0.1/ >/dev/null || {
  echo "nginx is running, but TellStory docs content is not deployed yet; run deploy/deploy-docs-to-lxc.sh next" >&2
}

echo "TellStory docs LXC provisioning complete. Web root: $DOCS_ROOT"
