# Asset Library Organization Filters Plan

## Summary

Add read-only tag and collection discovery to TellStory's AssetLibrary integration so users can find shared assets by the organization already maintained in AssetLibrary.

## Goals

- Search AssetLibrary assets by text, kind, tag, and collection from inside TellStory.
- Show available AssetLibrary tags and collections as native TellStory controls.
- Preserve scene-aware search from Designer metadata.
- Keep AssetLibrary organization read-only from TellStory.
- Keep the full AssetLibrary picker available as a fallback.

## User Experience

### Asset Drawer

The native Asset Drawer includes:

- text search
- media kind tabs
- tag dropdown
- collection dropdown
- active filter chips
- scene-aware result sections

Users can combine filters, such as:

```text
kind: image
tag: basement
collection: Mystery Story
scene metadata: LOCATION basement, MOOD tense
```

### Assets Workspace

The **Shared Library** scope includes the same tag and collection filters next to search and media kind filters. This makes the workspace useful for browsing the shared library by production buckets such as:

- Characters
- Backgrounds
- Props
- Music
- SFX
- Marketing
- Story-specific collections

## Data Flow

TellStory calls AssetLibrary API v1:

- `GET /api/v1/assets?q=&kind=&tag=&collection=&state=active`
- `GET /api/v1/tags`
- `GET /api/v1/collections`

TellStory normalizes tag and collection entries into:

```json
{ "name": "basement", "count": 3 }
```

The integration remains read-only for organization metadata. TellStory does not create, rename, delete, or bulk-edit AssetLibrary tags or collections.

## Implementation Scope

- Add `assetLibraryClient.listTags()`.
- Add `assetLibraryClient.listCollections()`.
- Normalize facet payloads from strings or object rows.
- Add tag and collection filters to the Asset Drawer.
- Add tag and collection filters to the Assets workspace Shared Library tab.
- Pass selected filters into native drawer search, full picker URLs, and shared library list requests.
- Add active filter chips and clear controls.
- Add unit tests for facet discovery and filtered asset URLs.
- Update docs.

## Acceptance Criteria

- Asset Drawer can filter by AssetLibrary tag and collection.
- Assets workspace Shared Library can filter by AssetLibrary tag and collection.
- Text, kind, tag, and collection can be combined.
- Scene-aware context remains active.
- Clearing filters refreshes results.
- No AssetLibrary organization mutation APIs are called.
- Existing local asset import, linked asset import, removal wording, and export warnings still work.

## Future Enhancements

- Suggest tags from scene metadata before the user opens the dropdown.
- Add "collection lanes" for visual browsing.
- Add recently used tags per story.
- Add optional admin mode for AssetLibrary tag/collection edits only if explicitly enabled later.
