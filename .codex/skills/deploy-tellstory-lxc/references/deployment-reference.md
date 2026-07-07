# TellStory LXC Deployment Reference

## Targets And Defaults

- Proxmox host: `hal9000@192.168.1.201` via `PVE_HOST`.
- LXC ID: `120` via `CTID` for app and `DOCS_CTID` for docs.
- App root: `/var/www/tellstory-ui` via `APP_ROOT`.
- Docs root: `/var/www/tellstory-docs` via `DOCS_ROOT`.
- App direct HTTP: `http://10.0.10.105/`.
- App LAN HTTPS: `https://tellstory-ui.lan/`.
- App SSO HTTPS: `https://tellstory-ui.home.lan/`.
- Docs LAN HTTPS: `https://docs.tellstory-ui.lan/`.
- Reverse proxy LXC: nginx LXC `107` at `10.0.10.20`.
- DNS source of truth: Pi-hole LXC `106`.

## Deploy Scripts

Run from the repo root.

App:

```bash
bash deploy/deploy-to-lxc.sh
```

The app deploy script:

- Verifies Proxmox access and that LXC `CTID` is running.
- Archives only `index.html`, `ink-full.js`, `systems.js`, `css`, `src`, `plugins`, `examples`, and `prompts`.
- Pushes the archive through the Proxmox host into the LXC.
- Replaces the app web root, sets `www-data` ownership, validates nginx, reloads nginx, and checks `http://127.0.0.1/` inside the LXC.

Docs:

```bash
bash deploy/deploy-docs-to-lxc.sh
```

The docs deploy script:

- Requires `MKDOCS_BIN`, defaulting to `.venv/bin/mkdocs`.
- Runs `mkdocs build --strict` in `docs-site`.
- Verifies `docs-site/site/index.html`.
- Pushes the built static site into `DOCS_ROOT`.
- Validates nginx, reloads nginx, and checks the docs vhost inside the LXC.

Useful environment overrides:

```bash
PVE_HOST=user@host CTID=120 APP_ROOT=/var/www/tellstory-ui bash deploy/deploy-to-lxc.sh
PVE_HOST=user@host DOCS_CTID=120 DOCS_ROOT=/var/www/tellstory-docs bash deploy/deploy-docs-to-lxc.sh
```

## Provisioning Commands

Use these only for initial setup or nginx/web-root repair.

App provisioning:

```bash
scp deploy/provision-lxc.sh hal9000@192.168.1.201:/tmp/tellstory-provision-lxc.sh
scp deploy/lxc-nginx.conf hal9000@192.168.1.201:/tmp/tellstory-lxc-nginx.conf
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct push 120 /tmp/tellstory-provision-lxc.sh /tmp/provision-lxc.sh --perms 0755"
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct push 120 /tmp/tellstory-lxc-nginx.conf /tmp/lxc-nginx.conf --perms 0644"
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct exec 120 -- bash /tmp/provision-lxc.sh"
```

Docs provisioning:

```bash
scp deploy/provision-docs-lxc.sh hal9000@192.168.1.201:/tmp/tellstory-docs-provision-lxc.sh
scp deploy/lxc-docs-nginx.conf hal9000@192.168.1.201:/tmp/tellstory-docs-nginx.conf
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct push 120 /tmp/tellstory-docs-provision-lxc.sh /tmp/provision-docs-lxc.sh --perms 0755"
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct push 120 /tmp/tellstory-docs-nginx.conf /tmp/lxc-docs-nginx.conf --perms 0644"
ssh hal9000@192.168.1.201 "sudo /usr/sbin/pct exec 120 -- bash /tmp/provision-docs-lxc.sh"
```

Provision scripts may warn that content is missing. That is expected before the corresponding deploy script runs.

## Smoke Tests

App:

```bash
curl -I http://10.0.10.105/
curl -kI https://tellstory-ui.lan/
curl -kI https://tellstory-ui.home.lan/
```

Docs:

```bash
curl -H 'Host: docs.tellstory-ui.lan' -I http://10.0.10.105/
curl -kI https://docs.tellstory-ui.lan/
curl -ks https://docs.tellstory-ui.lan/getting-started/quick-start/ | grep -q "Quick Start"
```

Browser checks for app deploys:

- Create a new story.
- Load an `.ink` file.
- Open Editor, Designer, Play, and Assets.
- Confirm Firebase login on both app hostnames when auth-related behavior changed.
- Confirm asset upload/download when asset or cloud-sync behavior changed.

## Reverse Proxy And DNS Notes

The app and docs LXC serves plain HTTP. LAN HTTPS is terminated by nginx LXC `107`.

- `tellstory-ui.lan`, `tellstory-ui.home.lan`, and `docs.tellstory-ui.lan` should resolve to `10.0.10.20`, not directly to `10.0.10.105`.
- App reverse proxy should send both app hostnames to `http://10.0.10.105`.
- Docs reverse proxy should send `docs.tellstory-ui.lan` to `http://10.0.10.105` with the original Host header.
- If adding names to the shared mkcert certificate, preserve all existing SANs and run `mkcert` with `CAROOT=/home/hal9000/mkcert-ca`.

## Rollback

If the LXC route fails after an app cutover:

1. Restore nginx LXC `107` `proxy_pass` for `tellstory-ui.lan` to `http://192.168.1.10:3002`.
2. Restart the old Odyssey Docker container if needed: `docker start tellstory-ui`.
3. Run `nginx -t` and reload nginx.
4. Leave LXC `120` intact for diagnosis unless it causes an IP conflict.
