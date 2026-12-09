/* ============================================================
   TellStory Designer — Asset Removal Copy
   Centralizes local-delete vs AssetLibrary unlink language.
   Exposes: window.designerAssetRemoval
   ============================================================ */
(function () {
  'use strict';

  function isLinkedAsset(asset) {
    return !!(asset && asset.source === 'url');
  }

  function removalLabel() {
    return 'Delete';
  }

  function removalTooltip() {
    return 'Delete';
  }

  function removalConfirm() {
    return 'Delete this asset from TellStory?';
  }

  function bulkRemovalLabel(assets) {
    assets = assets || [];
    if (!assets.length) return 'Remove Selected';
    return 'Delete';
  }

  function bulkRemovalConfirm(assets) {
    assets = assets || [];
    return 'Delete ' + assets.length + ' asset' + (assets.length === 1 ? '' : 's') + ' from TellStory?';
  }

  function removalToast() {
    return 'Deleted asset from TellStory.';
  }

  function bulkRemovalToast(assets) {
    assets = assets || [];
    return 'Deleted ' + assets.length + ' asset' + (assets.length === 1 ? '' : 's') + ' from TellStory.';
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
