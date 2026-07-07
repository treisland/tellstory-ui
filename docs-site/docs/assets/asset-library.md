# Asset Library

TellStory can connect to the self-hosted AssetLibrary app as a shared media shelf for stories, visual novels, training scenarios, and game prototypes.

## Enable The Integration

1. Open **Settings**.
2. Enable **AssetLibrary integration**.
3. Enter the AssetLibrary base URL.
4. Add an API token if your AssetLibrary requires one for usage references.
5. Use **Test Connection**.

AssetLibrary is optional. Local file import, URL import, cloud sync, Designer playback, and export remain available when it is disabled or unreachable.

## Native Asset Drawer

In Designer, use the Asset panel actions:

- **Find Scene Assets** searches for media that fits the current scene.
- **Choose Background** searches image assets and applies the selected item as the scene background.

The drawer reads story metadata from the selected knot and its chapter:

```ink
# LOCATION: basement
# CHARACTER: Mara
# MOOD: tense
# MUSIC: quiet-piano
# SFX: door-knock
```

Results are grouped into TellStory-oriented sections such as **Scene Matches**, **Backgrounds**, **Characters**, **Props**, and **Audio**. You can still open the full AssetLibrary picker from the drawer.

## Search

The drawer and Assets workspace search AssetLibrary by:

- text query
- media type: image, audio, video
- tags and collections stored in AssetLibrary
- scene metadata such as location, character, mood, music, and sound cues

The native drawer and the **Shared Library** tab both expose tag and collection filters. These controls are read-only against AssetLibrary organization: TellStory can search by existing tags and collections, but it does not create, rename, or delete shared library tags or collections.

## Linked Assets

When you choose a shared asset, TellStory stores a remote reference instead of copying the binary into the story immediately. Linked assets show badges:

| Badge | Meaning |
| --- | --- |
| **Linked** | The asset comes from AssetLibrary. |
| **Pending Sync** | TellStory has not finished updating AssetLibrary usage references. |
| **Missing** | The linked asset is missing a usable file URL. |

Usage references sync automatically when scenes change. The **Sync References** action in the Assets workspace can retry pending updates.

## Removing Linked Assets

AssetLibrary owns the original shared media. TellStory owns only the local linked reference it imported into the story or asset workspace.

For linked assets, TellStory uses removal language:

- **Remove Link** removes the linked asset from TellStory.
- **Remove from TellStory** appears on compact asset controls.
- Bulk actions use **Remove Links** when every selected asset is linked.

Removing a linked asset does not delete the original AssetLibrary asset. TellStory may remove its local browser record, TellStory cloud copy, and usage reference, but it does not call AssetLibrary's asset deletion endpoint.

## Export Notes

Designed HTML export warns when linked AssetLibrary assets may not embed into a single-file HTML game. For distribution, test the exported game while the AssetLibrary URLs are reachable, or use local imports for assets that must be fully embedded.
