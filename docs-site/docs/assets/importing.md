# Importing Assets

TellStory stores scene references as `#asset:id` values. The asset behind that ID can be a local browser file, a URL-backed asset, or a linked AssetLibrary item.

## Asset Sources

| Source | Best For | What TellStory Stores |
| --- | --- | --- |
| **Local import** | Sprites, backgrounds, and files that should travel with the story workspace. | Metadata, binary data, and thumbnails in IndexedDB. |
| **URL import** | Stable media already hosted elsewhere. | A TellStory asset record that resolves to the URL. |
| **AssetLibrary link** | Shared self-hosted media reused across projects. | A TellStory asset record pointing at AssetLibrary file and thumbnail URLs. |

Local import, URL import, and AssetLibrary links all produce normal TellStory asset IDs. Scene data still uses `#asset:id`; raw URLs and AssetLibrary IDs are not written into scene definitions.

## Local Imports

1. Open the **Assets** workspace or the Designer asset controls.
2. Click **Import** or drag files into the asset manager.
3. TellStory stores the file locally in IndexedDB and creates a thumbnail.

Supported image formats include PNG, JPEG, GIF, and WebP. Large images are resized on import to keep browser storage manageable.

## URL Imports

Use URL import when a file already has a stable public or self-hosted URL.

1. Choose the URL import action from the asset manager or asset picker.
2. Paste the file URL.
3. TellStory creates a URL-backed asset record.

URL-backed assets depend on the remote URL staying reachable when you preview or export the story.

## AssetLibrary Linked Assets

When AssetLibrary is enabled in Settings, TellStory can browse shared assets from your self-hosted AssetLibrary instance.

1. Open **Settings** and enable AssetLibrary.
2. Enter the AssetLibrary base URL and optional API token.
3. Use **Test Connection**.
4. In the Assets workspace or Designer asset drawer, choose assets from the shared library.

Linked assets are remote references. TellStory does not copy the original binary into IndexedDB in this mode. It stores provider metadata, thumbnail and file URLs, and usage-reference sync state.

See [Asset Library](asset-library.md) for setup, badges, reference sync, and removal behavior.

## Asset Scoping

Assets can be scoped to different levels:

| Scope | Visibility |
| --- | --- |
| **Story** | Available in the current story. |
| **Global** | Available across local stories. |
| **Library / Shared** | Available through the configured shared asset source when enabled. |

## Using Assets In Scenes

1. Select a scene background, image widget, sprite, audio field, or other media control.
2. Open the asset picker.
3. Choose a local, URL, or AssetLibrary-linked asset.
4. TellStory stores an `#asset:id` reference in the scene.

!!! info "Why `#asset:id`?"
    TellStory keeps scene data small and portable by storing short asset references instead of raw image data, raw URLs, or provider-specific IDs. At render time, the asset store resolves the ID to a usable local object URL, remote URL, or AssetLibrary URL.

## Managing Assets

The Assets workspace provides:

- thumbnail browsing
- search and filters
- usage tracking
- orphan detection
- local delete or linked-asset removal
- AssetLibrary reference sync when shared assets are enabled

Removing a linked AssetLibrary item removes TellStory's local link. It does not delete the original shared asset from AssetLibrary.

## Self-Hosted Storage And Export

TellStory no longer syncs assets through Firebase. Local imports remain in browser IndexedDB, URL imports keep their source URL, and AssetLibrary links continue to resolve through AssetLibrary stable URLs.

Designed HTML export warns when linked remote assets may not embed into a single-file game. For fully offline distribution, use local imports for required media.
