#!/usr/bin/env bash
set -euo pipefail

APP_ROOT=${APP_ROOT:-/var/www/tellstory-ui}
NGINX_SITE=${NGINX_SITE:-/etc/nginx/sites-available/tellstory-ui}
NGINX_ENABLED=${NGINX_ENABLED:-/etc/nginx/sites-enabled/tellstory-ui}
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
CONFIG_SOURCE=${CONFIG_SOURCE:-"$SCRIPT_DIR/lxc-nginx.conf"}

if [ "$(id -u)" -ne 0 ]; then
  echo "provision-lxc.sh must run as root inside the LXC" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y --no-install-recommends nginx ca-certificates curl

mkdir -p "$APP_ROOT"
chown -R www-data:www-data "$APP_ROOT"

if [ -f "$CONFIG_SOURCE" ]; then
  cp "$CONFIG_SOURCE" "$NGINX_SITE"
else
  cat > "$NGINX_SITE" <<'NGINX'
server {
    listen 80;
    server_name _;

    root /var/www/tellstory-ui;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINX
fi

rm -f /etc/nginx/sites-enabled/default
ln -sfn "$NGINX_SITE" "$NGINX_ENABLED"

nginx -t
systemctl enable nginx
systemctl restart nginx

curl -fsS http://127.0.0.1/ >/dev/null || {
  echo "nginx is running, but TellStory content is not deployed yet; run deploy/deploy-to-lxc.sh next" >&2
}

echo "TellStory UI LXC provisioning complete. Web root: $APP_ROOT"
