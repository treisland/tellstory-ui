# Self-Hosted Story Storage Plan

TellStory is now protected by Authentik in the homelab and no longer uses Firebase, Google OAuth, or GitHub OAuth. The next product step is a first-party TellStory backend that stores stories per user while continuing to use AssetLibrary for reusable media.

## Goals

- Show the signed-in Authentik user inside TellStory.
- Let users log out from the TellStory toolbar.
- Store stories in a self-hosted backend instead of browser-only storage.
- Keep stories separated by Authentik user.
- Add explicit sharing for stories and story folders.
- Use AssetLibrary for media, exported bundles, and optional file import/export.

## Current State

- The app is still a static browser editor.
- Authentik protects `tellstory-ui.lan` and `tellstory-ui.home.lan` through the TellStory OIDC gateway.
- The gateway owns the browser session and validates Authentik tokens.
- Story source, worksheets, scene data, settings, and assets remain browser-local unless exported.
- AssetLibrary linked media already works through `#asset:id` TellStory records backed by remote AssetLibrary URLs.

## Phase 1: Auth-Aware Shell

Implemented first because it is small and unlocks later UX:

- Add `GET /auth/me` to the gateway.
- Render the current Authentik display name/email in the toolbar.
- Add a logout action that clears the TellStory session and returns to Authentik logout when available.
- Keep public static installs clean: if `/auth/me` is unavailable or runtime auth mode is `single`, hide the chip.

## Phase 2: Story Storage Backend

Add a small backend database owned by TellStory.

Suggested tables:

```text
users
stories
story_versions
story_shares
story_folders
story_folder_memberships
```

`stories` should store:

- `id`
- `owner_user_id`
- `title`
- `filename`
- `ink_source`
- `tellstory_metadata_json`
- `created_at`
- `updated_at`
- `archived_at`

`story_versions` should store immutable saves for recovery and history.

## Phase 3: Open And Save UI

Add user-facing app storage:

- File menu: `Save to TellStory`
- File menu: `Save As`
- File menu: `Open from TellStory`
- Empty state: `My Stories`
- Autosave status: `Saved to TellStory` versus `Saved locally`

Browser-local autosave should remain as a recovery layer, not the canonical multi-device save location.

## Phase 4: Multi-User Sharing

Start with story-level sharing:

- owner
- editor
- viewer

Rules:

- Owners can rename, delete, share, and transfer.
- Editors can modify story contents.
- Viewers can open/play/export but not save over the original.
- Unauthorized story IDs return `404`.

Folder/workspace sharing can come after story sharing is stable.

## Phase 5: AssetLibrary File Integration

TellStory should keep canonical story projects in TellStory storage and use AssetLibrary for reusable files:

- insert images/audio/video from AssetLibrary;
- register usage references back to AssetLibrary;
- export TellStory Ink, plain Ink, HTML, or story bundles to AssetLibrary;
- optionally import a `.ink` or TellStory bundle from AssetLibrary as a new story.

AssetLibrary should not become the only story database unless it gains a first-class document/project storage mode.

## Permission Model

Single-user public installs:

- no login required;
- local browser storage remains enough;
- backend storage is optional.

Authentik/OIDC installs:

- gateway session resolves the current user;
- story APIs scope by owner/share membership;
- user identity comes from OIDC `sub`;
- display name/email are profile fields only;
- admin/debug APIs must avoid exposing private story contents.

## Acceptance Criteria

- A signed-in user sees their Authentik identity in the toolbar.
- Logout works without clearing local browser stories unexpectedly.
- User A cannot list, open, modify, or delete User B's private stories.
- Sharing is explicit and reversible.
- Exported `.ink` remains portable.
- AssetLibrary media continues to render through TellStory-local `#asset:id` references.
