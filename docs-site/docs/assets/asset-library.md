# Asset Library

TellStory can connect to a self-hosted AssetLibrary instance as a shared media shelf for stories, visual novels, training scenarios, and game prototypes.

AssetLibrary is optional. When it is disabled or unreachable, local file import, URL import, cloud sync, Designer playback, and export continue to work.

## Setup

1. Open **Edit > Settings**.
2. Go to the asset settings section.
3. Enable **AssetLibrary integration**.
4. Enter the AssetLibrary base URL, such as `https://assetlibrary.example.test`.
5. Add an API token if your AssetLibrary requires one for usage references.
6. Click **Test Connection**.

TellStory stores AssetLibrary settings in the browser for the current installation. Static self-hosted deployments should only use browser-stored tokens in trusted environments.

## Choosing Shared Assets

Use AssetLibrary from either place:

- **Designer asset drawer** for scene-aware suggestions and quick background selection.
- **Assets workspace** for browsing the shared library, searching, filtering, and adding assets to the story.

The Designer drawer can use scene metadata to improve searches:

```ink
# LOCATION: basement
# CHARACTER: Mara
# MOOD: tense
# MUSIC: quiet-piano
# SFX: door-knock
```

The Assets workspace and drawer can search by text, media type, tags, and collections when those fields are available from AssetLibrary.

## Linked Remote Assets

When you choose an AssetLibrary item, TellStory creates a local linked asset record. The story still uses a normal TellStory reference such as `#asset:abc123`.

TellStory stores:

- the AssetLibrary asset ID
- remote file and thumbnail URLs
- provider metadata
- usage reference IDs
- pending sync state, if reference updates need retrying

TellStory does not copy the original AssetLibrary binary into IndexedDB in the linked-asset workflow.

## Badges And Sync State

Linked assets can show status badges:

| Badge | Meaning |
| --- | --- |
| **Linked** | The asset comes from AssetLibrary. |
| **Pending Sync** | TellStory has not finished updating AssetLibrary usage references. |
| **Missing** | The linked asset does not currently have a usable file URL. |

Usage references sync automatically after scene changes. Use **Sync References** in the Assets workspace to retry pending creates or deletes.

## Removing Links

AssetLibrary owns the original shared media. TellStory owns only the local link and its usage reference.

For linked assets, TellStory uses remove-link language:

- **Remove Link** removes the linked asset from TellStory.
- **Remove from TellStory** appears on compact asset controls.
- Bulk actions use **Remove Links** when every selected asset is linked.

Removing a linked asset may remove TellStory's local browser record, cloud copy, and usage reference. It does not call AssetLibrary's asset deletion endpoint.

## Export Notes

Designed HTML export warns when linked AssetLibrary assets may not embed into a single-file HTML game.

For browser-played stories, make sure the exported game can reach the AssetLibrary file URLs. For offline distribution or long-term archives, import required media locally instead of linking it remotely.
