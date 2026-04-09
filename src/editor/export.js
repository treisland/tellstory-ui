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
    { id: 'ink',       icon: '\u{1F4DD}', title: 'Ink Source (.ink)',         desc: 'Raw Ink source code for use in any Ink-compatible editor or engine.' },
    { id: 'json',      icon: '\u{1F4E6}', title: 'Compiled JSON (.json)',     desc: 'Compiled Ink JSON for game engines (Unity, Godot, web runtimes).',     badge: 'Game Engines' },
    { id: 'html',      icon: '\u{1F30D}', title: 'Standalone HTML Game',      desc: 'Self-contained playable HTML file. Download, double-click, play.',     badge: 'Shareable' },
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

  function exportFile(source, filename) {
    var blob = new Blob([source], { type: 'text/plain' });
    downloadBlob(blob, filename || 'story.ink');
  }

  function doExportInk() {
    var source = getRawSource();
    if (!source) {
      alert('No story loaded.');
      return;
    }
    exportFile(source, getFileName());
    toast('Exported ' + getFileName());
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
      case 'ink':       hideExportModal(); doExportInk(); break;
      case 'json':      hideExportModal(); doExportJson(); break;
      case 'html':      hideExportModal(); doExportHtml(); break;
      case 'pdf':       hideExportModal(); doExportPdf(); break;
      case 'graph_png': hideExportModal(); doExportGraphPng(); break;
      case 'graph_svg': hideExportModal(); doExportGraphSvg(); break;
      case 'embed':     doExportEmbed(); break;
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
      var newBtn = editorExportBtn.cloneNode(true);
      editorExportBtn.parentNode.replaceChild(newBtn, editorExportBtn);
      newBtn.addEventListener('click', function () {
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
    doExportJson: doExportJson,
    doExportHtml: doExportHtml,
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
