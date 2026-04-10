# Cloud Sync

TellStory uses Firebase Authentication, Firestore, and Cloudflare R2 to sync your stories and assets across devices.

## Signing In

Click the **Sign In** button to authenticate with your account. Once signed in, cloud sync is automatic.

## What Syncs

| Data | Storage | Trigger |
|------|---------|---------|
| **Ink source** | Firestore | On save (3s debounce) |
| **Scene data** | Firestore (chunked at 800KB) | On scene edit (3s debounce) |
| **Asset metadata** | Firestore subcollection | On asset import/change |
| **Asset binaries** | Cloudflare R2 | On asset import |
| **Settings** | Firestore | On change (5s debounce) |

## How It Works

### Saving

When you save your story:

1. Ink source is saved to Firestore
2. Scene data is chunked (if over 800KB) and saved to a Firestore subcollection
3. New or changed assets are uploaded — metadata to Firestore, binaries to R2
4. All operations run in parallel for speed

### Loading

When you open a story from the cloud:

1. Ink source loads from Firestore
2. Scene data chunks are reassembled
3. Asset metadata loads, then binaries are fetched from R2 on demand
4. Assets are cached locally in IndexedDB for offline access

### Offline Support

Assets loaded once are cached locally. You can continue working offline — changes sync when you reconnect.

!!! info "Cloud Fallback"
    If an asset's binary is missing locally but has a `cloudUrl`, TellStory automatically fetches it from R2 and caches it. This makes switching devices seamless.

## Settings Sync

Your preferences sync automatically:

- Theme selection
- AI provider configuration
- Editor preferences
- Designer settings

Settings sync on a 5-second debounce — changes are batched to avoid excessive writes.

## Data Management

- **Delete from cloud** — Removes Firestore documents and R2 binaries
- **Local-only mode** — Sign out to work entirely offline
- **Storage** — Firestore has generous free-tier limits; R2 provides cost-effective binary storage
