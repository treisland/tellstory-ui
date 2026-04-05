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
      // The content array contains the raw body lines (already parsed).
      // Use them as-is since they preserve original formatting.
      content.forEach(function (line) {
        lines.push(line);
      });
    } else if (typeof content === 'string') {
      // Fallback parser stores content as a string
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
          // Check if there's a corresponding new line that is "changed" rather than removed+added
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
   * Returns array of { oldIdx, newIdx } pairs for matching lines.
   */
  function computeLCS(oldLines, newLines) {
    var m = oldLines.length;
    var n = newLines.length;

    // Build DP table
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

    // Backtrack to find the LCS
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

    // Compute summary stats
    var added = 0;
    var removed = 0;
    var changed = 0;

    diffEntries.forEach(function (entry) {
      if (entry.type === 'added') added++;
      else if (entry.type === 'removed') removed++;
      else if (entry.type === 'changed') changed++;
    });

    summary.textContent = added + ' added, ' + removed + ' removed, ' + changed + ' changed';

    // Build diff HTML — two-column layout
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

    // Show modal
    modal.classList.remove('hidden');

    // Store sources for button handlers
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
  // exportFile — Download .ink file
  // ============================================================

  function exportFile(source, filename) {
    var blob = new Blob([source], { type: 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'story.ink';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ============================================================
  // showExportModal — Export workflow
  // ============================================================

  function showExportModal(parsedData, rawSource) {
    // Resolve from arguments or from editor state
    var data = parsedData || (window.editor && window.editor.state && window.editor.state.parsedData);
    var fileName = (window.editor && window.editor.state && window.editor.state.fileName) || 'story.ink';

    if (!data) {
      alert('No story loaded. Load a file first.');
      return;
    }

    // If nothing was actually edited, export the original source as-is
    var hasEdits = Object.keys(modifiedKnots).length > 0;
    if (!hasEdits) {
      exportFile(originalSource || (window.editor && window.editor.state && window.editor.state.rawSource) || '', fileName);
      return;
    }

    // Use the editor's current rawSource (surgically rebuilt) rather than
    // regenerating from scratch, so only the edited knots differ
    var newSource = (window.editor && window.editor.state && window.editor.state.rawSource) || generateInk(data);

    if (originalSource) {
      // Has changes — show diff
      showDiffModal(originalSource, newSource);
    } else {
      // No original — export directly
      exportFile(newSource, fileName);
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
          // Promote: update the editor's raw source to the new source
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
        var fileName = (window.editor && window.editor.state && window.editor.state.fileName) || 'story.ink';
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

    // Override the editor's export button to use our export workflow
    var editorExportBtn = document.getElementById('btn-export');
    if (editorExportBtn) {
      // Remove existing listeners by replacing the element
      var newBtn = editorExportBtn.cloneNode(true);
      editorExportBtn.parentNode.replaceChild(newBtn, editorExportBtn);
      newBtn.addEventListener('click', function () {
        showExportModal();
      });
    }

    // Track original source when editor loads a file
    // Hook into editor's processSource by watching rawSource changes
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
