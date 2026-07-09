# TellStory UI Proxmox LXC Deployment

This runbook migrates TellStory UI from the Odyssey Docker container at `192.168.1.10:3002` to a dedicated Proxmox LXC while keeping nginx LXC 107 as the only TLS reverse proxy.

## Target

```text
Proxmox node: 192.168.1.201 (Asgard)
VMID: 120
Hostname: tellstory-ui
IP: 10.0.10.105/24
Gateway: 10.0.10.1
Bridge: vmbr10
Type: unprivileged Debian 12 LXC
Runtime: native nginx
Web root: /var/www/tellstory-ui
LAN URL: https://tellstory-ui.lan
SSO URL: https://tellstory-ui.home.lan
```

Both DNS records must point to nginx LXC 107 at `10.0.10.20`, not directly to the app LXC.

## Preflight

Run from Odyssey or another machine with SSH access to Asgard:

```bash
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct list"
ssh hal9000@192.168.1.201 "ping -c 2 10.0.10.105 || true"
ssh hal9000@192.168.1.201 "ip neigh show | grep 10.0.10.105 || true"
docker ps --filter name=tellstory-ui
```

Proceed only if VMID `120` is unused and `10.0.10.105` has no active owner.

## Create LXC 120

On Asgard:

```bash
export CTID=120
export HOSTNAME=tellstory-ui
export IP=10.0.10.105/24
export GW=10.0.10.1
export STORAGE=local-lvm
export TEMPLATE_STORE=local

TMPL=$(pveam list "$TEMPLATE_STORE" | awk '/debian-12-standard/{print $1}' | head -1)
if [ -z "$TMPL" ]; then
  AVAIL=$(pveam available --section system | awk '/debian-12-standard/{print $2}' | tail -1)
  pveam download "$TEMPLATE_STORE" "$AVAIL"
  TMPL=$(pveam list "$TEMPLATE_STORE" | awk '/debian-12-standard/{print $1}' | head -1)
fi

sudo /usr/sbin/pct create "$CTID" "$TMPL" \
  --hostname "$HOSTNAME" \
  --cores 1 \
  --memory 512 \
  --swap 256 \
  --rootfs "$STORAGE:4" \
  --net0 "name=eth0,bridge=vmbr10,ip=$IP,gw=$GW" \
  --unprivileged 1 \
  --onboot 1

sudo /usr/sbin/pct start "$CTID"
```

## Provision The LXC

From the TellStory UI repo:

```bash
scp deploy/provision-lxc.sh hal9000@192.168.1.201:/tmp/tellstory-provision-lxc.sh
scp deploy/lxc-nginx.conf hal9000@192.168.1.201:/tmp/tellstory-lxc-nginx.conf
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct push 120 /tmp/tellstory-provision-lxc.sh /tmp/provision-lxc.sh --perms 0755"
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct push 120 /tmp/tellstory-lxc-nginx.conf /tmp/lxc-nginx.conf --perms 0644"
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct exec 120 -- bash /tmp/provision-lxc.sh"
```

The first provision run can warn that TellStory content is not deployed yet. That is expected until the deploy script runs.

## Deploy Static Files

From the TellStory UI repo:

```bash
bash deploy/deploy-to-lxc.sh
```

The deploy script packages only:

```text
index.html
favicon.png
favicon.svg
ink-full.js
systems.js
css/
src/
plugins/
examples/
prompts/
```

It intentionally excludes the Worker, docs site, deploy files, `.git`, and local caches from the served web root.

Verify direct LXC HTTP:

```bash
curl -I http://10.0.10.105/
curl -s http://10.0.10.105/not-a-real-route | grep -q "TellStory"
```

## Pi-hole DNS

LXC 106 is the source of truth. Add both names to `dns.hosts`, keeping all existing entries:

```bash
ssh hal9000@192.168.1.201
sudo /usr/sbin/pct exec 106 -- pihole-FTL --config dns.hosts
sudo /usr/sbin/pct exec 106 -- pihole-FTL --config dns.hosts '[...existing entries..., "10.0.10.20 tellstory-ui.lan", "10.0.10.20 tellstory-ui.home.lan"]'
sudo /usr/sbin/pct exec 106 -- /usr/local/bin/pihole reloaddns
```

## Nginx LXC 107 Vhost

Create `/etc/nginx/sites-available/tellstory-ui` on LXC 107 and symlink it into `sites-enabled`.

```nginx
server {
    listen 443 ssl http2;
    server_name tellstory-ui.lan;

    ssl_certificate     /etc/nginx/certs/lan.crt;
    ssl_certificate_key /etc/nginx/certs/lan.key;

    location / {
        proxy_pass http://10.0.10.105;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}

server {
    listen 443 ssl http2;
    server_name tellstory-ui.home.lan;

    ssl_certificate     /etc/nginx/certs/lan.crt;
    ssl_certificate_key /etc/nginx/certs/lan.key;

    include /etc/nginx/snippets/authelia-authrequest.conf;

    location / {
        proxy_pass http://10.0.10.105;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

If the Authelia snippet name differs, copy the include pattern from an existing `*.home.lan` vhost.

Validate and reload:

```bash
ssh hal9000@10.0.10.20
sudo ln -sfn /etc/nginx/sites-available/tellstory-ui /etc/nginx/sites-enabled/tellstory-ui
sudo nginx -t
sudo systemctl reload nginx
```

## TLS SAN

Regenerate the shared mkcert cert on nginx LXC 107 as user `hal9000`, preserving all existing SANs and adding `tellstory-ui.home.lan`.

```bash
ssh hal9000@10.0.10.20
sudo CAROOT=/home/hal9000/mkcert-ca mkcert \
  -cert-file /etc/nginx/certs/lan.crt \
  -key-file  /etc/nginx/certs/lan.key \
  <all-existing-SANs> tellstory-ui.home.lan
