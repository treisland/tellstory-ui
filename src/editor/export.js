/* ============================================================
   export.js — Source Generation & Export for TellStory UI
   Exposes: window.storyExport
   ============================================================ */

(function () {
  'use strict';

  // --- State ---
  var originalSource = '';
  var currentSource = '';
  var modifiedKnots = {};

  // --- Cached ink-full.js for standalone export ---
  var _cachedInkJs = '';
  fetch('ink-full.js').then(function (r) { return r.text(); }).then(function (t) { _cachedInkJs = t; });

  // ============================================================
  // Export Formats Registry
  // ============================================================

  var EXPORT_FORMATS = [
    { id: 'ink',       icon: '\u{1F4DD}', title: 'TellStory Ink (.ink)',      desc: 'Ink source plus TellStory metadata for worksheets, Designer scenes, and asset references.', badge: 'Recommended' },
    { id: 'ink_plain', icon: '\u{1F4C4}', title: 'Plain Ink (.ink)',          desc: 'Raw Ink source only, for external Ink editors and engines.' },
    { id: 'json',      icon: '\u{1F4E6}', title: 'Compiled JSON (.json)',     desc: 'Compiled Ink JSON for game engines (Unity, Godot, web runtimes).',     badge: 'Game Engines' },
    { id: 'html',      icon: '\u{1F30D}', title: 'HTML Game (Text)',          desc: 'Self-contained playable HTML with text-only reader UI.' },
    { id: 'html_designed', icon: '\u{1F3AE}', title: 'HTML Game (Designed)',  desc: 'Full visual game with designer layouts, backgrounds, and widgets.',    badge: 'Premium' },
    { id: 'pdf',       icon: '\u{1F4C4}', title: 'PDF Document',             desc: 'Formatted story document for proofreading, sharing, or archival.' },
    { id: 'graph_png', icon: '\u{1F5BC}', title: 'Story Graph (PNG)',        desc: 'Export the story graph as a high-resolution PNG image.' },
    { id: 'graph_svg', icon: '\u{1F5BC}', title: 'Story Graph (SVG)',        desc: 'Export the story graph as a scalable SVG image.' },
    { id: 'embed',     icon: '\u{1F517}', title: 'Embed Code',               desc: 'HTML embed snippet to paste into blogs, itch.io, or any webpage.',     badge: 'Share' }
  ];

  // ============================================================
  // generateInk — Convert parsed data back to .ink source
  // ============================================================

  function generateInk(parsedData) {
    if (!parsedData) return '';

    var parts = [];

    // --- Header: variable declarations ---
    var variables = parsedData.variables || {};
    var varNames = Object.keys(variables);

    if (varNames.length > 0) {
      // Sort: booleans first, then numbers, then strings
      var bools = [];
      var numbers = [];
      var strings = [];

      varNames.forEach(function (name) {
        var v = variables[name];
        var type = v.type || inferType(v.initial);
        if (type === 'bool') {
          bools.push(name);
        } else if (type === 'number') {
          numbers.push(name);
        } else {
          strings.push(name);
        }
      });

      bools.sort();
      numbers.sort();
      strings.sort();

      var sortedVars = bools.concat(numbers).concat(strings);

      sortedVars.forEach(function (name) {
        var v = variables[name];
        parts.push('VAR ' + name + ' = ' + v.initial);
      });

      parts.push('');
    }

    // --- Start divert ---
    var startKnot = parsedData.startKnot || 'start';
    parts.push('-> ' + startKnot);
    parts.push('');

    // --- Knots ---
    var knots = parsedData.knots || {};
    var knotNames = Object.keys(knots);

    // Sort knots: start first, then alphabetical
    knotNames.sort(function (a, b) {
      if (a === startKnot) return -1;
      if (b === startKnot) return 1;
      return a.localeCompare(b);
    });

    knotNames.forEach(function (name, idx) {
      var knot = knots[name];

      // If knot has rawSource and was not modified, use raw source
      if (knot.rawSource && !modifiedKnots[name]) {
        parts.push(knot.rawSource);
      } else {
        // Regenerate the knot from parsed data
        parts.push(generateKnotSource(name, knot));
      }

      // Blank line between knots (unless last)
      if (idx < knotNames.length - 1) {
        parts.push('');
      }
    });

    currentSource = parts.join('\n');
    return currentSource;
  }

  /**
   * Generate .ink source for a single knot from parsed data.
   */
  function generateKnotSource(name, knot) {
    var lines = [];

    // Knot header
    lines.push('=== ' + name + ' ===');

    // Tags
    var tags = knot.tags || [];
    tags.forEach(function (tag) {
      lines.push('# ' + tag);
    });

    // Content lines — if we have content array, use it directly
    var content = knot.content;
    if (Array.isArray(content)) {
      content.forEach(function (line) {
        lines.push(line);
      });
    } else if (typeof content === 'string') {
      var contentLines = content.split('\n');
      contentLines.forEach(function (line) {
        lines.push(line);
      });
    }

    return lines.join('\n');
  }

  /**
   * Infer variable type from its value string.
   */
  function inferType(val) {
    if (val === 'true' || val === 'false') return 'bool';
    if (String(val).match(/^-?\d+(\.\d+)?$/)) return 'number';
    return 'string';
  }

  // ============================================================
  // getRawSource — get current Ink source
  // ============================================================

  function getRawSource() {
    return (window.editor && window.editor.state && window.editor.state.rawSource) || '';
  }

  function getFileName() {
    return (window.editor && window.editor.state && window.editor.state.fileName) || 'story.ink';
  }

  function getBaseName() {
    var name = getFileName();
    return name.replace(/\.ink$/i, '') || 'story';
  }

  // ============================================================
  // downloadBlob — Generic file download helper
  // ============================================================

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ============================================================
  // Export: .ink source
  // ============================================================

  function exportFile(source, filename, opts) {
    opts = opts || {};
    var out = (!opts.plain && window.tellstoryMetadata) ? window.tellstoryMetadata.append(source) : source;
    var blob = new Blob([out], { type: 'text/plain' });
    downloadBlob(blob, filename || 'story.ink');
  }

  function doExportInk() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }
    exportFile(source, getFileName());
    toast('Exported TellStory Ink with worksheets.');
  }

  function doExportPlainInk() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }
    exportFile(source, getFileName(), { plain: true });
    toast('Exported plain Ink source.');
  }

  // ============================================================
  // Export: Compiled Ink JSON
  // ============================================================

  function doExportJson() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }

    // Ensure entry divert
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = source.substring(0, firstHeader.index) + '-> ' + firstHeader[1] + '\n\n' + source.substring(firstHeader.index);
      }
    }

    try {
      if (!window.inkjs) {
        alert('Ink compiler not loaded. Please wait a moment and try again.');
        return;
      }
      var compiler = new inkjs.Compiler(source);
      var compiled = compiler.Compile();
      var json = compiled.ToJson();
      var blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, getBaseName() + '.json');
      toast('Exported compiled JSON');
    } catch (e) {
      alert('Compile error:\n' + e.message);
    }
  }

  // ============================================================
  // Export: Standalone HTML Game
  // ============================================================

  function doExportHtml() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }
    if (!_cachedInkJs) {
      alert('Ink engine still loading. Please try again in a moment.');
      return;
    }

    // Ensure entry divert
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = source.substring(0, firstHeader.index) + '-> ' + firstHeader[1] + '\n\n' + source.substring(firstHeader.index);
      }
    }

    var storyTitle = getBaseName().replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });

    // Escape source for embedding in JS string
    var escapedSource = source.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/<\/script>/gi, '<\\/script>');

    var html = buildStandaloneHtml(storyTitle, escapedSource);
    var blob = new Blob([html], { type: 'text/html' });
    downloadBlob(blob, getBaseName() + '.html');
    toast('Exported standalone HTML game');
  }

  function buildStandaloneHtml(title, escapedSource) {
    return '<!DOCTYPE html>\n' +
      '<html lang="en"><head><meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      '<title>' + escapeHtml(title) + '</title>\n' +
      '<style>\n' +
      '*, *::before, *::after { box-sizing: border-box; }\n' +
      'body { margin: 0; background: #0d0d1a; color: #e0e0e0; font-family: Georgia, "Times New Roman", serif; }\n' +
      '.container { max-width: 680px; margin: 0 auto; padding: 40px 24px; min-height: 100vh; }\n' +
      'h1 { text-align: center; color: #4A90D9; font-size: 28px; margin-bottom: 32px; letter-spacing: 1px; }\n' +
      '.passage { margin-bottom: 16px; line-height: 1.8; font-size: 17px; animation: fadeIn 0.3s ease; }\n' +
      '.choices { margin-top: 28px; }\n' +
      '.choice { display: block; width: 100%; background: #16213e; border: 1px solid #2a2a4a; color: #e0e0e0; padding: 14px 20px; margin: 8px 0; cursor: pointer; font-size: 16px; font-family: inherit; border-radius: 6px; text-align: left; transition: all 0.2s; }\n' +
      '.choice:hover { background: #1d2d50; border-color: #4A90D9; transform: translateX(4px); }\n' +
      '.end { text-align: center; margin-top: 48px; padding: 24px; border: 1px solid #2a2a4a; border-radius: 8px; }\n' +
      '.end h2 { color: #50C878; margin: 0 0 8px; }\n' +
      '.restart { margin-top: 16px; background: #4A90D9; color: white; border: none; padding: 10px 24px; border-radius: 6px; cursor: pointer; font-size: 14px; font-family: inherit; }\n' +
      '.restart:hover { background: #3a7bc8; }\n' +
      '.error { color: #E74C3C; background: rgba(231,76,60,0.1); padding: 16px; border-radius: 6px; font-family: monospace; font-size: 13px; white-space: pre-wrap; }\n' +
      '.tag { font-size: 12px; color: #5a6278; font-style: italic; margin-bottom: 4px; }\n' +
      '.day-banner { text-align: center; margin: 32px 0 16px; padding: 10px 20px; background: rgba(74,144,217,0.08); border: 1px solid rgba(74,144,217,0.25); border-radius: 6px; color: #4A90D9; font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; }\n' +
      '@keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }\n' +
      '.footer { text-align: center; margin-top: 60px; padding: 16px; font-size: 11px; color: #3a3a5a; border-top: 1px solid #1a1a3a; }\n' +
      '</style></head><body>\n' +
      '<div class="container">\n' +
      '<h1>' + escapeHtml(title) + '</h1>\n' +
      '<div id="content"><p style="color:#5a6278;font-style:italic">Loading story...</p></div>\n' +
      '</div>\n' +
      '<div class="footer">Made with TellStory</div>\n' +
      '<script>' + _cachedInkJs + '<\/script>\n' +
      '<script>\n' +
      'var storyEl = document.getElementById("content");\n' +
      'var story = null;\n' +
      'var inkSource = `' + escapedSource + '`;\n' +
      'try {\n' +
      '  var compiler = new inkjs.Compiler(inkSource);\n' +
      '  var compiled = compiler.Compile();\n' +
      '  story = new inkjs.Story(compiled.ToJson());\n' +
      '  render();\n' +
      '} catch(e) {\n' +
      '  storyEl.innerHTML = "<div class=\\"error\\">Compile error:\\n" + e.message + "</div>";\n' +
      '}\n' +
      'function render() {\n' +
      '  storyEl.innerHTML = "";\n' +
      '  while (story.canContinue) {\n' +
      '    var text = story.Continue();\n' +
      '    var tags = story.currentTags || [];\n' +
      '    for (var t = 0; t < tags.length; t++) {\n' +
      '      var dm = tags[t].match(/^DAY:\\s*(\\d+)$/i);\n' +
      '      if (dm) { var db = document.createElement("div"); db.className = "day-banner"; db.textContent = "Day " + dm[1]; storyEl.appendChild(db); }\n' +
      '    }\n' +
      '    if (text.trim()) {\n' +
      '      var p = document.createElement("div");\n' +
      '      p.className = "passage";\n' +
      '      p.textContent = text;\n' +
      '      storyEl.appendChild(p);\n' +
      '    }\n' +
      '  }\n' +
      '  if (story.currentChoices.length > 0) {\n' +
      '    var cd = document.createElement("div");\n' +
      '    cd.className = "choices";\n' +
      '    story.currentChoices.forEach(function(c, i) {\n' +
      '      var btn = document.createElement("button");\n' +
      '      btn.className = "choice";\n' +
      '      btn.textContent = c.text;\n' +
      '      btn.addEventListener("click", function() { story.ChooseChoiceIndex(i); render(); window.scrollTo({top: 0, behavior: "smooth"}); });\n' +
      '      cd.appendChild(btn);\n' +
      '    });\n' +
      '    storyEl.appendChild(cd);\n' +
      '  } else {\n' +
      '    var ed = document.createElement("div");\n' +
      '    ed.className = "end";\n' +
      '    ed.innerHTML = "<h2>The End</h2><p>Story complete.</p>";\n' +
      '    var rb = document.createElement("button");\n' +
      '    rb.className = "restart";\n' +
      '    rb.textContent = "Restart Story";\n' +
      '    rb.addEventListener("click", function() { story.ResetState(); render(); window.scrollTo({top: 0}); });\n' +
      '    ed.appendChild(rb);\n' +
      '    storyEl.appendChild(ed);\n' +
      '  }\n' +
      '}\n' +
      '<\/script>\n' +
      '</body></html>';
  }

  // ============================================================
  // Export: Standalone HTML Game (Designed)
  // ============================================================

  function doExportHtmlDesigned() {
    var source = getRawSource();
    var parsedData = (window.editor && window.editor.state && window.editor.state.parsedData);
    if (!source || !parsedData) {
      alert('No story loaded.');
      return;
    }
    if (!_cachedInkJs) {
      alert('Ink engine still loading. Please try again in a moment.');
      return;
    }
    if (!window.designerData) {
      alert('Designer not available. Falling back to text export.');
      doExportHtml();
      return;
    }

    toast('Preparing designed export...');

    // Ensure entry divert
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = source.substring(0, firstHeader.index) + '-> ' + firstHeader[1] + '\n\n' + source.substring(firstHeader.index);
      }
    }

    // Build merged scene data for export (generated + overrides applied)
    var sceneFile = window.designerData.getSceneFile();
    var rawScenes = sceneFile.scenes || {};
    var exportScenes = {};
    var rawKnotNames = Object.keys(rawScenes);
    for (var si = 0; si < rawKnotNames.length; si++) {
      var skn = rawKnotNames[si];
      var mergedScene = window.designerData.getScene(skn);
      if (mergedScene) {
        exportScenes[skn] = {
          id: mergedScene.id,
          canvas: mergedScene.canvas || {},
          widgets: mergedScene.widgets || [],
          template: mergedScene.template
        };
      }
    }

    var readiness = validateDesignedExport(parsedData, exportScenes);
    if (readiness.errors.length > 0) {
      alert('Designed export is not ready:\n\n' + readiness.errors.join('\n'));
      return;
    }

    // Collect all #asset: references from the merged scenes
    var assetIds = collectAssetRefs(exportScenes);

    // Resolve assets to data URLs then build HTML
    resolveAssetsToDataUrls(assetIds, function (assetMap) {
      var storyTitle = getBaseName().replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      var escapedSource = source.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/<\/script>/gi, '<\\/script>');

      // Serialize parsedData knot graph for navigation
      var knotGraph = {};
      var pKnots = parsedData.knots || {};
      var pKnotNames = Object.keys(pKnots);
      for (var j = 0; j < pKnotNames.length; j++) {
        var pk = pKnotNames[j];
        knotGraph[pk] = {
          choices: (pKnots[pk].choices || []).map(function (c) { return { text: c.text, target: c.target }; }),
          diverts: pKnots[pk].diverts || [],
          tags: pKnots[pk].tags || []
        };
      }

      var html = buildDesignedHtml(storyTitle, escapedSource, exportScenes, assetMap, knotGraph, parsedData.startKnot || 'start');
      var blob = new Blob([html], { type: 'text/html' });
      downloadBlob(blob, getBaseName() + '-designed.html');
      toast('Exported designed HTML game');
    });
  }

  function validateDesignedExport(parsedData, exportScenes) {
    var result = { errors: [], warnings: [], info: [] };
    var knots = (parsedData && parsedData.knots) || {};
    var knotNames = Object.keys(knots);
    var sceneNames = Object.keys(exportScenes || {});
    var designedCount = 0;

    if (sceneNames.length === 0) {
      result.errors.push('No designed scenes found. Open Designer and generate scenes before exporting a designed game.');
      return result;
    }

    for (var s = 0; s < sceneNames.length; s++) {
      var scene = exportScenes[sceneNames[s]];
      if (scene && scene.widgets && scene.widgets.length > 0) designedCount++;
    }
    if (designedCount === 0) {
      result.errors.push('Designed scenes exist, but none contain widgets.');
    }

    var missingScenes = [];
    var choiceWarnings = [];
    var unsupported = [];
    var optionalExampleWidgets = collectOptionalExampleWidgets(exportScenes);

    for (var i = 0; i < knotNames.length; i++) {
      var knotName = knotNames[i];
      var knot = knots[knotName];
      var type = (knot && (knot.type || knot.classifiedType)) || '';
      var isChapter = type === 'chapter';
      var choices = (knot && knot.choices) || [];
      var sceneForKnot = exportScenes[knotName];

      if (!isChapter && !sceneForKnot) missingScenes.push(knotName);

      if (sceneForKnot && choices.length > 0 && !sceneHasChoiceRenderer(sceneForKnot)) {
        choiceWarnings.push(knotName + ' has choices but no choices/hotspot widget.');
      }

      if (choices.length > 0) {
        for (var c = 0; c < choices.length; c++) {
          if (!choices[c].target) unsupported.push(knotName + ' choice "' + choices[c].text + '" has no static target.');
          if (choices[c].condition) unsupported.push(knotName + ' uses conditional choice routing.');
        }
      }

      if (knot && knot.conditionals && knot.conditionals.length > 0) {
        unsupported.push(knotName + ' contains Ink conditionals; verify Game mode follows the expected route.');
      }
      if (knot && knot.rawSource && (/<-/.test(knot.rawSource) || /->\s*[A-Za-z_][\w.]*\s*\(/.test(knot.rawSource))) {
        unsupported.push(knotName + ' may use tunnels/functions that designed export cannot fully map.');
      }
      if (knot && knot.diverts && knot.diverts.length > 1) {
        unsupported.push(knotName + ' has multiple direct diverts; designed export follows a simplified route model.');
      }
    }

    if (missingScenes.length > 0) {
      result.warnings.push(missingScenes.length + ' knot(s) have no designed scene and will use text fallback: ' + missingScenes.slice(0, 8).join(', ') + (missingScenes.length > 8 ? ', ...' : ''));
    }
    for (var cw = 0; cw < choiceWarnings.length; cw++) result.warnings.push(choiceWarnings[cw]);
    if (unsupported.length > 0) {
      result.warnings.push('Advanced Ink/navigation patterns found. Test the exported game carefully: ' + unsupported.slice(0, 8).join(' | ') + (unsupported.length > 8 ? ' | ...' : ''));
    }
    if (optionalExampleWidgets.length > 0) {
      result.warnings.push('Optional example plugin widgets found. They are not loaded by default, so export may omit them unless you enable the plugin code: ' + optionalExampleWidgets.slice(0, 8).join(', ') + (optionalExampleWidgets.length > 8 ? ', ...' : ''));
    }

    var assetIds = collectAssetRefs(exportScenes);
    var missingAssetRefs = [];
    var remoteAssetRefs = [];
    var pendingRemoteRefs = [];
    var missingRemoteRefs = [];
    for (var a = 0; a < assetIds.length; a++) {
      var assetId = assetIds[a];
      var assetEntry = window.designerData && window.designerData.getAsset ? window.designerData.getAsset(assetId) : null;
      if (!assetEntry) missingAssetRefs.push(assetId);
      if (assetEntry && assetEntry.source === 'assetlibrary') {
        remoteAssetRefs.push(assetId);
        if (assetEntry.assetlibraryPendingSync) pendingRemoteRefs.push(assetId);
        if (!assetEntry.assetlibraryFileUrl && !assetEntry.sourceUrl && !assetEntry.src) missingRemoteRefs.push(assetId);
      }
    }
    if (missingAssetRefs.length > 0) {
      result.warnings.push('Some #asset references are not registered in scene data and may export blank unless they exist in IndexedDB: ' + missingAssetRefs.slice(0, 8).join(', ') + (missingAssetRefs.length > 8 ? ', ...' : ''));
    }
    if (remoteAssetRefs.length > 0) {
      result.warnings.push('Remote AssetLibrary references may not embed into single-file HTML unless cached locally: ' + remoteAssetRefs.slice(0, 8).join(', '));
    }
    if (pendingRemoteRefs.length > 0) {
      result.warnings.push('Some linked Asset Library usage references are pending sync: ' + pendingRemoteRefs.slice(0, 8).join(', '));
    }
    if (missingRemoteRefs.length > 0) {
      result.warnings.push('Some linked Asset Library assets are missing file URLs and may render blank: ' + missingRemoteRefs.slice(0, 8).join(', '));
    }

    result.info.push(designedCount + ' designed scene(s)');
    result.info.push(assetIds.length + ' asset reference(s)');
    return result;
  }

  function collectOptionalExampleWidgets(exportScenes) {
    var labels = {
      'stats-hud': 'Stats HUD',
      'phone-inbox': 'Phone Inbox',
      'screecher-feed': 'Social Feed'
    };
    var found = {};
    var sceneNames = Object.keys(exportScenes || {});
    for (var s = 0; s < sceneNames.length; s++) {
      var scene = exportScenes[sceneNames[s]];
      var widgets = (scene && scene.widgets) || [];
      for (var w = 0; w < widgets.length; w++) {
        var type = widgets[w] && widgets[w].type;
        if (labels[type]) found[labels[type] + ' in ' + sceneNames[s]] = true;
      }
    }
    return Object.keys(found);
  }

  function sceneHasChoiceRenderer(scene) {
    var widgets = (scene && scene.widgets) || [];
    for (var i = 0; i < widgets.length; i++) {
      if (!widgets[i]) continue;
      if (widgets[i].type === 'choices') return true;
      if (widgets[i].type === 'hotspot' && widgets[i].binding && widgets[i].binding.source === 'choice') return true;
    }
    return false;
  }

  function showDesignedExportReadiness() {
    var parsedData = (window.editor && window.editor.state && window.editor.state.parsedData);
    if (!parsedData || !window.designerData) {
      hideExportModal();
      doExportHtmlDesigned();
      return;
    }

    var sceneFile = window.designerData.getSceneFile();
    var rawScenes = (sceneFile && sceneFile.scenes) || {};
    var exportScenes = {};
    var names = Object.keys(rawScenes);
    for (var i = 0; i < names.length; i++) {
      var scene = window.designerData.getScene(names[i]);
      if (scene) {
        exportScenes[names[i]] = {
          id: scene.id,
          canvas: scene.canvas || {},
          widgets: scene.widgets || [],
          template: scene.template
        };
      }
    }

    var readiness = validateDesignedExport(parsedData, exportScenes);
    var grid = document.getElementById('export-grid');
    if (!grid) {
      hideExportModal();
      doExportHtmlDesigned();
      return;
    }

    var html = '<div class="export-readiness">';
    html += '<div class="export-readiness-header">';
    html += '<div><div class="export-readiness-kicker">Designed HTML Game</div><h4>Export Readiness</h4></div>';
    html += '<span class="export-readiness-status ' + (readiness.errors.length ? 'is-blocked' : readiness.warnings.length ? 'has-warnings' : 'is-ready') + '">' +
      (readiness.errors.length ? 'Blocked' : readiness.warnings.length ? 'Warnings' : 'Ready') + '</span>';
    html += '</div>';

    if (readiness.info.length) {
      html += '<div class="export-readiness-info">';
      for (var info = 0; info < readiness.info.length; info++) html += '<span>' + escapeHtml(readiness.info[info]) + '</span>';
      html += '</div>';
    }

    html += renderReadinessList('Errors', readiness.errors, 'error');
    html += renderReadinessList('Warnings', readiness.warnings, 'warning');
    if (!readiness.errors.length && !readiness.warnings.length) {
      html += '<p class="export-readiness-empty">No readiness issues found. Still play-test the downloaded file before publishing.</p>';
    }

    html += '<div class="export-readiness-actions">';
    html += '<button class="btn btn-secondary" id="export-readiness-back">Back</button>';
    if (readiness.errors.length) {
      html += '<button class="btn btn-primary" disabled>Fix errors to export</button>';
    } else {
      html += '<button class="btn btn-accent" id="export-readiness-continue">' + (readiness.warnings.length ? 'Export Anyway' : 'Export Designed Game') + '</button>';
    }
    html += '</div></div>';
    grid.innerHTML = html;

    var backBtn = document.getElementById('export-readiness-back');
    if (backBtn) backBtn.addEventListener('click', renderExportGrid);
    var continueBtn = document.getElementById('export-readiness-continue');
    if (continueBtn) continueBtn.addEventListener('click', function () {
      hideExportModal();
      doExportHtmlDesigned();
    });
  }

  function renderReadinessList(title, items, kind) {
    if (!items || !items.length) return '';
    var html = '<div class="export-readiness-section export-readiness-' + kind + '">';
    html += '<h5>' + escapeHtml(title) + '</h5><ul>';
    for (var i = 0; i < items.length; i++) {
      html += '<li>' + escapeHtml(items[i]) + '</li>';
    }
    html += '</ul></div>';
    return html;
  }

  /**
   * Collect all #asset: references from scene data.
   */
  function collectAssetRefs(scenes) {
    var refs = {};
    var knotNames = Object.keys(scenes);
    for (var i = 0; i < knotNames.length; i++) {
      var scene = scenes[knotNames[i]];
      if (!scene) continue;

      // Canvas background
      if (scene.canvas && scene.canvas.background && scene.canvas.background.indexOf('#asset:') === 0) {
        refs[scene.canvas.background.substring(7)] = true;
      }

      // Background layers
      if (scene.canvas && scene.canvas.backgroundLayers) {
        for (var bl = 0; bl < scene.canvas.backgroundLayers.length; bl++) {
          var layerSrc = scene.canvas.backgroundLayers[bl].src;
          if (layerSrc && layerSrc.indexOf('#asset:') === 0) {
            refs[layerSrc.substring(7)] = true;
          }
        }
      }

      // Widgets
      var widgets = scene.widgets || [];
      for (var w = 0; w < widgets.length; w++) {
        var widget = widgets[w];
        // Props assetRef
        if (widget.props && widget.props.assetRef && widget.props.assetRef.indexOf('#asset:') === 0) {
          refs[widget.props.assetRef.substring(7)] = true;
        }
        // Style backgroundImage
        if (widget.style && widget.style.backgroundImage) {
          var bgMatch = widget.style.backgroundImage.match(/#asset:([^)'"]+)/);
          if (bgMatch) refs[bgMatch[1]] = true;
        }
      }

      // Check generated content too
      if (scene.generated && scene.generated.contentSnapshot) {
        var genWidgets = scene.generated.contentSnapshot.widgets || [];
        for (var gw = 0; gw < genWidgets.length; gw++) {
          var gWidget = genWidgets[gw];
          if (gWidget.props && gWidget.props.assetRef && gWidget.props.assetRef.indexOf('#asset:') === 0) {
            refs[gWidget.props.assetRef.substring(7)] = true;
          }
        }
      }
    }
    return Object.keys(refs);
  }

  /**
   * Resolve asset IDs to data URLs via assetStore.
   */
  function resolveAssetsToDataUrls(assetIds, callback) {
    var assetMap = {};
    if (!assetIds.length || !window.assetStore) {
      callback(assetMap);
      return;
    }

    window.assetStore.exportBundle(assetIds, function (err, bundle) {
      if (err || !bundle || !bundle.assets) {
        callback(assetMap);
        return;
      }
      for (var i = 0; i < bundle.assets.length; i++) {
        var entry = bundle.assets[i];
        if (entry.meta && entry.data) {
          assetMap[entry.meta.id] = entry.data;
        }
      }
      callback(assetMap);
    });
  }

  /**
   * Build the full designed HTML game.
   */
  function buildDesignedHtml(title, escapedSource, scenes, assetMap, knotGraph, startKnot) {
    var scenesJson = JSON.stringify(scenes).replace(/<\/script>/gi, '<\\/script>');
    var assetMapJson = JSON.stringify(assetMap).replace(/<\/script>/gi, '<\\/script>');
    var knotGraphJson = JSON.stringify(knotGraph).replace(/<\/script>/gi, '<\\/script>');

    return '<!DOCTYPE html>\n' +
      '<html lang="en"><head><meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      '<title>' + escapeHtml(title) + '</title>\n' +
      '<style>\n' +
      designerCssForExport() +
      '</style></head><body>\n' +
      '<div id="game-container">\n' +
      '<div id="scene-canvas" class="ds-scene-container"></div>\n' +
      '</div>\n' +
      '<div class="footer">Made with TellStory</div>\n' +
      '<script>' + _cachedInkJs + '<\/script>\n' +
      '<script>\n' +
      'var scenes = ' + scenesJson + ';\n' +
      'var assetMap = ' + assetMapJson + ';\n' +
      'var knotGraph = ' + knotGraphJson + ';\n' +
      'var startKnot = "' + startKnot + '";\n' +
      'var inkSource = `' + escapedSource + '`;\n' +
      'var story = null;\n' +
      'var currentKnot = null;\n' +
      'var canvas = document.getElementById("scene-canvas");\n' +
      '\n' +
      miniRendererJs() +
      '\n' +
      '// --- Plugin export renderers ---\n' +
      getPluginExportCode() +
      '\n' +
      '// --- Fit canvas to viewport at 16:9 ---\n' +
      'function resizeCanvas() {\n' +
      '  var container = document.getElementById("game-container");\n' +
      '  var vw = container.clientWidth;\n' +
      '  var vh = container.clientHeight;\n' +
      '  var targetW, targetH;\n' +
      '  if (vw / vh > 16 / 9) {\n' +
      '    targetH = vh;\n' +
      '    targetW = Math.round(vh * 16 / 9);\n' +
      '  } else {\n' +
      '    targetW = vw;\n' +
      '    targetH = Math.round(vw * 9 / 16);\n' +
      '  }\n' +
      '  canvas.style.width = targetW + "px";\n' +
      '  canvas.style.height = targetH + "px";\n' +
      '}\n' +
      'resizeCanvas();\n' +
      'window.addEventListener("resize", resizeCanvas);\n' +
      '\n' +
      '// --- Init ---\n' +
      'try {\n' +
      '  var compiler = new inkjs.Compiler(inkSource);\n' +
      '  var compiled = compiler.Compile();\n' +
      '  story = new inkjs.Story(compiled.ToJson());\n' +
      '  currentKnot = resolveStartKnot(startKnot);\n' +
      '  renderCurrentKnot();\n' +
      '} catch(e) {\n' +
      '  canvas.innerHTML = "<div style=\\"color:#E74C3C;padding:24px;font-family:monospace\\">Compile error: " + e.message + "</div>";\n' +
      '}\n' +
      '<\/script>\n' +
      '</body></html>';
  }

  /**
   * CSS subset for designed export — playback-relevant styles only.
   */
  function designerCssForExport() {
    return '*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }\n' +
      'body { margin: 0; background: #0a0a1a; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }\n' +
      '#game-container { flex: 1; display: flex; align-items: center; justify-content: center; }\n' +
      '.ds-scene-container { position: relative; overflow: hidden; background: #1a1a2e; color: #e0e0e0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }\n' +
      '.ds-widget { position: absolute; box-sizing: border-box; transition: opacity 0.3s ease; }\n' +
      '.ds-widget.ds-visible { opacity: 1; }\n' +
      '.ds-narration-text { line-height: 1.7; word-wrap: break-word; white-space: pre-wrap; }\n' +
      '.ds-widget-narration { overflow-y: auto; }\n' +
      '.ds-widget-narration::-webkit-scrollbar { width: 4px; }\n' +
      '.ds-widget-narration::-webkit-scrollbar-track { background: transparent; }\n' +
      '.ds-widget-narration::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 2px; }\n' +
      '.ds-choices-vertical { display: flex; flex-direction: column; gap: 8px; }\n' +
      '.ds-choices-horizontal { display: flex; flex-direction: row; gap: 8px; flex-wrap: wrap; }\n' +
      '.ds-choices-radial { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }\n' +
      '.ds-choices-center { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; }\n' +
      '.ds-choice-btn { display: block; width: 100%; text-align: left; cursor: pointer; color: inherit; font-family: inherit; font-size: inherit; line-height: 1.5; transition: background-color 0.15s, border-color 0.15s, transform 0.1s, box-shadow 0.15s; background: rgba(22,33,62,0.9); border: 1px solid rgba(74,144,217,0.4); border-radius: 6px; padding: 10px 16px; }\n' +
      '.ds-choice-btn:hover { filter: brightness(1.25); transform: translateY(-1px); box-shadow: 0 2px 8px rgba(0,0,0,0.3); }\n' +
      '.ds-choice-btn:active { transform: translateY(0); filter: brightness(0.95); }\n' +
      '.ds-sprite-img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }\n' +
      '.ds-image-fill { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }\n' +
      '.ds-hotspot { cursor: pointer; transition: background-color 0.15s, border-color 0.15s; }\n' +
      '.ds-widget-shape { position: relative; overflow: visible; }\n' +
      '.ds-shape-img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; }\n' +
      '.ds-shape-text { position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; text-align: center; z-index: 1; pointer-events: none; }\n' +
      '.ds-widget-frame { overflow: hidden; }\n' +
      '.ds-frame-overlay-text { position: absolute; bottom: 0; left: 0; right: 0; padding: 8px 12px; background: rgba(0,0,0,0.65); color: #fff; font-size: 13px; line-height: 1.4; backdrop-filter: blur(4px); }\n' +
      '.ds-widget-zone { box-sizing: border-box; overflow: visible; }\n' +
      '.ds-zone-inner { display: flex; width: 100%; height: 100%; box-sizing: border-box; position: relative; }\n' +
      '.ds-zone-child { position: relative !important; left: auto !important; top: auto !important; width: auto !important; height: auto !important; }\n' +
      '.ds-bg-layer { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; }\n' +
      '.ds-fallback-scene { padding: 24px; color: #e0e0e0; max-width: 700px; margin: 0 auto; font-family: "Segoe UI", sans-serif; line-height: 1.7; }\n' +
      '.ds-fallback-para { margin: 0 0 12px; }\n' +
      '.ds-fallback-choice-btn { display: block; width: 100%; padding: 10px 16px; margin: 6px 0; background: rgba(22,33,62,0.9); border: 1px solid rgba(74,144,217,0.4); border-radius: 6px; color: #e0e0e0; cursor: pointer; text-align: left; font-size: 14px; transition: background 0.15s, border-color 0.15s; }\n' +
      '.ds-fallback-choice-btn:hover { background: rgba(74,144,217,0.2); border-color: rgba(74,144,217,0.7); }\n' +
      '.end-screen { position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(0,0,0,0.8); }\n' +
      '.end-screen h2 { color: #50C878; margin-bottom: 8px; }\n' +
      '.end-screen p { color: #8892a8; margin-bottom: 20px; }\n' +
      '.restart-btn { background: #4A90D9; color: white; border: none; padding: 10px 24px; border-radius: 6px; cursor: pointer; font-size: 14px; font-family: inherit; }\n' +
      '.restart-btn:hover { background: #3a7bc8; }\n' +
      '.footer { position: fixed; bottom: 4px; right: 8px; font-size: 10px; color: #2a2a4a; pointer-events: none; }\n' +
      '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }\n';
  }

  /**
   * Minimal renderer JavaScript for designed export.
   * Handles: narration, choices, sprite, image, textbox, hotspot, shape, zone.
   */
  function getPluginExportCode() {
    if (window.designerPlugins && window.designerPlugins.getExportRenderers) {
      return window.designerPlugins.getExportRenderers();
    }
    return '';
  }

  function miniRendererJs() {
    return '' +
      'function resolveAsset(ref) {\n' +
      '  if (!ref) return "";\n' +
      '  if (ref.indexOf("#asset:") === 0) {\n' +
      '    var id = ref.substring(7);\n' +
      '    return assetMap[id] || "";\n' +
      '  }\n' +
      '  return ref;\n' +
      '}\n' +
      '\n' +
      'function collectContent() {\n' +
      '  var paragraphs = [];\n' +
      '  var choices = [];\n' +
      '  var tags = [];\n' +
      '  while (story.canContinue) {\n' +
      '    var text = story.Continue();\n' +
      '    if (text.trim()) paragraphs.push(text.trim());\n' +
      '    var ct = story.currentTags || [];\n' +
      '    for (var t = 0; t < ct.length; t++) tags.push(ct[t]);\n' +
      '  }\n' +
      '  for (var i = 0; i < story.currentChoices.length; i++) {\n' +
      '    choices.push({ text: story.currentChoices[i].text, index: i });\n' +
      '  }\n' +
      '  return { paragraphs: paragraphs, choices: choices, tags: tags };\n' +
      '}\n' +
      '\n' +
      'function resolveStartKnot(knot) {\n' +
      '  var visited = {};\n' +
      '  while (knot && knotGraph[knot] && !visited[knot]) {\n' +
      '    visited[knot] = true;\n' +
      '    var kg = knotGraph[knot];\n' +
      '    // If knot has choices or a scene, stop here\n' +
      '    if (kg.choices && kg.choices.length > 0) break;\n' +
      '    if (scenes[knot] && scenes[knot].widgets && scenes[knot].widgets.length > 0) break;\n' +
      '    // Follow single diverts (chapters, transitions)\n' +
      '    if (kg.diverts && kg.diverts.length === 1) { knot = kg.diverts[0]; }\n' +
      '    else break;\n' +
      '  }\n' +
      '  return knot;\n' +
      '}\n' +
      '\n' +
      'function resolveNextKnot(choiceIndex) {\n' +
      '  if (choiceIndex == null) return startKnot;\n' +
      '  var kg = knotGraph[currentKnot];\n' +
      '  if (kg && kg.choices && kg.choices[choiceIndex]) {\n' +
      '    var target = kg.choices[choiceIndex].target;\n' +
      '    // Follow single-divert knots (chapters, transitions)\n' +
      '    var visited = {};\n' +
      '    while (target && knotGraph[target] && !visited[target]) {\n' +
      '      visited[target] = true;\n' +
      '      var tKnot = knotGraph[target];\n' +
      '      if (tKnot.choices && tKnot.choices.length > 0) break;\n' +
      '      if (tKnot.diverts && tKnot.diverts.length === 1) { target = tKnot.diverts[0]; }\n' +
      '      else break;\n' +
      '    }\n' +
      '    return target;\n' +
      '  }\n' +
      '  return null;\n' +
      '}\n' +
      '\n' +
      'function renderCurrentKnot() {\n' +
      '  var content = collectContent();\n' +
      '  var scene = scenes[currentKnot];\n' +
      '  canvas.innerHTML = "";\n' +
      '  canvas.style.backgroundImage = "";\n' +
      '  canvas.style.backgroundColor = "#1a1a2e";\n' +
      '  canvas.style.background = "";\n' +
      '  canvas.style.fontFamily = "";\n' +
      '  canvas.style.fontSize = "";\n' +
      '  canvas.style.color = "#e0e0e0";\n' +
      '  canvas.style.animation = "fadeIn 0.4s ease";\n' +
      '\n' +
      '  if (!story.canContinue && content.choices.length === 0 && content.paragraphs.length === 0) {\n' +
      '    canvas.innerHTML = \'<div class="end-screen"><h2>The End</h2><p>Story complete.</p><button class="restart-btn" onclick="story.ResetState();currentKnot=startKnot;renderCurrentKnot()">Restart</button></div>\';\n' +
      '    return;\n' +
      '  }\n' +
      '\n' +
      '  if (scene) {\n' +
      '    renderDesignedScene(scene, content);\n' +
      '  } else {\n' +
      '    renderFallback(content);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderDesignedScene(scene, content) {\n' +
      '  // Background\n' +
      '  var bg = scene.canvas && scene.canvas.background || "#1a1a2e";\n' +
      '  if (bg.indexOf("#asset:") === 0) {\n' +
      '    var bgUrl = resolveAsset(bg);\n' +
      '    if (bgUrl) {\n' +
      '      canvas.style.backgroundImage = "url(" + bgUrl + ")";\n' +
      '      canvas.style.backgroundSize = scene.canvas.backgroundFit || "cover";\n' +
      '      canvas.style.backgroundPosition = "center";\n' +
      '      canvas.style.backgroundColor = "#1a1a2e";\n' +
      '    } else {\n' +
      '      canvas.style.background = "#1a1a2e";\n' +
      '    }\n' +
      '  } else {\n' +
      '    canvas.style.background = bg;\n' +
      '  }\n' +
      '\n' +
      '  // Background layers\n' +
      '  if (scene.canvas && scene.canvas.backgroundLayers) {\n' +
      '    for (var bl = 0; bl < scene.canvas.backgroundLayers.length; bl++) {\n' +
      '      var layer = scene.canvas.backgroundLayers[bl];\n' +
      '      var layerUrl = resolveAsset(layer.src);\n' +
      '      if (layerUrl) {\n' +
      '        var layerEl = document.createElement("div");\n' +
      '        layerEl.className = "ds-bg-layer";\n' +
      '        layerEl.style.backgroundImage = "url(" + layerUrl + ")";\n' +
      '        layerEl.style.backgroundSize = layer.fit || "cover";\n' +
      '        layerEl.style.backgroundPosition = "center";\n' +
      '        layerEl.style.opacity = layer.opacity != null ? layer.opacity : 1;\n' +
      '        canvas.appendChild(layerEl);\n' +
      '      }\n' +
      '    }\n' +
      '  }\n' +
      '\n' +
      '  // Scene-level typography\n' +
      '  var typo = (scene.canvas && scene.canvas.typography) || {};\n' +
      '  if (typo.fontFamily) canvas.style.fontFamily = typo.fontFamily;\n' +
      '  if (typo.fontSize) canvas.style.fontSize = typo.fontSize + "px";\n' +
      '  if (typo.color) canvas.style.color = typo.color;\n' +
      '\n' +
      '  // Sort widgets by zIndex, separate root vs zone children\n' +
      '  var widgets = (scene.widgets || []).slice();\n' +
      '  var rootWidgets = widgets.filter(function(w) { return !w.parentId && w.visible !== false; });\n' +
      '  rootWidgets.sort(function(a, b) { return (a.zIndex || 0) - (b.zIndex || 0); });\n' +
      '\n' +
      '  for (var i = 0; i < rootWidgets.length; i++) {\n' +
      '    renderWidget(rootWidgets[i], content, canvas, widgets);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderWidget(widget, content, container, allWidgets) {\n' +
      '  var el = document.createElement("div");\n' +
      '  el.className = "ds-widget ds-widget-" + widget.type + " ds-visible";\n' +
      '  el.style.left = widget.rect.x + "%";\n' +
      '  el.style.top = widget.rect.y + "%";\n' +
      '  el.style.width = widget.rect.w + "%";\n' +
      '  el.style.height = widget.rect.h + "%";\n' +
      '  if (widget.zIndex) el.style.zIndex = widget.zIndex;\n' +
      '  applyStyle(el, widget.style);\n' +
      '\n' +
      '  switch (widget.type) {\n' +
      '    case "narration": renderNarration(el, widget, content); break;\n' +
      '    case "choices": renderChoices(el, widget, content); break;\n' +
      '    case "sprite": renderSprite(el, widget); break;\n' +
      '    case "image": renderImage(el, widget); break;\n' +
      '    case "textbox": renderTextbox(el, widget, content); break;\n' +
      '    case "hotspot": renderHotspot(el, widget, content); break;\n' +
      '    case "shape": renderShape(el, widget); break;\n' +
      '    case "variable-display": renderVariable(el, widget); break;\n' +
      '    case "zone": renderZone(el, widget, content, allWidgets); break;\n' +
      '    case "media": renderMedia(el, widget); break;\n' +
      '    case "stats-hud": if (typeof renderStatsHud === "function") renderStatsHud(el, widget, content, story); break;\n' +
      '  }\n' +
      '\n' +
      '  container.appendChild(el);\n' +
      '}\n' +
      '\n' +
      'function applyStyle(el, style) {\n' +
      '  if (!style) return;\n' +
      '  var map = {\n' +
      '    backgroundColor: "backgroundColor", borderRadius: "borderRadius",\n' +
      '    border: "border", opacity: "opacity", fontFamily: "fontFamily",\n' +
      '    fontSize: "fontSize", color: "color", padding: "padding",\n' +
      '    boxShadow: "boxShadow", textAlign: "textAlign", textShadow: "textShadow",\n' +
      '    lineHeight: "lineHeight", letterSpacing: "letterSpacing",\n' +
      '    fontWeight: "fontWeight", textTransform: "textTransform",\n' +
      '    filter: "filter", backdropFilter: "backdropFilter",\n' +
      '    mixBlendMode: "mixBlendMode", clipPath: "clipPath", transform: "transform"\n' +
      '  };\n' +
      '  var keys = Object.keys(map);\n' +
      '  for (var i = 0; i < keys.length; i++) {\n' +
      '    if (style[keys[i]] != null && style[keys[i]] !== "") {\n' +
      '      el.style[map[keys[i]]] = style[keys[i]];\n' +
      '    }\n' +
      '  }\n' +
      '  // Background image\n' +
      '  if (style.backgroundImage) {\n' +
      '    var bgImg = style.backgroundImage;\n' +
      '    var assetMatch = bgImg.match(/#asset:([^)\\x27\\x22]+)/);\n' +
      '    if (assetMatch) bgImg = bgImg.replace("#asset:" + assetMatch[1], resolveAsset("#asset:" + assetMatch[1]));\n' +
      '    el.style.backgroundImage = bgImg;\n' +
      '    if (style.backgroundSize) el.style.backgroundSize = style.backgroundSize;\n' +
      '    if (style.backgroundPosition) el.style.backgroundPosition = style.backgroundPosition;\n' +
      '  }\n' +
      '  // Individual borders\n' +
      '  if (style.borderTop) el.style.borderTop = style.borderTop;\n' +
      '  if (style.borderRight) el.style.borderRight = style.borderRight;\n' +
      '  if (style.borderBottom) el.style.borderBottom = style.borderBottom;\n' +
      '  if (style.borderLeft) el.style.borderLeft = style.borderLeft;\n' +
      '}\n' +
      '\n' +
      'function escText(s) {\n' +
      '  var d = document.createElement("div"); d.textContent = s; return d.innerHTML;\n' +
      '}\n' +
      'function renderNarration(el, widget, content) {\n' +
      '  var b = widget.binding || {};\n' +
      '  var paras = content.paragraphs || [];\n' +
      '  var html = "";\n' +
      '  if (b.paragraphRange) {\n' +
      '    var start = b.paragraphRange[0] || 0;\n' +
      '    var end = b.paragraphRange[1];\n' +
      '    if (end === -1 || end == null) end = paras.length;\n' +
      '    html = paras.slice(start, end).map(escText).join("<br><br>");\n' +
      '  } else if (b.paragraphIndex != null) {\n' +
      '    html = escText(paras[b.paragraphIndex] || "");\n' +
      '  } else {\n' +
      '    html = paras.map(escText).join("<br><br>");\n' +
      '  }\n' +
      '  el.innerHTML = \'<div class="ds-narration-text">\' + html + \'</div>\';\n' +
      '  el.style.overflowY = "auto";\n' +
      '  el.style.overflowX = "hidden";\n' +
      '}\n' +
      '\n' +
      'function renderChoices(el, widget, content) {\n' +
      '  var layout = (widget.props && widget.props.layout) || "vertical";\n' +
      '  var layoutClass = "ds-choices-" + layout;\n' +
      '  el.classList.add(layoutClass);\n' +
      '  var choices = content.choices || [];\n' +
      '  for (var i = 0; i < choices.length; i++) {\n' +
      '    var btn = document.createElement("button");\n' +
      '    btn.className = "ds-choice-btn";\n' +
      '    btn.textContent = choices[i].text;\n' +
      '    btn.setAttribute("data-choice-index", choices[i].index);\n' +
      '    applyStyle(btn, widget.props && widget.props.buttonStyle);\n' +
      '    (function(idx) {\n' +
      '      btn.addEventListener("click", function() {\n' +
      '        story.ChooseChoiceIndex(idx);\n' +
      '        var nextKnot = resolveNextKnot(idx);\n' +
      '        if (nextKnot) currentKnot = nextKnot;\n' +
      '        renderCurrentKnot();\n' +
      '      });\n' +
      '    })(choices[i].index);\n' +
      '    el.appendChild(btn);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderSprite(el, widget) {\n' +
      '  var src = "";\n' +
      '  if (widget.props && widget.props.assetRef) {\n' +
      '    src = resolveAsset(widget.props.assetRef);\n' +
      '  }\n' +
      '  if (src) {\n' +
      '    var img = document.createElement("img");\n' +
      '    img.className = "ds-sprite-img";\n' +
      '    img.src = src;\n' +
      '    if (widget.props && widget.props.flipX) img.style.transform = "scaleX(-1)";\n' +
      '    el.appendChild(img);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderImage(el, widget) {\n' +
      '  var src = "";\n' +
      '  if (widget.props && widget.props.assetRef) {\n' +
      '    src = resolveAsset(widget.props.assetRef);\n' +
      '  }\n' +
      '  if (src) {\n' +
      '    var img = document.createElement("img");\n' +
      '    img.className = "ds-image-fill";\n' +
      '    img.src = src;\n' +
      '    if (widget.props && widget.props.fit) img.style.objectFit = widget.props.fit;\n' +
      '    el.appendChild(img);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderTextbox(el, widget, content) {\n' +
      '  var text = (widget.props && widget.props.text) || "";\n' +
      '  var b = widget.binding || {};\n' +
      '  if (b.source === "passage" && b.paragraphIndex != null) {\n' +
      '    text = (content.paragraphs || [])[b.paragraphIndex] || text;\n' +
      '  }\n' +
      '  var prefix = (widget.props && widget.props.prefix) || "";\n' +
      '  var suffix = (widget.props && widget.props.suffix) || "";\n' +
      '  el.textContent = prefix + text + suffix;\n' +
      '}\n' +
      '\n' +
      'function renderHotspot(el, widget, content) {\n' +
      '  el.classList.add("ds-hotspot");\n' +
      '  el.style.background = "transparent";\n' +
      '  var b = widget.binding || {};\n' +
      '  if (b.choiceIndex != null) {\n' +
      '    el.style.cursor = "pointer";\n' +
      '    (function(idx) {\n' +
      '      el.addEventListener("click", function() {\n' +
      '        story.ChooseChoiceIndex(idx);\n' +
      '        var nextKnot = resolveNextKnot(idx);\n' +
      '        if (nextKnot) currentKnot = nextKnot;\n' +
      '        renderCurrentKnot();\n' +
      '      });\n' +
      '    })(b.choiceIndex);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderShape(el, widget) {\n' +
      '  var p = widget.props || {};\n' +
      '  if (p.fill) el.style.backgroundColor = p.fill;\n' +
      '  if (p.stroke) el.style.border = "2px solid " + p.stroke;\n' +
      '  if (p.rotation) el.style.transform = "rotate(" + p.rotation + "deg)";\n' +
      '  if (p.clipPath || widget.style && widget.style.clipPath) {\n' +
      '    el.style.clipPath = p.clipPath || widget.style.clipPath;\n' +
      '  }\n' +
      '  if (p.assetRef) {\n' +
      '    var src = resolveAsset(p.assetRef);\n' +
      '    if (src) {\n' +
      '      var img = document.createElement("img");\n' +
      '      img.className = "ds-shape-img";\n' +
      '      img.src = src;\n' +
      '      img.style.objectFit = "cover";\n' +
      '      el.appendChild(img);\n' +
      '    }\n' +
      '  }\n' +
      '  if (p.text) {\n' +
      '    var textEl = document.createElement("div");\n' +
      '    textEl.className = "ds-shape-text";\n' +
      '    textEl.textContent = p.text;\n' +
      '    el.appendChild(textEl);\n' +
      '  }\n' +
      '}\n' +
      '\n' +
      'function renderVariable(el, widget) {\n' +
      '  var varName = widget.binding && widget.binding.variableName;\n' +
      '  var val = "";\n' +
      '  if (varName && story.variablesState) {\n' +
      '    try { val = story.variablesState[varName]; } catch(e) {}\n' +
      '  }\n' +
      '  var prefix = (widget.props && widget.props.prefix) || "";\n' +
      '  var suffix = (widget.props && widget.props.suffix) || "";\n' +
      '  el.textContent = prefix + (val != null ? val : "") + suffix;\n' +
      '}\n' +
      '\n' +
      'function renderZone(el, widget, content, allWidgets) {\n' +
      '  var layout = widget.layout || {};\n' +
      '  var inner = document.createElement("div");\n' +
      '  inner.className = "ds-zone-inner";\n' +
      '  var dir = layout.direction || "column";\n' +
      '  if (dir === "grid") {\n' +
      '    inner.style.display = "grid";\n' +
      '    inner.style.gridTemplateColumns = "repeat(" + (layout.columns || 2) + ", 1fr)";\n' +
      '  } else {\n' +
      '    inner.style.display = "flex";\n' +
      '    inner.style.flexDirection = dir;\n' +
      '  }\n' +
      '  if (layout.gap != null) inner.style.gap = layout.gap + "%";\n' +
      '  if (layout.align) inner.style.alignItems = layout.align;\n' +
      '\n' +
      '  // Find children sorted by order\n' +
      '  var children = allWidgets.filter(function(w) { return w.parentId === widget.id && w.visible !== false; });\n' +
      '  children.sort(function(a, b) { return (a.order || 0) - (b.order || 0); });\n' +
      '  for (var c = 0; c < children.length; c++) {\n' +
      '    var childEl = document.createElement("div");\n' +
      '    childEl.className = "ds-widget ds-widget-" + children[c].type + " ds-zone-child ds-visible";\n' +
      '    if (dir === "column") childEl.style.flexBasis = children[c].rect.h + "%";\n' +
      '    else if (dir === "row") childEl.style.flexBasis = children[c].rect.w + "%";\n' +
      '    childEl.style.flexGrow = "1";\n' +
      '    childEl.style.minHeight = "0";\n' +
      '    childEl.style.minWidth = "0";\n' +
      '    applyStyle(childEl, children[c].style);\n' +
      '    switch (children[c].type) {\n' +
      '      case "narration": renderNarration(childEl, children[c], content); break;\n' +
      '      case "choices": renderChoices(childEl, children[c], content); break;\n' +
      '      case "sprite": renderSprite(childEl, children[c]); break;\n' +
      '      case "image": renderImage(childEl, children[c]); break;\n' +
      '      case "textbox": renderTextbox(childEl, children[c], content); break;\n' +
      '      case "shape": renderShape(childEl, children[c]); break;\n' +
      '      case "variable-display": renderVariable(childEl, children[c]); break;\n' +
      '    }\n' +
      '    inner.appendChild(childEl);\n' +
      '  }\n' +
      '  el.appendChild(inner);\n' +
      '}\n' +
      '\n' +
      'function renderMedia(el, widget) {\n' +
      '  var p = widget.props || {};\n' +
      '  var src = resolveAsset(p.assetRef);\n' +
      '  if (!src) return;\n' +
      '  var isVideo = /\\.(mp4|webm|ogg|mov)$/i.test(p.assetRef || "");\n' +
      '  var media;\n' +
      '  if (isVideo) {\n' +
      '    media = document.createElement("video");\n' +
      '    media.style.width = "100%";\n' +
      '    media.style.height = "100%";\n' +
      '    media.style.objectFit = "cover";\n' +
      '  } else {\n' +
      '    media = document.createElement("audio");\n' +
      '  }\n' +
      '  media.src = src;\n' +
      '  if (p.controls) media.controls = true;\n' +
      '  if (p.loop) media.loop = true;\n' +
      '  if (p.autoplay) { media.autoplay = true; media.muted = true; }\n' +
      '  el.appendChild(media);\n' +
      '}\n' +
      '\n' +
      'function renderFallback(content) {\n' +
      '  var wrap = document.createElement("div");\n' +
      '  wrap.className = "ds-fallback-scene";\n' +
      '  for (var i = 0; i < content.paragraphs.length; i++) {\n' +
      '    var p = document.createElement("p");\n' +
      '    p.className = "ds-fallback-para";\n' +
      '    p.textContent = content.paragraphs[i];\n' +
      '    wrap.appendChild(p);\n' +
      '  }\n' +
      '  for (var c = 0; c < content.choices.length; c++) {\n' +
      '    var btn = document.createElement("button");\n' +
      '    btn.className = "ds-fallback-choice-btn";\n' +
      '    btn.textContent = content.choices[c].text;\n' +
      '    (function(idx) {\n' +
      '      btn.addEventListener("click", function() {\n' +
      '        story.ChooseChoiceIndex(idx);\n' +
      '        var nextKnot = resolveNextKnot(idx);\n' +
      '        if (nextKnot) currentKnot = nextKnot;\n' +
      '        renderCurrentKnot();\n' +
      '      });\n' +
      '    })(content.choices[c].index);\n' +
      '    wrap.appendChild(btn);\n' +
      '  }\n' +
      '  if (content.choices.length === 0 && content.paragraphs.length > 0) {\n' +
      '    var endDiv = document.createElement("div");\n' +
      '    endDiv.className = "end-screen";\n' +
      '    endDiv.style.position = "relative";\n' +
      '    endDiv.style.marginTop = "24px";\n' +
      '    endDiv.innerHTML = "<h2>The End</h2><p>Story complete.</p>";\n' +
      '    var rb = document.createElement("button");\n' +
      '    rb.className = "restart-btn";\n' +
      '    rb.textContent = "Restart Story";\n' +
      '    rb.addEventListener("click", function() { story.ResetState(); currentKnot = startKnot; renderCurrentKnot(); });\n' +
      '    endDiv.appendChild(rb);\n' +
      '    wrap.appendChild(endDiv);\n' +
      '  }\n' +
      '  canvas.appendChild(wrap);\n' +
      '}\n';
  }

  // ============================================================
  // Export: PDF
  // ============================================================

  function doExportPdf() {
    var data = (window.editor && window.editor.state && window.editor.state.parsedData);
    var source = getRawSource();
    if (!data || !source) {
      alert('No story loaded.');
      return;
    }

    var storyTitle = getBaseName().replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    var knots = data.knots || {};
    var knotNames = Object.keys(knots);

    // Build ordered knot list using chapter structure
    var ordered = buildReadingOrder(data);

    // Open a print-ready window
    var win = window.open('', '_blank');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to export PDF.');
      return;
    }

    var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">\n' +
      '<title>' + escapeHtml(storyTitle) + '</title>\n' +
      '<style>\n' +
      '@page { margin: 1in; size: letter; }\n' +
      'body { font-family: Georgia, "Times New Roman", serif; color: #1a1a1a; line-height: 1.8; max-width: 680px; margin: 0 auto; padding: 40px 20px; }\n' +
      'h1 { text-align: center; font-size: 28px; margin-bottom: 8px; }\n' +
      '.subtitle { text-align: center; color: #666; font-size: 14px; margin-bottom: 40px; }\n' +
      '.toc { margin: 24px 0 40px; page-break-after: always; }\n' +
      '.toc h2 { font-size: 18px; border-bottom: 2px solid #333; padding-bottom: 4px; }\n' +
      '.toc-entry { padding: 4px 0; font-size: 14px; }\n' +
      '.toc-chapter { font-weight: 700; margin-top: 12px; color: #2a5a8a; }\n' +
      '.chapter-heading { font-size: 22px; color: #2a5a8a; margin-top: 40px; page-break-before: always; border-bottom: 2px solid #2a5a8a; padding-bottom: 6px; }\n' +
      '.scene-heading { font-size: 16px; color: #444; margin-top: 28px; font-style: italic; border-bottom: 1px solid #ddd; padding-bottom: 4px; }\n' +
      '.scene-meta { font-size: 11px; color: #888; margin-bottom: 8px; }\n' +
      '.scene-content { margin-bottom: 8px; font-size: 15px; }\n' +
      '.choice-list { margin: 8px 0 16px 20px; }\n' +
      '.choice-item { margin: 4px 0; color: #2a5a8a; font-style: italic; }\n' +
      '.choice-arrow { color: #888; font-size: 12px; }\n' +
      '.scene-divider { text-align: center; margin: 20px 0; color: #ccc; }\n' +
      '.stats { margin-top: 40px; padding-top: 16px; border-top: 2px solid #ddd; font-size: 12px; color: #888; }\n' +
      '@media print { .no-print { display: none; } }\n' +
      '.print-btn { display: block; margin: 20px auto; padding: 10px 32px; font-size: 16px; background: #2a5a8a; color: white; border: none; border-radius: 6px; cursor: pointer; }\n' +
      '.print-btn:hover { background: #1e4a6e; }\n' +
      '</style></head><body>\n';

    // Title page
    html += '<h1>' + escapeHtml(storyTitle) + '</h1>\n';
    html += '<div class="subtitle">' + knotNames.length + ' scenes &middot; Interactive Fiction</div>\n';

    // Print button
    html += '<button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>\n';

    // Table of contents
    html += '<div class="toc"><h2>Table of Contents</h2>\n';
    var currentChapter = null;
    for (var i = 0; i < ordered.length; i++) {
      var entry = ordered[i];
      if (entry.chapter && entry.chapter !== currentChapter) {
        currentChapter = entry.chapter;
        html += '<div class="toc-entry toc-chapter">' + escapeHtml(formatKnotName(entry.chapter)) + '</div>\n';
      }
      if (entry.type !== 'chapter') {
        html += '<div class="toc-entry">&nbsp;&nbsp;&nbsp;&nbsp;' + escapeHtml(formatKnotName(entry.name)) + '</div>\n';
      }
    }
    html += '</div>\n';

    // Scenes
    currentChapter = null;
    for (var j = 0; j < ordered.length; j++) {
      var scene = ordered[j];
      var knot = knots[scene.name];
      if (!knot) continue;

      // Chapter heading
      if (scene.chapter && scene.chapter !== currentChapter) {
        currentChapter = scene.chapter;
        var chapterKnot = knots[scene.chapter];
        var chapterDisplayName = formatKnotName(scene.chapter);
        if (chapterKnot && chapterKnot.tags) {
          for (var ct = 0; ct < chapterKnot.tags.length; ct++) {
            var chMatch = chapterKnot.tags[ct].match(/^(?:CHAPTER|DISPLAY_NAME):\s*(.+)$/i);
            if (chMatch) { chapterDisplayName = chMatch[1].trim(); break; }
          }
        }
        html += '<h2 class="chapter-heading">' + escapeHtml(chapterDisplayName) + '</h2>\n';
      }

      // Skip the chapter knot itself in scene list
      if (scene.type === 'chapter') continue;

      // Scene heading
      var displayName = formatKnotName(scene.name);
      if (knot.tags) {
        for (var dt = 0; dt < knot.tags.length; dt++) {
          var dnMatch = knot.tags[dt].match(/^DISPLAY_NAME:\s*(.+)$/i);
          if (dnMatch) { displayName = dnMatch[1].trim(); break; }
        }
      }
      html += '<h3 class="scene-heading">' + escapeHtml(displayName) + '</h3>\n';

      // Scene metadata
      var metaParts = [];
      if (knot.tags) {
        for (var mt = 0; mt < knot.tags.length; mt++) {
          var tag = knot.tags[mt];
          if (/^TYPE:/i.test(tag)) metaParts.push(tag);
          else if (/^LOCATION:/i.test(tag)) metaParts.push(tag);
          else if (/^DAY:/i.test(tag)) metaParts.push(tag);
          else if (/^MOOD:/i.test(tag)) metaParts.push(tag);
        }
      }
      if (metaParts.length > 0) {
        html += '<div class="scene-meta">' + escapeHtml(metaParts.join(' | ')) + '</div>\n';
      }

      // Scene content
      var contentLines = [];
      if (knot.rawSource) {
        var rawLines = knot.rawSource.split('\n');
        for (var rl = 0; rl < rawLines.length; rl++) {
          var line = rawLines[rl];
          // Skip header and tags
          if (/^===\s*\w+\s*===/.test(line)) continue;
          if (/^#\s/.test(line)) continue;
          // Choices
          if (/^\s*[\*\+]\s*\[/.test(line)) {
            var choiceMatch = line.match(/^\s*[\*\+]\s*\[([^\]]*)\]\s*(->.*)?$/);
            if (choiceMatch) {
              var target = choiceMatch[2] ? choiceMatch[2].replace(/^->\s*/, '').trim() : '';
              contentLines.push({ type: 'choice', text: choiceMatch[1], target: target });
            }
            continue;
          }
          // Diverts
          if (/^\s*->\s*\w+/.test(line) && !line.trim().startsWith('*') && !line.trim().startsWith('+')) {
            var divertTarget = line.trim().replace(/^->\s*/, '').trim();
            if (divertTarget !== 'END') {
              contentLines.push({ type: 'divert', target: divertTarget });
            }
            continue;
          }
          // Regular content
          if (line.trim()) {
            contentLines.push({ type: 'text', text: line.trim() });
          }
        }
      } else if (knot.content) {
        var cArr = Array.isArray(knot.content) ? knot.content : knot.content.split('\n');
        for (var ci = 0; ci < cArr.length; ci++) {
          if (cArr[ci].trim()) {
            contentLines.push({ type: 'text', text: cArr[ci].trim() });
          }
        }
      }

      // Render content
      var inChoices = false;
      for (var cl = 0; cl < contentLines.length; cl++) {
        var item = contentLines[cl];
        if (item.type === 'text') {
          if (inChoices) { html += '</div>\n'; inChoices = false; }
          html += '<div class="scene-content">' + escapeHtml(item.text) + '</div>\n';
        } else if (item.type === 'choice') {
          if (!inChoices) { html += '<div class="choice-list">\n'; inChoices = true; }
          html += '<div class="choice-item">&rarr; ' + escapeHtml(item.text);
          if (item.target && item.target !== 'END') {
            html += ' <span class="choice-arrow">(go to ' + escapeHtml(formatKnotName(item.target)) + ')</span>';
          }
          html += '</div>\n';
        } else if (item.type === 'divert') {
          html += '<div class="scene-content" style="font-style:italic;color:#888">&rarr; Continue to ' + escapeHtml(formatKnotName(item.target)) + '</div>\n';
        }
      }
      if (inChoices) html += '</div>\n';

      html += '<div class="scene-divider">&bull; &bull; &bull;</div>\n';
    }

    // Stats
    var stats = window.storyGraph && window.storyGraph.getStoryStats ? window.storyGraph.getStoryStats() : null;
    html += '<div class="stats">\n';
    html += '<strong>Story Statistics</strong><br>\n';
    html += 'Scenes: ' + knotNames.length;
    if (stats) {
      if (stats.edges) html += ' &middot; Connections: ' + stats.edges;
      if (stats.endings) html += ' &middot; Endings: ' + stats.endings;
    }
    html += ' &middot; Exported from TellStory\n';
    html += '</div>\n';

    html += '</body></html>';

    win.document.write(html);
    win.document.close();
    toast('PDF ready — use Print / Save as PDF');
  }

  /**
   * Build reading order from parsedData, respecting chapters.
   */
  function buildReadingOrder(data) {
    var knots = data.knots || {};
    var knotNames = Object.keys(knots);
    var ordered = [];
    var added = {};

    // Get chapter map from parser
    var chapterMap = (window.parseInk && window.parseInk.getChapterMap) ? window.parseInk.getChapterMap() : {};
    var chapterOrder = (window.parseInk && window.parseInk.getChapterOrder) ? window.parseInk.getChapterOrder() : [];

    // Group knots by chapter
    if (chapterOrder.length > 0) {
      for (var ci = 0; ci < chapterOrder.length; ci++) {
        var chapterName = chapterOrder[ci];
        // Add chapter knot
        if (knots[chapterName] && !added[chapterName]) {
          ordered.push({ name: chapterName, chapter: chapterName, type: 'chapter' });
          added[chapterName] = true;
        }
        // Add knots in this chapter
        for (var ki = 0; ki < knotNames.length; ki++) {
          var kn = knotNames[ki];
          if (chapterMap[kn] === chapterName && !added[kn]) {
            var kType = knots[kn].tags ? getTagValue(knots[kn].tags, 'TYPE') : null;
            ordered.push({ name: kn, chapter: chapterName, type: kType || 'scene' });
            added[kn] = true;
          }
        }
      }
    }

    // Add remaining knots not in any chapter
    for (var ri = 0; ri < knotNames.length; ri++) {
      if (!added[knotNames[ri]]) {
        var rType = knots[knotNames[ri]].tags ? getTagValue(knots[knotNames[ri]].tags, 'TYPE') : null;
        ordered.push({ name: knotNames[ri], chapter: null, type: rType || 'scene' });
      }
    }

    return ordered;
  }

  function getTagValue(tags, key) {
    for (var i = 0; i < tags.length; i++) {
      var m = tags[i].match(new RegExp('^' + key + ':\\s*(.+)$', 'i'));
      if (m) return m[1].trim();
    }
    return null;
  }

  function formatKnotName(name) {
    return name.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  // ============================================================
  // Export: Graph PNG / SVG
  // ============================================================

  function doExportGraphPng() {
    if (window.storyGraph && window.storyGraph.exportPng) {
      window.storyGraph.exportPng();
      toast('Exported story graph as PNG');
    } else {
      alert('No graph available. Load a story first.');
    }
  }

  function doExportGraphSvg() {
    var cy = window.storyGraph && window.storyGraph.getCy ? window.storyGraph.getCy() : null;
    if (!cy) {
      alert('No graph available. Load a story first.');
      return;
    }
    if (typeof cy.svg !== 'function') {
      alert('SVG export not available. The cytoscape-svg extension may not be loaded.');
      return;
    }
    var svgData = cy.svg({ scale: 2, full: true, bg: '#1a1a2e' });
    var blob = new Blob([svgData], { type: 'image/svg+xml' });
    downloadBlob(blob, getBaseName() + '-graph.svg');
    toast('Exported story graph as SVG');
  }

  // ============================================================
  // Export: Embed Code
  // ============================================================

  function doExportEmbed() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }

    // Build the standalone HTML and create a data URI
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = source.substring(0, firstHeader.index) + '-> ' + firstHeader[1] + '\n\n' + source.substring(firstHeader.index);
      }
    }

    var storyTitle = getBaseName().replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    var escapedSource = source.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/<\/script>/gi, '<\\/script>');
    var standaloneHtml = buildStandaloneHtml(storyTitle, escapedSource);

    // Create a blob URL for the embed
    var blob = new Blob([standaloneHtml], { type: 'text/html' });
    var blobUrl = URL.createObjectURL(blob);

    // Show the embed snippet modal
    var grid = document.getElementById('export-grid');
    if (!grid) return;

    grid.innerHTML = '<div class="export-embed-result">' +
      '<p style="margin:0 0 8px;font-size:13px;color:var(--text)"><strong>Embed Code</strong></p>' +
      '<p style="margin:0 0 12px;font-size:12px;color:var(--text-dim)">Host the exported HTML file on your server, then use this snippet. Replace the src URL with your hosted file URL.</p>' +
      '<textarea id="embed-snippet" rows="4" readonly>&lt;iframe src="YOUR_URL/' + escapeHtml(getBaseName()) + '.html" width="100%" height="600" frameborder="0" style="border:1px solid #2a2a4a;border-radius:8px"&gt;&lt;/iframe&gt;</textarea>' +
      '<button class="btn btn-accent" id="embed-copy-btn">Copy to Clipboard</button>' +
      '&nbsp;<button class="btn btn-secondary" id="embed-download-btn">Download HTML File</button>' +
      '&nbsp;<button class="btn btn-secondary" id="embed-back-btn">Back</button>' +
      '</div>';

    // Wire buttons
    var copyBtn = document.getElementById('embed-copy-btn');
    var dlBtn = document.getElementById('embed-download-btn');
    var backBtn = document.getElementById('embed-back-btn');
    var snippet = document.getElementById('embed-snippet');

    if (copyBtn && snippet) {
      copyBtn.addEventListener('click', function () {
        snippet.select();
        document.execCommand('copy');
        toast('Embed code copied to clipboard');
      });
    }
    if (dlBtn) {
      dlBtn.addEventListener('click', function () {
        var dlBlob = new Blob([standaloneHtml], { type: 'text/html' });
        downloadBlob(dlBlob, getBaseName() + '.html');
        toast('HTML file downloaded');
      });
    }
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        renderExportGrid();
      });
    }
  }

  // ============================================================
  // generateDiff — Create a visual diff between two sources
  // ============================================================

  function generateDiff(oldSource, newSource) {
    var oldLines = (oldSource || '').split('\n');
    var newLines = (newSource || '').split('\n');

    // Compute LCS table
    var lcs = computeLCS(oldLines, newLines);

    // Build diff entries from LCS
    var diff = [];
    var oi = 0;
    var ni = 0;
    var li = 0;

    while (oi < oldLines.length || ni < newLines.length) {
      if (li < lcs.length) {
        var match = lcs[li];

        // Output removed lines before the next match
        while (oi < match.oldIdx) {
          if (ni < newLines.length && ni < match.newIdx) {
            diff.push({
              type: 'changed',
              lineOld: oi + 1,
              lineNew: ni + 1,
              contentOld: oldLines[oi],
              contentNew: newLines[ni]
            });
            oi++;
            ni++;
          } else {
            diff.push({
              type: 'removed',
              lineOld: oi + 1,
              lineNew: null,
              contentOld: oldLines[oi],
              contentNew: null
            });
            oi++;
          }
        }

        // Output added lines before the next match
        while (ni < match.newIdx) {
          diff.push({
            type: 'added',
            lineOld: null,
            lineNew: ni + 1,
            contentOld: null,
            contentNew: newLines[ni]
          });
          ni++;
        }

        // Output the matching line
        diff.push({
          type: 'same',
          lineOld: oi + 1,
          lineNew: ni + 1,
          contentOld: oldLines[oi],
          contentNew: newLines[ni]
        });
        oi++;
        ni++;
        li++;
      } else {
        // No more LCS matches — output remaining lines
        if (oi < oldLines.length && ni < newLines.length) {
          diff.push({
            type: 'changed',
            lineOld: oi + 1,
            lineNew: ni + 1,
            contentOld: oldLines[oi],
            contentNew: newLines[ni]
          });
          oi++;
          ni++;
        } else if (oi < oldLines.length) {
          diff.push({
            type: 'removed',
            lineOld: oi + 1,
            lineNew: null,
            contentOld: oldLines[oi],
            contentNew: null
          });
          oi++;
        } else if (ni < newLines.length) {
          diff.push({
            type: 'added',
            lineOld: null,
            lineNew: ni + 1,
            contentOld: null,
            contentNew: newLines[ni]
          });
          ni++;
        }
      }
    }

    return diff;
  }

  /**
   * Compute LCS (Longest Common Subsequence) of two line arrays.
   */
  function computeLCS(oldLines, newLines) {
    var m = oldLines.length;
    var n = newLines.length;

    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = [];
      for (var j = 0; j <= n; j++) {
        dp[i][j] = 0;
      }
    }

    for (var i2 = 1; i2 <= m; i2++) {
      for (var j2 = 1; j2 <= n; j2++) {
        if (oldLines[i2 - 1] === newLines[j2 - 1]) {
          dp[i2][j2] = dp[i2 - 1][j2 - 1] + 1;
        } else {
          dp[i2][j2] = Math.max(dp[i2 - 1][j2], dp[i2][j2 - 1]);
        }
      }
    }

    var result = [];
    var ci = m;
    var cj = n;
    while (ci > 0 && cj > 0) {
      if (oldLines[ci - 1] === newLines[cj - 1]) {
        result.unshift({ oldIdx: ci - 1, newIdx: cj - 1 });
        ci--;
        cj--;
      } else if (dp[ci - 1][cj] >= dp[ci][cj - 1]) {
        ci--;
      } else {
        cj--;
      }
    }

    return result;
  }

  // ============================================================
  // showDiffModal — Display diff in a modal
  // ============================================================

  function showDiffModal(oldSource, newSource) {
    var diffEntries = generateDiff(oldSource, newSource);
    var modal = document.getElementById('diff-modal');
    var container = document.getElementById('diff-container');
    var summary = document.getElementById('diff-summary');

    if (!modal || !container) return;

    var added = 0;
    var removed = 0;
    var changed = 0;

    diffEntries.forEach(function (entry) {
      if (entry.type === 'added') added++;
      else if (entry.type === 'removed') removed++;
      else if (entry.type === 'changed') changed++;
    });

    summary.textContent = added + ' added, ' + removed + ' removed, ' + changed + ' changed';

    var html = '<table class="diff-table"><thead><tr>' +
      '<th class="diff-line-number">Old</th>' +
      '<th class="diff-content-col">Original</th>' +
      '<th class="diff-line-number">New</th>' +
      '<th class="diff-content-col">Updated</th>' +
      '</tr></thead><tbody>';

    diffEntries.forEach(function (entry) {
      var rowClass = 'diff-line diff-' + entry.type;
      var oldNum = entry.lineOld !== null ? entry.lineOld : '';
      var newNum = entry.lineNew !== null ? entry.lineNew : '';
      var oldContent = entry.contentOld !== null ? escapeHtml(entry.contentOld) : '';
      var newContent = entry.contentNew !== null ? escapeHtml(entry.contentNew) : '';

      html += '<tr class="' + rowClass + '">';
      html += '<td class="diff-line-number">' + oldNum + '</td>';
      html += '<td class="diff-content-cell diff-old-content">' + oldContent + '</td>';
      html += '<td class="diff-line-number">' + newNum + '</td>';
      html += '<td class="diff-content-cell diff-new-content">' + newContent + '</td>';
      html += '</tr>';
    });

    html += '</tbody></table>';
    container.innerHTML = html;

    modal.classList.remove('hidden');
    modal._oldSource = oldSource;
    modal._newSource = newSource;
  }

  function hideDiffModal() {
    var modal = document.getElementById('diff-modal');
    if (modal) {
      modal.classList.add('hidden');
    }
  }

  // ============================================================
  // Export Modal — Format Selection Grid
  // ============================================================

  function showExportModal() {
    var data = (window.editor && window.editor.state && window.editor.state.parsedData);
    if (!data) {
      alert('No story loaded. Load a file first.');
      return;
    }

    var modal = document.getElementById('export-modal');
    if (!modal) return;

    renderExportGrid();
    modal.hidden = false;
  }

  function hideExportModal() {
    var modal = document.getElementById('export-modal');
    if (modal) modal.hidden = true;
  }

  function renderExportGrid() {
    var grid = document.getElementById('export-grid');
    if (!grid) return;

    var html = '';
    for (var i = 0; i < EXPORT_FORMATS.length; i++) {
      var fmt = EXPORT_FORMATS[i];
      html += '<div class="export-card" data-export-id="' + fmt.id + '">';
      html += '<div class="export-card-icon">' + fmt.icon + '</div>';
      html += '<div class="export-card-info">';
      html += '<div class="export-card-title">' + escapeHtml(fmt.title) + '</div>';
      html += '<div class="export-card-desc">' + escapeHtml(fmt.desc) + '</div>';
      if (fmt.badge) {
        html += '<span class="export-card-badge">' + escapeHtml(fmt.badge) + '</span>';
      }
      html += '</div></div>';
    }
    grid.innerHTML = html;

    // Wire click handlers
    var cards = grid.querySelectorAll('.export-card');
    for (var c = 0; c < cards.length; c++) {
      cards[c].addEventListener('click', handleExportCardClick);
    }
  }

  function handleExportCardClick(e) {
    var card = e.currentTarget;
    var id = card.getAttribute('data-export-id');

    switch (id) {
      case 'ink':           hideExportModal(); doExportInk(); break;
      case 'ink_plain':     hideExportModal(); doExportPlainInk(); break;
      case 'json':          hideExportModal(); doExportJson(); break;
      case 'html':          hideExportModal(); doExportHtml(); break;
      case 'html_designed': showDesignedExportReadiness(); break;
      case 'pdf':           hideExportModal(); doExportPdf(); break;
      case 'graph_png':     hideExportModal(); doExportGraphPng(); break;
      case 'graph_svg':     hideExportModal(); doExportGraphSvg(); break;
      case 'embed':         doExportEmbed(); break;
    }
  }

  // ============================================================
  // Source tracking
  // ============================================================

  function setOriginalSource(source) {
    originalSource = source || '';
  }

  function getOriginalSource() {
    return originalSource;
  }

  function getCurrentSource() {
    return currentSource;
  }

  function markModified(knotName) {
    if (knotName) {
      modifiedKnots[knotName] = true;
    }
  }

  function isModified(knotName) {
    return !!modifiedKnots[knotName];
  }

  function clearModified() {
    modifiedKnots = {};
  }

  function getModifiedKnots() {
    return Object.keys(modifiedKnots);
  }

  // ============================================================
  // Utility
  // ============================================================

  function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    if (window.editor && window.editor.showToast) {
      window.editor.showToast(msg);
    }
  }

  // ============================================================
  // DOM Wiring
  // ============================================================

  function initExport() {
    // Diff modal button handlers
    var btnPromote = document.getElementById('diff-promote');
    var btnExport = document.getElementById('diff-export');
    var btnCancel = document.getElementById('diff-cancel');
    var btnClose = document.getElementById('diff-close');

    if (btnPromote) {
      btnPromote.addEventListener('click', function () {
        var modal = document.getElementById('diff-modal');
        var newSource = modal && modal._newSource;
        if (newSource && window.editor && window.editor.state) {
          window.editor.state.rawSource = newSource;
          originalSource = newSource;
          clearModified();
        }
        hideDiffModal();
      });
    }

    if (btnExport) {
      btnExport.addEventListener('click', function () {
        var modal = document.getElementById('diff-modal');
        var newSource = modal && modal._newSource;
        var fileName = getFileName();
        if (newSource) {
          exportFile(newSource, fileName);
        }
        hideDiffModal();
      });
    }

    if (btnCancel) {
      btnCancel.addEventListener('click', hideDiffModal);
    }

    if (btnClose) {
      btnClose.addEventListener('click', hideDiffModal);
    }

    // Main export button → opens format selection modal
    var editorExportBtn = document.getElementById('btn-export');
    if (editorExportBtn) {
      editorExportBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        showExportModal();
      });
    }

    // Export modal close button + backdrop
    var exportClose = document.getElementById('export-modal-close');
    if (exportClose) {
      exportClose.addEventListener('click', hideExportModal);
    }
    var exportModal = document.getElementById('export-modal');
    if (exportModal) {
      var backdrop = exportModal.querySelector('.node-editor-backdrop');
      if (backdrop) {
        backdrop.addEventListener('click', hideExportModal);
      }
    }

    // Track original source when editor loads a file
    if (window.editor && window.editor.state) {
      var currentRaw = window.editor.state.rawSource;
      if (currentRaw) {
        setOriginalSource(currentRaw);
      }
    }
  }

  // --- Init on DOM ready ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExport);
  } else {
    initExport();
  }

  // ============================================================
  // Expose API
  // ============================================================

  window.storyExport = {
    generateInk: generateInk,
    generateDiff: generateDiff,
    showDiffModal: showDiffModal,
    hideDiffModal: hideDiffModal,
    exportFile: exportFile,
    showExportModal: showExportModal,
    hideExportModal: hideExportModal,

    // Individual exports
    doExportInk: doExportInk,
    doExportPlainInk: doExportPlainInk,
    doExportJson: doExportJson,
    doExportHtml: doExportHtml,
    doExportHtmlDesigned: doExportHtmlDesigned,
    doExportPdf: doExportPdf,
    doExportGraphPng: doExportGraphPng,
    doExportGraphSvg: doExportGraphSvg,
    doExportEmbed: doExportEmbed,

    // Source tracking
    setOriginalSource: setOriginalSource,
    getOriginalSource: getOriginalSource,
    getCurrentSource: getCurrentSource,
    markModified: markModified,
    isModified: isModified,
    clearModified: clearModified,
    getModifiedKnots: getModifiedKnots
  };

})();
