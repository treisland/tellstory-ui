/* ============================================================
   TellStory Designer — Asset Removal Copy
   Centralizes local-delete vs AssetLibrary unlink language.
   Exposes: window.designerAssetRemoval
   ============================================================ */
(function () {
  'use strict';

  function isLinkedAsset(asset) {
    return !!(asset && asset.source === 'assetlibrary');
  }

  function removalLabel(asset) {
    return isLinkedAsset(asset) ? 'Remove Link' : 'Delete';
  }

  function removalTooltip(asset) {
    return isLinkedAsset(asset) ? 'Remove from TellStory' : 'Delete';
  }

  function removalConfirm(asset) {
    if (isLinkedAsset(asset)) {
      return 'Remove this linked asset from TellStory? The original AssetLibrary asset will not be deleted.';
    }
    return 'Delete this asset from TellStory?';
  }

  function bulkRemovalLabel(assets) {
    assets = assets || [];
    if (!assets.length) return 'Remove Selected';
    var linkedCount = assets.filter(isLinkedAsset).length;
    if (linkedCount === assets.length) return 'Remove Links';
    if (linkedCount > 0) return 'Remove Selected';
    return 'Delete';
  }

  function bulkRemovalConfirm(assets) {
    assets = assets || [];
    var linkedCount = assets.filter(isLinkedAsset).length;
    if (linkedCount === assets.length) {
      return 'Remove ' + assets.length + ' linked asset' + (assets.length === 1 ? '' : 's') + ' from TellStory? AssetLibrary originals will not be deleted.';
    }
    if (linkedCount > 0) {
      return 'Remove selected assets from TellStory? Linked AssetLibrary originals will not be deleted. Local TellStory assets will be deleted from this browser.';
    }
    return 'Delete ' + assets.length + ' asset' + (assets.length === 1 ? '' : 's') + ' from TellStory?';
  }

  function removalToast(asset) {
    return isLinkedAsset(asset)
      ? 'Removed linked asset from TellStory. AssetLibrary original was not deleted.'
      : 'Deleted asset from TellStory.';
  }

  function bulkRemovalToast(assets) {
    assets = assets || [];
    var linkedCount = assets.filter(isLinkedAsset).length;
    var localCount = assets.length - linkedCount;
    if (linkedCount && localCount) return 'Removed ' + linkedCount + ' linked and deleted ' + localCount + ' local asset' + (localCount === 1 ? '' : 's') + '.';
    if (linkedCount) return 'Removed ' + linkedCount + ' linked asset' + (linkedCount === 1 ? '' : 's') + ' from TellStory.';
    return 'Deleted ' + localCount + ' asset' + (localCount === 1 ? '' : 's') + ' from TellStory.';
  }

  window.designerAssetRemoval = {
    isLinkedAsset: isLinkedAsset,
    removalLabel: removalLabel,
    removalTooltip: removalTooltip,
    removalConfirm: removalConfirm,
    bulkRemovalLabel: bulkRemovalLabel,
    bulkRemovalConfirm: bulkRemovalConfirm,
    removalToast: removalToast,
    bulkRemovalToast: bulkRemovalToast
  };

  console.log('[TellStory] designer-asset-removal.js loaded');
})();
