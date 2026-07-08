# Legacy Cloud Sync Removed

TellStory no longer loads Firebase, Google OAuth, GitHub OAuth, Firestore, or the former Cloudflare Worker/R2 sync path. The app is local-first by default and can be protected on a self-hosted route with Authentik.

## Current Storage Model

| Data | Current Storage | Notes |
|------|-----------------|-------|
| Ink source | Browser/editor state and exported files | Use TellStory Ink export to preserve app metadata. |
| Scene data | Browser local storage / TellStory metadata export | Designer data travels with TellStory metadata blocks. |
| Character worksheets | Browser local storage / TellStory metadata export | Enriched worksheets restore when exported with metadata. |
| Local assets | IndexedDB | Asset binaries stay local unless linked remotely. |
| Shared media | AssetLibrary links | TellStory stores local `#asset:id` records that point at AssetLibrary URLs. |
| Settings | Browser local storage | Runtime deployment defaults seed fresh browsers. |

## Self-Hosted Storage Direction

The replacement for Firebase should be a small TellStory backend/BFF that supports:

- Authentik/OIDC sessions on protected deployments
- `single` mode with a local owner for simple installs
- user-owned stories, autosaves, versions, and settings
- project metadata bundles for scene data and Character Studio worksheets
- asset references that point to TellStory local assets or AssetLibrary remote assets

AssetLibrary should remain the media source of truth for shared images, audio, and video. TellStory should own story/project records and reference media through stable asset IDs and URLs.
