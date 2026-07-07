# Linked Asset Removal Plan

## Summary

Rename and clarify TellStory's destructive asset actions so AssetLibrary-linked assets feel safe to use. TellStory should be able to remove a linked asset from the current story or TellStory asset store, but it must not delete the original AssetLibrary asset.

## Problem

The current `Delete` label is technically local to TellStory, but it reads like it could delete the source asset from AssetLibrary. That gives TellStory too much perceived authority over a shared media library.

Current behavior:

- AssetLibrary browse results do not expose a delete action.
- Imported AssetLibrary assets are stored as TellStory remote references.
- Deleting an imported linked asset removes the local TellStory record from IndexedDB.
- If TellStory cloud sync is enabled, deletion may also remove the TellStory cloud copy.
- TellStory does not call AssetLibrary's asset delete endpoint.
- AssetLibrary usage-reference reconciliation may remove TellStory's usage record, but not the source asset.

## Product Decision

For assets with `source: "assetlibrary"`, TellStory should use unlink/remove language instead of delete language.

Recommended labels:

- Detail panel: `Remove Link`
- Card action tooltip: `Remove from TellStory`
- Bulk action when all selected assets are linked: `Remove Links`
- Bulk action when mixed local and linked assets are selected: `Remove Selected`

Confirmation copy:

```text
Remove this linked asset from TellStory? The original AssetLibrary asset will not be deleted.
```

For mixed bulk removal:

```text
Remove selected assets from TellStory? Linked AssetLibrary originals will not be deleted. Local TellStory assets will be deleted from this browser.
```

## Scope

### In Scope

- Rename destructive UI for AssetLibrary-linked assets.
- Add explicit confirmation messages that distinguish local removal from AssetLibrary deletion.
- Keep AssetLibrary browse results delete-free.
- Keep existing local deletion behavior for local TellStory assets.
- Keep usage-reference reconciliation behavior.
- Add tests that prevent TellStory from calling AssetLibrary's delete asset endpoint.
- Update docs to explain linked asset ownership.

### Out Of Scope

- Adding an AssetLibrary asset delete feature to TellStory.
- Changing AssetLibrary server ownership rules.
- Downloading or caching linked AssetLibrary binaries.
- Changing cloud sync storage behavior except for clearer labels.

## Implementation Steps

1. Add helper functions in the asset UI layer:
   - `isLinkedAsset(asset)`
   - `assetRemovalLabel(asset)`
   - `assetRemovalConfirm(asset)`
   - `bulkRemovalConfirm(assets)`

2. Update Designer asset browser cards:
   - For linked assets, change the delete tooltip from `Delete` to `Remove from TellStory`.
   - Keep the icon-only affordance if the layout needs compact controls.
   - Use linked-specific confirmation copy before calling `assetStore.remove`.

3. Update Assets workspace detail panel:
   - If `asset.source === "assetlibrary"`, render `Remove Link` instead of `Delete`.
   - If the asset is local, keep `Delete`.
   - Use linked-specific confirmation copy for linked assets.

4. Update bulk actions:
   - If every selected asset is linked, label the action `Remove Links`.
   - If selected assets are mixed, label the action `Remove Selected`.
   - Use confirmation copy that explains the difference between linked and local assets.

5. Preserve current data behavior:
   - Continue using `window.assetStore.remove(assetId)` for TellStory removal.
   - Continue removing TellStory cloud copies only through existing cloud sync behavior.
   - Do not call `window.assetLibraryClient.deleteAsset`.
   - Do not add an AssetLibrary asset deletion method to the client.

6. Improve status feedback:
   - Linked single removal toast: `Removed linked asset from TellStory. AssetLibrary original was not deleted.`
   - Local single deletion toast: `Deleted asset from TellStory.`
   - Bulk removal toast should summarize linked vs local counts when available.

7. Update docs:
   - Add a "Removing Linked Assets" section to the Asset Library guide.
   - Explain that AssetLibrary owns the original asset.
   - Explain that TellStory owns only its local reference and usage records.

## Test Plan

- Unit-test label and confirmation helpers.
- Unit-test linked bulk confirmation copy.
- Browser test the Assets workspace:
  - linked asset detail action reads `Remove Link`
  - local asset detail action reads `Delete`
  - linked asset confirmation says the AssetLibrary original will not be deleted
- Browser test the Designer asset browser tooltip for linked assets.
- Network guard test:
  - remove a linked asset
  - assert no request is made to `DELETE /api/v1/assets/{id}`
  - allow usage-reference cleanup requests only under `/references/{reference_id}`
- Run `npm test`.
- Run `npm run test:e2e`.
- Deploy TellStory after tests pass.

## Acceptance Criteria

- Users can clearly tell that TellStory is removing a link/reference, not deleting the shared AssetLibrary source.
- AssetLibrary browse results still have no delete controls.
- Local TellStory assets can still be deleted.
- Linked AssetLibrary assets can be removed from TellStory without deleting AssetLibrary originals.
- Usage-reference reconciliation continues to work.
- Export behavior is unchanged.

## Rollback

This is a UI wording and confirmation change around existing removal behavior. Rollback by reverting the label/helper changes and docs update. No AssetLibrary data migration is required.