sudo chown root:www-data /etc/nginx/certs/lan.key
sudo chmod 640 /etc/nginx/certs/lan.key
sudo nginx -t
sudo systemctl reload nginx
```

Never run `mkcert` as root without `CAROOT=/home/hal9000/mkcert-ca`; that creates a different CA and breaks client trust.

## Authentik Protected Route

Both public app hostnames are protected by the TellStory OIDC gateway on the TellStory LXC:

```text
https://tellstory-ui.lan      -> nginx 107 -> 10.0.10.105:80 -> LXC nginx
https://tellstory-ui.home.lan -> nginx 107 -> 10.0.10.105:80 -> LXC nginx
```

LXC 120 nginx serves cacheable static files directly. It proxies `/`, `/index.html`, `/auth/*`, and unknown app routes to the local OIDC gateway on port `8120`.

Runtime files on LXC 120:

```text
/opt/tellstory-auth-gateway/tellstory_auth_gateway.py
/etc/tellstory-auth-gateway.env
/etc/systemd/system/tellstory-auth-gateway.service
```

The Authentik OIDC application should use:

```text
Application slug: tellstory-ui
Issuer: https://authentik.lan/application/o/tellstory-ui/
Redirect URIs:
  - https://tellstory-ui.lan/auth/callback
  - https://tellstory-ui.home.lan/auth/callback
```

Install requirements inside LXC 120:

```bash
apt-get install -y python3-authlib ca-certificates
update-ca-certificates
systemctl enable --now tellstory-auth-gateway.service
```

Use `deploy/tellstory-auth-gateway.env.example` and `deploy/tellstory-auth-gateway.service` as templates. Never commit the real OIDC client secret or session secret.

## Self-Hosted Auth And Storage

The Firebase/Google/GitHub OAuth cloud-sync path has been removed. Use Authentik browser access control on both app hostnames:

```text
https://tellstory-ui.lan
https://tellstory-ui.home.lan
```

Story storage is currently local-first in browser storage and portable TellStory Ink exports. A future self-hosted backend/BFF should own user-scoped story records, autosaves, versions, and settings while AssetLibrary remains the shared media source.

## Smoke Tests

```bash
curl -I http://10.0.10.105/
curl -kI https://tellstory-ui.lan/
curl -kI https://tellstory-ui.home.lan/
```

Browser checks:

- Create a new story.
- Load an `.ink` file.
- Open Editor, Designer, Play, and Assets.
- Confirm `tellstory-ui.home.lan` redirects to Authentik when unauthenticated.
- Confirm local imports and AssetLibrary-linked remote assets still render.

## Cutover And Cleanup

Keep the Odyssey Docker container running until both hostnames pass smoke tests.

After cutover:

```bash
docker stop tellstory-ui
```

Then update `/mnt/obsidian-vault/20 Areas/Home Lab/Architecture/inventory.yaml`:

- Add LXC 120 as the native TellStory UI runtime.
- Remove `tellstory-ui` from Odyssey Docker services.
- Confirm DNS count includes `tellstory-ui.home.lan`.

## Rollback

If the LXC route fails:

1. Restore nginx LXC 107 `proxy_pass` for `tellstory-ui.lan` to `http://192.168.1.10:3002`.
2. Restart Odyssey Docker if needed: `docker start tellstory-ui`.
3. Reload nginx after `nginx -t`.
4. Leave LXC 120 intact for diagnosis unless it causes an IP conflict.

## Docs Site On The TellStory UI LXC

TellStory docs are deployed as a separate MkDocs static site on the same LXC as the app.

```text
VMID: 120
Hostname: tellstory-ui
IP: 10.0.10.105/24
Runtime: native nginx
App web root: /var/www/tellstory-ui
Docs web root: /var/www/tellstory-docs
LAN URL: https://docs.tellstory-ui.lan
```

Install the docs nginx server block into the existing TellStory UI LXC:

```bash
scp deploy/provision-docs-lxc.sh hal9000@192.168.1.201:/tmp/tellstory-docs-provision-lxc.sh
scp deploy/lxc-docs-nginx.conf hal9000@192.168.1.201:/tmp/tellstory-docs-nginx.conf
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct push 120 /tmp/tellstory-docs-provision-lxc.sh /tmp/provision-docs-lxc.sh --perms 0755"
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct push 120 /tmp/tellstory-docs-nginx.conf /tmp/lxc-docs-nginx.conf --perms 0644"
ssh hal9000@192.168.1.201 \
  "sudo /usr/sbin/pct exec 120 -- bash /tmp/provision-docs-lxc.sh"
```

Build and deploy:

```bash
bash deploy/deploy-docs-to-lxc.sh
```

Pi-hole DNS should point the docs hostname to nginx LXC 107:

```text
10.0.10.20 docs.tellstory-ui.lan
```

Create `/etc/nginx/sites-available/tellstory-docs` on LXC 107:

```nginx
server {
    listen 443 ssl http2;
    server_name docs.tellstory-ui.lan;

    ssl_certificate     /etc/nginx/certs/lan.crt;
    ssl_certificate_key /etc/nginx/certs/lan.key;

    location / {
        proxy_pass http://10.0.10.105;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

Add `docs.tellstory-ui.lan` to the shared mkcert SAN list on nginx LXC 107, then validate and reload nginx.

Smoke tests:

```bash
curl -H 'Host: docs.tellstory-ui.lan' -I http://10.0.10.105/
curl -kI https://docs.tellstory-ui.lan/
curl -ks https://docs.tellstory-ui.lan/getting-started/quick-start/ | grep -q "Quick Start"
```
