/* ============================================================
   TellStory Metadata Bundle
   Embeds/restores app metadata in portable .ink files without
   changing the Ink source used for parsing and compilation.
   Exposes: window.tellstoryMetadata
   ============================================================ */
(function () {
  'use strict';

  var START = '// TELLSTORY_METADATA_START';
  var END = '// TELLSTORY_METADATA_END';
  var VERSION = 1;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj || {}));
  }

  function encodeText(text) {
    if (typeof Buffer !== 'undefined') return Buffer.from(text, 'utf8').toString('base64');
    return btoa(unescape(encodeURIComponent(text)));
  }

  function decodeText(text) {
    if (typeof Buffer !== 'undefined') return Buffer.from(text, 'base64').toString('utf8');
    return decodeURIComponent(escape(atob(text)));
  }

  function sanitizeValue(value) {
    if (Array.isArray(value)) return value.map(sanitizeValue);
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (key) {
        out[key] = sanitizeValue(value[key]);
      });
      return out;
    }
    if (typeof value === 'string' && /^data:/i.test(value)) return '';
    return value;
  }

  function getSceneData() {
    var sceneData = null;
    if (window.designerData && window.designerData.getSceneFile) sceneData = window.designerData.getSceneFile();
    else if (window.TSCore && window.TSCore.state) sceneData = window.TSCore.state.sceneData;
    return sceneData ? sanitizeValue(clone(sceneData)) : null;
  }

  function makeBundle() {
    var projectId = (window.TSCore && window.TSCore.state && window.TSCore.state.projectId) ||
      (window.tellstoryProjectStore && window.tellstoryProjectStore.getProjectId ? window.tellstoryProjectStore.getProjectId() : null);
    return {
      version: VERSION,
      app: 'tellstory-ui',
      projectId: projectId,
      exportedAt: new Date().toISOString(),
      sceneData: getSceneData()
    };
  }

  function strip(source) {
    source = String(source || '');
    var startIdx = source.indexOf(START);
    if (startIdx === -1) return { source: source, metadata: null };
    var endIdx = source.indexOf(END, startIdx);
    if (endIdx === -1) return { source: source, metadata: null };
    var afterEnd = endIdx + END.length;
    var before = source.slice(0, startIdx).replace(/[ \t]*\n?$/, '');
    var after = source.slice(afterEnd).replace(/^\s*\n?/, '');
    var block = source.slice(startIdx + START.length, endIdx);
    var encoded = block.split(/\r?\n/).map(function (line) {
      return line.replace(/^\s*\/\/\s?/, '').trim();
    }).filter(Boolean).join('');
    var metadata = null;
    try {
      metadata = JSON.parse(decodeText(encoded));
    } catch (e) {
      console.warn('[TellStory] Metadata block could not be decoded:', e.message);
    }
    return { source: (before + (after ? '\n' + after : '')).replace(/^\n+|\n+$/g, '') + '\n', metadata: metadata };
  }

  function append(source, metadata) {
    var stripped = strip(source || '').source.replace(/\s+$/g, '');
    var bundle = metadata || makeBundle();
    var encoded = encodeText(JSON.stringify(bundle));
    var lines = [];
    for (var i = 0; i < encoded.length; i += 96) {
      lines.push('// ' + encoded.slice(i, i + 96));
    }
    return stripped + '\n\n' + START + '\n' + lines.join('\n') + '\n' + END + '\n';
  }

  function restore(metadata) {
    if (!metadata || metadata.app !== 'tellstory-ui' || !metadata.sceneData) return false;
    if (window.designerData && window.designerData.importJSON) {
      return window.designerData.importJSON(JSON.stringify(metadata.sceneData));
    }
    if (window.TSCore && window.TSCore.state) {
      window.TSCore.state.sceneData = metadata.sceneData;
      if (window.TSCore.emit) window.TSCore.emit('scene:loaded', { sceneData: metadata.sceneData });
      return true;
    }
    return false;
  }

  window.tellstoryMetadata = {
    START: START,
    END: END,
    strip: strip,
    append: append,
    makeBundle: makeBundle,
    restore: restore
  };

  console.log('[TellStory] tellstory-metadata.js loaded');
})();
