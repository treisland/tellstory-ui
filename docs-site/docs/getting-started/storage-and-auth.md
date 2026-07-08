# Storage And Auth Roadmap

TellStory currently runs as a static browser app. Local stories, settings, assets, Character Studio libraries, and AI data are stored in browser storage for the current origin. A deployment at `https://tellstory-ui.lan` and a protected deployment at `https://tellstory-ui.home.lan` use separate localStorage and IndexedDB stores because browsers treat them as different origins.

## Durable deployment defaults

Self-hosted deployments can provide optional runtime defaults without changing source code:

```html
<script>
window.TELLSTORY_CONFIG = {
  assetLibrary: { enabled: true, baseUrl: 'https://assets.example.test' },
  docsUrl: 'https://docs.example.test',
  authMode: 'single'
};
</script>
```

A deployment can also serve `config/runtime.json`. Copy `config/runtime.example.json` to `config/runtime.json` on the host and keep the real file out of git.

Runtime config provides defaults only. Settings saved in the browser win over deployment defaults. AssetLibrary API tokens are browser-local by default and are not synced through Firebase settings.

## Local app storage

Settings > Storage shows the major browser-local buckets:

- Settings and AssetLibrary connection values
- Editor autosave, recent files, snapshots, tutorials, and UI state
- Designer scene data and palettes
- Character Studio global library
- AI settings, conversations, story bibles, and action history
- Local asset metadata, thumbnails, and binary blobs

Use Settings > Assets > Export Settings for a lightweight settings backup. That backup is intentionally not a full binary asset export.

## Current auth model

The open-source default remains `AUTH_MODE=single`. In this mode the app behaves as one local owner in the browser. Firebase, Google OAuth, GitHub OAuth, and the former hosted cloud sync path have been removed.

## Future OIDC model

Multi-user OIDC should be implemented as a backend phase, not as a static-only feature. The backend should own sessions after OIDC login and provide at least:

- `GET /api/me`
- `GET /auth/login`
- `GET /auth/callback`
- `POST /auth/logout`
- `GET/PUT /api/settings`
- `GET/PUT /api/stories`

The default actor in single-user mode is `local-owner`. In OIDC mode, stories, scene data, settings, assets, Character Studio libraries, and AssetLibrary credentials must be owned by the signed-in user before multi-user UI is exposed.

OIDC deployments should validate issuer, state, nonce, audience, signature, and token expiry. A stable session secret is required. Legacy global tokens must not bypass user ownership unless a deployment explicitly enables a documented maintenance mode.
