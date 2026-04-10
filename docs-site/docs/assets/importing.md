# Importing Assets

TellStory stores images in a local IndexedDB database and optionally syncs them to the cloud. All asset references use the `#asset:id` format.

## Importing Images

### From the Asset Manager

1. Open the **Asset Manager** in the designer
2. Click **Import** or drag and drop image files
3. Images are processed and stored locally

### Supported Formats

- **PNG** — Best for sprites and images with transparency
- **JPEG** — Best for photographs and backgrounds
- **GIF** — Animated images
- **WebP** — Modern format with good compression

### Auto-Resizing

Images larger than **1920x1080** are automatically resized on import to keep file sizes manageable. The original aspect ratio is preserved.

## Asset Scoping

Assets can be scoped to different levels:

| Scope | Visibility |
|-------|------------|
| **Story** | Only available in the current story |
| **Global** | Available across all your stories |
| **Platform** | Shared catalog available to all users |

## Using Assets in Scenes

Once imported, reference assets in widgets:

1. Select a widget (image, sprite, or frame)
2. In the properties panel, click the asset picker
3. Select an image from your library
4. The widget stores an `#asset:id` reference

!!! info "Why `#asset:id`?"
    TellStory never stores raw image data in scene definitions. Instead, it stores a short reference like `#asset:abc123`. At render time, the asset store resolves this to a usable URL. This keeps scene data small and allows assets to be stored, cached, and synced independently.

## Managing Assets

The Asset Manager provides:

- **Thumbnail grid** — Visual browse of all imported assets
- **Search** — Filter by name
- **Usage tracking** — See which scenes use each asset
- **Orphan detection** — Find unused assets for cleanup
- **Delete** — Remove assets you no longer need

## Asset Storage

Assets are stored in three IndexedDB object stores:

- **Metadata** — Name, content hash, scope, sync state
- **Binaries** — The actual image data (ArrayBuffer)
- **Thumbnails** — Small JPEG previews (240px)

Content hashing (SHA-256) prevents duplicate storage — importing the same image twice won't double your storage.

## Cloud Sync

When signed in, assets sync to the cloud. See [Cloud Sync](cloud-sync.md) for details.
