/* ============================================================
   TellStory Inspector — Knot, Edge & Multi-Selection Inspector
   Extracted from editor.js monolith.
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var dom = window.TSCore.dom;
  var escapeHtml = window.TSCore.escapeHtml;
  var getTypeDisplayName = window.TSCore.getTypeDisplayName;
  var getKnotMeta = window.TSCore.getKnotMeta;
  var isMetadataTag = window.TSCore.isMetadataTag;
  var countKnotWords = window.TSCore.countKnotWords;

  // ── Select Knot ──────────────────────────────────────────

  function selectKnot(name) {
    state.selectedKnot = name;

    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });

    if (window.storyGraph) {
      window.storyGraph.centerOnKnot(name);
    }

    showKnotInspector(name);
    TSCore.emit('knot:selected', { name: name });
  }

  function selectKnotQuiet(name) {
    state.selectedKnot = name;

    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });

    if (window.storyGraph) {
      window.storyGraph.centerOnKnot(name, true);
    }

    showKnotInspector(name);
  }

  // ── Multi-Selection Inspector ────────────────────────────

  function showMultiInspector(names) {
    state.selectedKnot = null;

    dom.panelTabs.forEach(function (t) { t.classList.remove('active'); });
    dom.panelTabs[0].classList.add('active');
    dom.tabInspector.hidden = false;
    dom.tabCharacters.hidden = true;
    var tabEvents = document.getElementById('tab-events');
    if (tabEvents) tabEvents.hidden = true;

    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorKnot.hidden = true;
    if (dom.inspectorEdge) dom.inspectorEdge.hidden = true;

    var multiPanel = document.getElementById('inspector-multi');
    if (!multiPanel) return;
    multiPanel.hidden = false;

    var countEl = document.getElementById('multi-count');
    if (countEl) countEl.textContent = names.length + ' knots selected';

    var listEl = document.getElementById('multi-list');
    if (listEl) {
      var html = '';
      names.forEach(function (n) {
        var knot = state.parsedData && state.parsedData.knots[n];
        var type = knot ? (knot.type || 'plot') : 'plot';
        html += '<li class="knot-item" data-knot="' + escapeHtml(n) + '">' +
          '<span class="knot-item-name">' + escapeHtml(n) + '</span>' +
          '<span class="knot-item-type type-' + type + '">' + type + '</span></li>';
      });
      listEl.innerHTML = html;

      listEl.querySelectorAll('.knot-item').forEach(function (item) {
        item.addEventListener('click', function () {
          var kn = item.getAttribute('data-knot');
          if (window.storyGraph) window.storyGraph.centerOnKnot(kn);
        });
      });
    }

    multiPanel._selectedNames = names;
  }

  // ── Knot Inspector ───────────────────────────────────────

  function showKnotInspector(name) {
    if (!state.parsedData || !state.parsedData.knots) return;
    var knot = state.parsedData.knots[name];
    if (!knot) return;

    var multiPanel = document.getElementById('inspector-multi');
    if (multiPanel) multiPanel.hidden = true;

    state.selectedKnot = name;

    // Switch to inspector tab
    dom.panelTabs.forEach(function (t) { t.classList.remove('active'); });
    dom.panelTabs[0].classList.add('active');
    dom.tabInspector.hidden = false;
    dom.tabCharacters.hidden = true;

    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorEdge.hidden = true;
    dom.inspectorKnot.hidden = false;

    // Name (editable input for rename)
    dom.inspectorName.value = name;
    dom.inspectorName.setAttribute('data-original', name);
    var type = knot.type || 'utility';
    dom.inspectorType.textContent = getTypeDisplayName(type);
    dom.inspectorType.className = 'type-badge type-' + type;
    var regEntry = TSCore.KNOT_TYPE_REGISTRY[type];
    dom.inspectorType.title = regEntry && regEntry.description ? regEntry.description : type;

    // Type override dropdown
    if (dom.inspectorTypeOverride) {
      var overrideTag = null;
      var knotTags = knot.tags || [];
      for (var ti = 0; ti < knotTags.length; ti++) {
        if (knotTags[ti].match(/^TYPE:\s*\w+$/i)) { overrideTag = knotTags[ti]; break; }
      }
      dom.inspectorTypeOverride.value = overrideTag ? overrideTag.replace(/^TYPE:\s*/i, '').toLowerCase() : '';
    }

    // Line number
    dom.inspectorLine.textContent = 'Line ' + (knot.line || knot.lineNumber || '?');

    // Display name — show actual display name, or derive from knot ID
    var displayName = getKnotMeta(knot, 'DISPLAY_NAME');
    var displayNameEl = document.getElementById('inspector-display-name');
    if (displayNameEl) {
      displayNameEl.value = displayName || name.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      displayNameEl.setAttribute('data-original', displayName || '');
    }

    // Status
    var status = getKnotMeta(knot, 'STATUS') || '';
    var statusEl = document.getElementById('inspector-status');
    if (statusEl) statusEl.value = status.toLowerCase();

    // Note
    var note = getKnotMeta(knot, 'NOTE') || '';
    var noteEl = document.getElementById('inspector-note');
    if (noteEl) noteEl.value = note;

    // Word count
    var wc = countKnotWords(knot);
    var readTime = Math.max(1, Math.round(wc / 200));
    var wcEl = document.getElementById('inspector-word-count');
    if (wcEl) wcEl.textContent = wc + ' words (~' + readTime + ' min read)';

    // Mood tag
    var mood = getKnotMeta(knot, 'MOOD') || '';
    var moodEl = document.getElementById('inspector-mood');
    if (moodEl) moodEl.value = mood;

    // Media tag
    var media = getKnotMeta(knot, 'MEDIA') || '';
    var mediaEl = document.getElementById('inspector-media');
    if (mediaEl) mediaEl.value = media;

    // Cascading metadata fields (Location, Background, Music, Day)
    var cascadingFields = ['LOCATION', 'BACKGROUND', 'MUSIC', 'DAY'];
    for (var cf = 0; cf < cascadingFields.length; cf++) {
      var cfPrefix = cascadingFields[cf];
      var cfId = 'inspector-' + cfPrefix.toLowerCase();
      var cfEl = document.getElementById(cfId);
      if (cfEl) {
        var cfOwn = getKnotMeta(knot, cfPrefix);
        var cfEff = TSCore.getEffectiveKnotMeta(knot, cfPrefix, state.parsedData) || '';
        cfEl.value = cfEff;
        var isInherited = !cfOwn && !!cfEff;
        cfEl.classList.toggle('inherited-value', isInherited);
        var cfHint = document.getElementById(cfId + '-hint');
        if (cfHint) cfHint.hidden = !isInherited;
      }
    }

    // Layout (non-cascading)
    var layoutEl = document.getElementById('inspector-layout');
    if (layoutEl) layoutEl.value = getKnotMeta(knot, 'LAYOUT') || '';

    // Chapter
    var chapter = getKnotMeta(knot, 'CHAPTER') || '';
    var chapterEl = document.getElementById('inspector-chapter');
    if (chapterEl) {
      chapterEl.value = chapter;
      var chapterDl = document.getElementById('chapter-suggestions');
      if (chapterDl) {
        var existingChapters = {};
        var allKnots = state.parsedData.knots;
        Object.keys(allKnots).forEach(function (n) {
          var c = getKnotMeta(allKnots[n], 'CHAPTER');
          if (c) existingChapters[c] = true;
        });
        chapterDl.innerHTML = Object.keys(existingChapters).sort().map(function (c) {
          return '<option value="' + escapeHtml(c) + '">';
        }).join('');
      }
    }

    // Tags — filter out metadata tags, show as interactive chips
    var tags = (knot.tags || []).filter(function (t) { return !isMetadataTag(t); }).sort();
    var tagsDetails = document.getElementById('inspector-tags-details');
    var DEPRECATED_TAG_MAP = { 'INVESTIGATION': 'EXPLORATION', 'TRIGGER': 'GATE', 'GROUP': 'CHAPTER' };
    if (dom.inspectorTagsSection && dom.inspectorTags) {
      // Always show tags section
      if (tagsDetails) tagsDetails.style.display = '';
      dom.inspectorTagsSection.style.display = '';
      if (tags.length > 0) {
        dom.inspectorTags.innerHTML = tags.map(function (t) {
          var prefix = t.indexOf(':') > 0 ? t.substring(0, t.indexOf(':')).trim().toUpperCase() : t.trim().toUpperCase();
          var isDeprecated = !!DEPRECATED_TAG_MAP[prefix];
          var cls = 'tag-chip' + (isDeprecated ? ' tag-chip-deprecated' : '');
          var title = isDeprecated ? 'Deprecated — use ' + DEPRECATED_TAG_MAP[prefix] + ' instead' : '';
          return '<span class="' + cls + '"' + (title ? ' title="' + title + '"' : '') + '>' + escapeHtml(t) +
            '<button class="tag-remove" data-tag="' + escapeHtml(t) + '" title="Remove tag">&times;</button></span>';
        }).join('');
        dom.inspectorTags.querySelectorAll('.tag-remove').forEach(function (btn) {
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (window.editor && window.editor.pushUndo) window.editor.pushUndo('remove tag "' + btn.getAttribute('data-tag') + '"');
            if (window.editor && window.editor.removeTagFromKnot) window.editor.removeTagFromKnot(state.selectedKnot, btn.getAttribute('data-tag'));
            if (window.editor && window.editor.reprocessAfterEdit) window.editor.reprocessAfterEdit(state.selectedKnot);
          });
        });
      } else {
        dom.inspectorTags.innerHTML = '<span class="inspector-empty-hint">No semantic tags</span>';
      }

      // Tag picker — populate suggestions and handle Enter to add
      var tagInput = document.getElementById('inspector-tag-input');
      var tagDl = document.getElementById('inspector-tag-suggestions');
      if (tagInput && tagDl) {
        var SEMANTIC_TAGS = [
          'DECISION', 'SUBPLOT', 'FLASHBACK', 'INTRO', 'EXPLORATION',
          'COMBAT', 'TRANSITION', 'GATE', 'MERGE'
        ];
        var existingTags = window.editor && window.editor.collectAllTags
          ? window.editor.collectAllTags(state.parsedData) : [];
        var allSuggestions = {};
        var si;
        for (si = 0; si < SEMANTIC_TAGS.length; si++) allSuggestions[SEMANTIC_TAGS[si]] = true;
        for (si = 0; si < existingTags.length; si++) allSuggestions[existingTags[si]] = true;
        // Remove tags already on this knot
        for (si = 0; si < tags.length; si++) delete allSuggestions[tags[si]];
        tagDl.innerHTML = Object.keys(allSuggestions).sort().map(function (t) {
          return '<option value="' + escapeHtml(t) + '">';
        }).join('');
        tagInput.value = '';

        // Clone and replace to remove old listeners
        var newTagInput = tagInput.cloneNode(true);
        tagInput.parentNode.replaceChild(newTagInput, tagInput);
        newTagInput.addEventListener('keydown', function (e) {
          e.stopPropagation(); // prevent global shortcuts
          if (e.key === 'Enter') {
            e.preventDefault();
            var val = newTagInput.value.trim();
            if (!val) return;
            if (window.editor && window.editor.pushUndo) window.editor.pushUndo('add tag "' + val + '"');
            if (window.editor && window.editor.addTagToKnot) window.editor.addTagToKnot(state.selectedKnot, val);
            if (window.editor && window.editor.reprocessAfterEdit) window.editor.reprocessAfterEdit(state.selectedKnot);
          }
        });
      }
    }

    // Content preview
    if (dom.inspectorContent) {
      var content = Array.isArray(knot.content) ? knot.content.join('\n').trim() : (knot.content || '').trim();
      dom.inspectorContent.textContent = content.substring(0, 200);
      dom.inspectorContent.classList.remove('expanded');
      if (dom.inspectorExpand) {
        if (content.length > 200) {
          dom.inspectorExpand.hidden = false;
          dom.inspectorExpand.textContent = 'Show more';
          dom.inspectorContent.setAttribute('data-full', content);
        } else {
          dom.inspectorExpand.hidden = true;
        }
      }
    }

    // Choices
    if (dom.inspectorChoicesSection && dom.inspectorChoices) {
      var choices = knot.choices || [];
      if (choices.length > 0) {
        dom.inspectorChoicesSection.style.display = '';
        if (dom.inspectorChoiceCount) dom.inspectorChoiceCount.textContent = choices.length;
        dom.inspectorChoices.innerHTML = choices.map(function (c) {
          var html = '<li class="choice-item">';
          html += '<span class="choice-text">' + escapeHtml(c.text || '(no text)') + '</span>';
          if (c.target) {
            html += '<span class="choice-target" data-target="' + escapeHtml(c.target) + '">&rarr; ' + escapeHtml(c.target) + '</span>';
          }
          if (c.condition) {
            html += '<span class="choice-condition">if: ' + escapeHtml(c.condition) + '</span>';
          }
          html += '</li>';
          return html;
        }).join('');

        dom.inspectorChoices.querySelectorAll('.choice-target').forEach(function (el) {
          el.addEventListener('click', function () {
            var target = el.getAttribute('data-target');
            if (target) selectKnot(target);
          });
        });
      } else {
        dom.inspectorChoicesSection.style.display = '';
        if (dom.inspectorChoiceCount) dom.inspectorChoiceCount.textContent = '0';
        dom.inspectorChoices.innerHTML = '<li class="choice-item" style="color:var(--text-muted);font-style:italic">No choices</li>';
      }
    }

    // Variables set
    var varsSetDetails = document.getElementById('inspector-vars-set-details');
    if (dom.inspectorVarsSetSection && dom.inspectorVarsSet) {
      var varsSet = knot.variables_set || [];
      if (varsSet.length > 0) {
        if (varsSetDetails) varsSetDetails.style.display = '';
        dom.inspectorVarsSetSection.style.display = '';
        dom.inspectorVarsSet.innerHTML = varsSet.map(function (v) {
          var varName = typeof v === 'string' ? v : (v.name || v);
          return '<li class="var-item"><span class="var-name">' + escapeHtml(String(varName)) + '</span></li>';
        }).join('');
      } else {
        if (varsSetDetails) varsSetDetails.style.display = 'none';
      }
    }

    // Variables read
    var varsReadDetails = document.getElementById('inspector-vars-read-details');
    if (dom.inspectorVarsReadSection && dom.inspectorVarsRead) {
      var varsRead = knot.variables_read || [];
      if (varsRead.length > 0) {
        if (varsReadDetails) varsReadDetails.style.display = '';
        dom.inspectorVarsReadSection.style.display = '';
        dom.inspectorVarsRead.innerHTML = varsRead.map(function (v) {
          var varName = typeof v === 'string' ? v : (v.name || v);
          return '<li class="var-item"><span class="var-name">' + escapeHtml(String(varName)) + '</span></li>';
        }).join('');
      } else {
        if (varsReadDetails) varsReadDetails.style.display = 'none';
      }
    }

    // Incoming connections
    var incoming = findIncomingConnections(name);
    if (incoming.length > 0) {
      dom.inspectorIncomingSection.style.display = '';
      dom.inspectorIncomingCount.textContent = incoming.length;
      dom.inspectorIncoming.innerHTML = incoming.map(function (src) {
        return '<li class="connection-item" data-target="' + escapeHtml(src) + '">' + escapeHtml(src) + '</li>';
      }).join('');

      dom.inspectorIncoming.querySelectorAll('.connection-item').forEach(function (el) {
        el.addEventListener('click', function () {
          var target = el.getAttribute('data-target');
          if (target) selectKnot(target);
        });
      });
    } else {
      dom.inspectorIncomingSection.style.display = 'none';
    }

    // Validation issues for this knot
    var issues = [];
    if (state.validationResults) {
      (state.validationResults.errors || []).forEach(function (e) {
        if (e.knot === name) issues.push({ type: 'error', message: e.message || e.type });
      });
      (state.validationResults.warnings || []).forEach(function (w) {
        if (w.knot === name) issues.push({ type: 'warning', message: w.message || w.type });
      });
    }

    var issuesDetails = document.getElementById('inspector-issues-details');
    if (issues.length > 0) {
      if (issuesDetails) { issuesDetails.style.display = ''; issuesDetails.open = true; }
      dom.inspectorIssuesSection.style.display = '';
      dom.inspectorIssues.innerHTML = issues.map(function (issue) {
        var cls = issue.type === 'error' ? 'issue-error' : 'issue-warning';
        var icon = issue.type === 'error' ? '\u2716' : '\u26A0';
        return '<li class="issue-item ' + cls + '">' +
          '<span class="issue-icon">' + icon + '</span>' +
          '<span class="issue-message">' + escapeHtml(issue.message) + '</span>' +
          '<button class="btn btn-xs ai-fix-btn" data-issue="' + escapeHtml(issue.message) + '" title="Send to AI to fix">AI Fix</button>' +
          '</li>';
      }).join('');
      // Bind fix buttons
      dom.inspectorIssues.querySelectorAll('.ai-fix-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var issueMsg = btn.getAttribute('data-issue');
          if (window.aiPanel && window.aiPanel.fixIssue) {
            window.aiPanel.fixIssue(name, issueMsg);
          }
        });
      });
    } else {
      if (issuesDetails) issuesDetails.style.display = 'none';
      dom.inspectorIssuesSection.style.display = 'none';
    }

    // Update knot list selection
    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });

    // Emit event for other modules (e.g., characters adding edit/delete buttons)
    window.TSCore.emit('inspector:shown', name);
  }

  // ── Edge Inspector ───────────────────────────────────────

  function showEdgeInspector(edgeData) {
    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorKnot.hidden = true;
    dom.inspectorEdge.hidden = false;

    dom.edgeSource.textContent = edgeData.source || '';
    dom.edgeSource.onclick = function () { selectKnot(edgeData.source); };

    dom.edgeTarget.textContent = edgeData.target || '';
    dom.edgeTarget.onclick = function () { selectKnot(edgeData.target); };

    if (edgeData.choiceText) {
      dom.edgeTextSection.style.display = '';
      dom.edgeText.textContent = edgeData.choiceText;
    } else {
      dom.edgeTextSection.style.display = 'none';
    }

    if (edgeData.condition) {
      dom.edgeConditionSection.style.display = '';
      dom.edgeCondition.textContent = edgeData.condition;
    } else {
      dom.edgeConditionSection.style.display = 'none';
    }
  }

  // ── Clear Inspector ──────────────────────────────────────

  function clearInspector() {
    state.selectedKnot = null;
    dom.inspectorEmpty.style.display = '';
    dom.inspectorKnot.hidden = true;
    dom.inspectorEdge.hidden = true;
    var multiPanel = document.getElementById('inspector-multi');
    if (multiPanel) multiPanel.hidden = true;

    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.remove('selected');
    });

    window.TSCore.emit('inspector:cleared');
  }

  // ── Find Incoming Connections ────────────────────────────

  function findIncomingConnections(knotName) {
    if (!state.parsedData || !state.parsedData.knots) return [];
    var knots = state.parsedData.knots;
    var incoming = [];

    Object.keys(knots).forEach(function (name) {
      if (name === knotName) return;
      var knot = knots[name];
      var hasChoice = (knot.choices || []).some(function (c) { return c.target === knotName; });
      var hasDivert = (knot.diverts || []).indexOf(knotName) !== -1;
      if (hasChoice || hasDivert) incoming.push(name);
    });

    return incoming;
  }

  // ── Enhanced Inspector: Choice/Variable Edit Buttons ─────
  // This replaces the old monkey-patching override pattern.
  // Subscribes to 'inspector:shown' event to add action buttons.

  window.TSCore.on('inspector:shown', function (name) {
    if (!state.parsedData || !state.parsedData.knots || !state.parsedData.knots[name]) return;
    var knot = state.parsedData.knots[name];

    // Add edit/delete buttons to each choice item
    if (dom.inspectorChoices) {
      var choiceItems = dom.inspectorChoices.querySelectorAll('.choice-item');
      choiceItems.forEach(function (item, idx) {
        var actions = document.createElement('span');
        actions.className = 'choice-item-actions';
        actions.innerHTML =
          '<button class="btn btn-link choice-edit-btn" data-idx="' + idx + '" title="Edit">E</button>' +
          '<button class="btn btn-link choice-del-btn" data-idx="' + idx + '" title="Delete" style="color:var(--error)">X</button>';
        item.appendChild(actions);
      });

      dom.inspectorChoices.querySelectorAll('.choice-edit-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (window.editor && window.editor.editChoice) window.editor.editChoice(name, parseInt(btn.getAttribute('data-idx'), 10));
        });
      });
      dom.inspectorChoices.querySelectorAll('.choice-del-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var idx = parseInt(btn.getAttribute('data-idx'), 10);
          var choice = knot.choices[idx];
          if (window.editor && window.editor.showConfirmDialog) {
            window.editor.showConfirmDialog('Delete Choice', 'Delete choice "' + (choice ? choice.text : '') + '"?', '', function () {
              if (window.editor.deleteChoice) window.editor.deleteChoice(name, idx);
            });
          }
        });
      });
    }

    // Add delete buttons to variable items
    if (dom.inspectorVarsSet) {
      var varItems = dom.inspectorVarsSet.querySelectorAll('.var-item');
      varItems.forEach(function (item) {
        var varName = item.querySelector('.var-name');
        if (varName) {
          var vn = varName.textContent;
          var actions = document.createElement('span');
          actions.className = 'var-item-actions';
          actions.innerHTML =
            '<button class="btn btn-link var-del-btn" data-var="' + escapeHtml(vn) + '" title="Delete" style="color:var(--error)">X</button>';
          item.appendChild(actions);
        }
      });

      dom.inspectorVarsSet.querySelectorAll('.var-del-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var vn = btn.getAttribute('data-var');
          if (window.editor && window.editor.showConfirmDialog) {
            window.editor.showConfirmDialog('Delete Variable Mutation', 'Remove "' + vn + '" mutation from this knot?', '', function () {
              if (window.editor.deleteVarMutation) window.editor.deleteVarMutation(name, vn);
            });
          }
        });
      });
    }
  });

  // ── Public API ───────────────────────────────────────────

  window.storyInspector = {
    selectKnot: selectKnot,
    selectKnotQuiet: selectKnotQuiet,
    showKnotInspector: showKnotInspector,
    showMultiInspector: showMultiInspector,
    showEdgeInspector: showEdgeInspector,
    clearInspector: clearInspector,
    findIncomingConnections: findIncomingConnections
  };

  console.log('[TellStory] inspector.js loaded');
})();
