# Authentik Protected Route

TellStory can stay a static browser app while still requiring Authentik login on the home network. The deployed pattern is a small OIDC gateway in front of the static files for the app hostnames.

## Current Mode

- `https://tellstory-ui.lan` is protected by Authentik.
- `https://tellstory-ui.home.lan` is protected by Authentik.
- Authentik application slug: `tellstory-ui`.
- Issuer: `https://authentik.lan/application/o/tellstory-ui/`.
- Callbacks:
  - `https://tellstory-ui.lan/auth/callback`
  - `https://tellstory-ui.home.lan/auth/callback`

The gateway owns the browser session and serves the same static app after login. TellStory itself is still browser-local: stories, local assets, Character Studio data, and AI settings remain in the browser unless exported or synced through existing mechanisms.

## Authentik Provider Requirements

The TellStory OAuth2/OIDC provider must include the default Authentik scope mappings for `openid`, `profile`, and `email`. Without those mappings, the gateway can authenticate the browser but cannot display the signed-in user's name or email in the toolbar.

## Why This Is The First Slice

TellStory is currently a static app. A full app-owned multi-user model would require a backend, user-owned story storage, server-side settings, and data migration. The OIDC gateway gives immediate access control without forcing that migration.

## Runtime Shape

The gateway runs on the TellStory LXC and listens on port `8120`. LXC nginx serves static assets directly and proxies app-shell/auth routes to the gateway.

```text
nginx 107 -> tellstory-ui.lan      -> 10.0.10.105:80 -> LXC nginx -> app shell/auth via OIDC gateway
nginx 107 -> tellstory-ui.home.lan -> 10.0.10.105:80 -> LXC nginx -> app shell/auth via OIDC gateway
```

Required files on the LXC:

```text
/opt/tellstory-auth-gateway/tellstory_auth_gateway.py
/etc/tellstory-auth-gateway.env
/etc/systemd/system/tellstory-auth-gateway.service
```

## Multi-User Roadmap

This gateway is access control, not full collaboration. The next backend phase should add:

- `AUTH_MODE=single|oidc`
- app-owned user sessions
- user-owned stories and settings
- project metadata storage for scenes, worksheets, visual packs, and AssetLibrary references
- story sharing roles: owner, editor, reviewer, viewer
- privacy-safe admin metrics

Until that backend exists, Authentik confirms who can open the app, but TellStory does not yet scope browser-local data by Authentik user.
