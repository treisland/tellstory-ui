/* ============================================================
   TellStory Characters — Panel, Portraits, Heatmap
   Extracted from editor.js monolith.
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var dom = window.TSCore.dom;
  var escapeHtml = window.TSCore.escapeHtml;
  var getTypeDisplayName = window.TSCore.getTypeDisplayName;
  var getKnotMeta = window.TSCore.getKnotMeta;

  // Character colors for auto-discovery
  var CHARACTER_COLORS = ['#4A90D9', '#E74C3C', '#50C878', '#F39C12', '#9B59B6', '#1ABC9C', '#E67E22', '#3498DB', '#E91E63', '#00BCD4'];
  var KNOWN_CHARACTERS = [];
  var CHAR_STORAGE_PREFIX = 'tellstory_characters_';

  // ── Character Data Persistence ────────────────────────────

  function getCharacterStorageKey(fileName) {
    if (state.projectId) return state.projectId;
    return (fileName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function saveCharacterData() {
    var fileName = state.fileName;
    if ((!fileName && !state.projectId) || !state.characters) return;
    var key = getCharacterStorageKey(fileName);
    var data = {};
    state.characters.forEach(function (ch) {
      if (!ch.key) return;
      var entry = {};
      if (ch.portraits && Object.keys(ch.portraits).length > 0) entry.portraits = ch.portraits;
      if (ch.color) entry.color = ch.color;
      if (ch.shortName) entry.shortName = ch.shortName;
      if (ch.role) entry.role = ch.role;
      if (ch.relationship !== undefined && ch.relationship !== null) entry.relationship = ch.relationship;
      if (Object.keys(entry).length > 0) data[ch.key] = entry;
    });
    try {
      if (window.tellstoryProjectStore) {
        window.tellstoryProjectStore.setValue('characters', key, data);
      } else {
        localStorage.setItem(CHAR_STORAGE_PREFIX + key, JSON.stringify(data));
      }
    } catch (e) {
      console.warn('[Characters] save failed:', e.message);
    }
  }

  function restoreCharacterData() {
    var fileName = state.fileName;
    if ((!fileName && !state.projectId) || !state.characters) return;
    var key = getCharacterStorageKey(fileName);
    var legacyKey = fileName ? fileName.replace(/[^a-zA-Z0-9_-]/g, '_') : '';
    try {
      var data = null;
      if (window.tellstoryProjectStore) {
        data = window.tellstoryProjectStore.getValue('characters', key);
        if (!data && legacyKey && legacyKey !== key) {
          data = window.tellstoryProjectStore.getValue('characters', legacyKey);
          if (data) window.tellstoryProjectStore.setValue('characters', key, data);
        }
      } else {
        var raw = localStorage.getItem(CHAR_STORAGE_PREFIX + key) || (legacyKey ? localStorage.getItem(CHAR_STORAGE_PREFIX + legacyKey) : null);
        data = raw ? JSON.parse(raw) : null;
      }
      if (!data) return;
      state.characters.forEach(function (ch) {
        var saved = data[ch.key];
        if (!saved) return;
        if (saved.portraits) {
          ch.portraits = ch.portraits || {};
          Object.keys(saved.portraits).forEach(function (tier) {
            if (!ch.portraits[tier]) ch.portraits[tier] = saved.portraits[tier];
          });
        }
        if (saved.color && !ch.color) ch.color = saved.color;
        if (saved.shortName && !ch.shortName) ch.shortName = saved.shortName;
        if (saved.role && !ch.role) ch.role = saved.role;
        if (saved.relationship !== undefined && ch.relationship === null) ch.relationship = saved.relationship;
      });
      // Restore characters that exist in saved data but not in current state
      // (user-created characters that aren't in Ink tags)
      Object.keys(data).forEach(function (savedKey) {
        var exists = state.characters.some(function (c) { return c.key === savedKey; });
        if (!exists && data[savedKey].portraits) {
          state.characters.push({
            key: savedKey,
            name: savedKey.charAt(0).toUpperCase() + savedKey.slice(1),
            shortName: data[savedKey].shortName || '',
            role: data[savedKey].role || '',
            color: data[savedKey].color || CHARACTER_COLORS[state.characters.length % CHARACTER_COLORS.length],
            relationship: data[savedKey].relationship !== undefined ? data[savedKey].relationship : null,
            portraits: data[savedKey].portraits,
            knots: []
          });
        }
      });
    } catch (e) {
      console.warn('[Characters] restore failed:', e.message);
    }
  }


function renderCharacters() {
  if (!state.parsedData || !state.parsedData.knots) {
    dom.charactersEmpty.style.display = '';
    dom.charactersList.innerHTML = '';
    return;
  }

  var knots = state.parsedData.knots;
  var variables = state.parsedData.variables || {};

  // Build character data — auto-discover from story content
  var characters = {};

  function ensureChar(name) {
    var cap = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
    if (!characters[cap]) characters[cap] = { name: cap, relationship: null, knots: [] };
    return cap;
  }

  // 1. Discover from CHARACTER: tags on knots
  Object.keys(knots).forEach(function (knotName) {
    var tags = knots[knotName].tags || [];
    tags.forEach(function (tag) {
      var match = tag.match(/^CHARACTER:\s*(.+)$/i);
      if (match) ensureChar(match[1].trim());
    });
  });

  // 2. Discover from relationship/trust variables (relationship_X, trust_X)
  Object.keys(variables).forEach(function (varName) {
    var match = varName.match(/^(?:relationship|trust|loyalty|rep)_(\w+)$/i);
    if (match) {
      var cap = ensureChar(match[1]);
      characters[cap].relationship = variables[varName];
    }
  });

  // 3. Include manually-added KNOWN_CHARACTERS
  KNOWN_CHARACTERS.forEach(function (charName) {
    ensureChar(charName);
  });

  // 4. Include characters from state.characters (user-created via form)
  (state.characters || []).forEach(function (ch) {
    if (ch.name) ensureChar(ch.name);
  });

  // Scan knots for character mentions
  Object.keys(knots).forEach(function (knotName) {
    var rawContent = knots[knotName].content;
    var content = (Array.isArray(rawContent) ? rawContent.join('\n') : (rawContent || '')).toLowerCase();
    Object.keys(characters).forEach(function (charName) {
      if (content.indexOf(charName.toLowerCase()) !== -1) {
        characters[charName].knots.push(knotName);
      }
    });
  });

  // Filter to characters that actually appear in this story
  var activeCharacters = Object.values(characters).filter(function (c) {
    return c.knots.length > 0 || c.relationship !== null;
  });

  if (activeCharacters.length === 0) {
    dom.charactersEmpty.style.display = '';
    dom.charactersList.innerHTML = '';
    return;
  }

  dom.charactersEmpty.style.display = 'none';

  var html = '';
  activeCharacters.sort(function (a, b) { return a.name.localeCompare(b.name); });

  activeCharacters.forEach(function (char) {
    html += '<div class="character-card">';
    html += '<div class="character-card-header">';

    // Show portrait thumbnail if available
    var portraitSrc = getCharacterPortrait(char.name);
    if (portraitSrc) {
      html += '<img class="character-card-portrait" src="../' + escapeHtml(portraitSrc) + '" alt="" onerror="this.style.display=\'none\'">';
    }

    html += '<span class="character-name">' + escapeHtml(char.name) + '</span>';
    if (char.relationship !== null && char.relationship !== undefined) {
      var relVal = typeof char.relationship === 'object' ? char.relationship.initial : char.relationship;
      html += '<span class="character-relationship">rel: ' + relVal + '</span>';
    }
    html += '<button class="btn btn-small character-studio-link" data-character-studio="' + escapeHtml(char.name) + '">Studio</button>';
    html += '</div>';

    if (char.knots.length > 0) {
      html += '<div class="character-knots">';
      // Show up to 10 knots
      var displayKnots = char.knots.slice(0, 10);
      displayKnots.forEach(function (knotName) {
        html += '<span class="character-knot-link" data-knot="' + escapeHtml(knotName) + '">' + escapeHtml(knotName) + '</span>';
      });
      if (char.knots.length > 10) {
        html += '<span class="character-knot-link" style="cursor:default;color:var(--text-muted)">+' + (char.knots.length - 10) + ' more</span>';
      }
      html += '</div>';
    }

    html += '</div>';
  });

  dom.charactersList.innerHTML = html;

  // Bind clicks
  dom.charactersList.querySelectorAll('.character-knot-link[data-knot]').forEach(function (el) {
    el.addEventListener('click', function () {
      var knotName = el.getAttribute('data-knot');
      if (knotName) window.editor.selectKnot(knotName);
    });
  });
  dom.charactersList.querySelectorAll('.character-studio-link[data-character-studio]').forEach(function (el) {
    el.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var charName = el.getAttribute('data-character-studio');
      if (charName && window.characterStudio && window.characterStudio.openCharacter) {
        window.characterStudio.openCharacter(charName);
      }
    });
  });
}




function bindCharacterEvents() {
  var btnAdd = document.getElementById('btn-add-character');
  var btnHeatmap = document.getElementById('btn-char-heatmap');

  if (btnAdd) {
    btnAdd.textContent = 'Open Character Studio';
    btnAdd.addEventListener('click', function () {
      if (window.workspace) window.workspace.switchTo('characters');
      if (window.characterStudio && window.characterStudio.refresh) window.characterStudio.refresh();
    });
  }

  if (btnHeatmap) {
    btnHeatmap.addEventListener('click', function () {
      state.heatmapActive = !state.heatmapActive;
      btnHeatmap.classList.toggle('btn-primary', state.heatmapActive);
      btnHeatmap.classList.toggle('btn-secondary', !state.heatmapActive);
      if (!state.heatmapActive) {
        state.heatmapCharacter = null;
        var graphCy = window.storyGraph && window.storyGraph.getCy();
        if (graphCy) {
          graphCy.elements().removeClass('highlighted dimmed');
        }
      }
      renderCharacters();
    });
  }

  // Character form modal
  var formModal = document.getElementById('character-form-modal');
  if (!formModal) return;

  var btnSave = document.getElementById('character-form-save');
  var btnCancel = document.getElementById('character-form-cancel');
  var btnClose = document.getElementById('character-form-close');
  var backdrop = formModal.querySelector('.node-editor-backdrop');

  function closeForm() {
    formModal.hidden = true;
  }

  btnCancel && btnCancel.addEventListener('click', closeForm);
  btnClose && btnClose.addEventListener('click', closeForm);
  backdrop && backdrop.addEventListener('click', closeForm);

  btnSave && btnSave.addEventListener('click', function () {
    saveCharacterForm();
  });

  // Auto-generate key from display name
  var nameInput = document.getElementById('char-display-name');
  var keyInput = document.getElementById('char-key');
  if (nameInput && keyInput) {
    nameInput.addEventListener('input', function () {
      if (state.editingCharacterIdx === -1) {
        var name = nameInput.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');
        keyInput.value = name;
      }
    });
  }
}

function openCharacterForm(editIdx) {
  var formModal = document.getElementById('character-form-modal');
  if (!formModal) return;

  state.editingCharacterIdx = editIdx;
  var title = document.getElementById('character-form-title');
  var errorEl = document.getElementById('character-form-error');
  errorEl.hidden = true;

  var nameInput = document.getElementById('char-display-name');
  var keyInput = document.getElementById('char-key');
  var shortInput = document.getElementById('char-short-name');
  var roleInput = document.getElementById('char-role');
  var colorInput = document.getElementById('char-color');
  var relInput = document.getElementById('char-relationship');

  if (editIdx >= 0 && state.characters[editIdx]) {
    var ch = state.characters[editIdx];
    title.textContent = 'Edit Character';
    nameInput.value = ch.name || '';
    keyInput.value = ch.key || '';
    shortInput.value = ch.shortName || '';
    roleInput.value = ch.role || '';
    colorInput.value = ch.color || '#4A90D9';
    relInput.value = (ch.relationship !== null && ch.relationship !== undefined) ? ch.relationship : 0;
    renderPortraitGrid(ch.portraits || {}, ch.key);
  } else {
    title.textContent = 'Add Character';
    nameInput.value = '';
    keyInput.value = '';
    shortInput.value = '';
    roleInput.value = '';
    colorInput.value = CHARACTER_COLORS[state.characters.length % CHARACTER_COLORS.length];
    relInput.value = '0';
    renderPortraitGrid({}, '');
  }

  formModal.hidden = false;
  nameInput.focus();
}

function saveCharacterForm() {
  var nameInput = document.getElementById('char-display-name');
  var keyInput = document.getElementById('char-key');
  var shortInput = document.getElementById('char-short-name');
  var roleInput = document.getElementById('char-role');
  var colorInput = document.getElementById('char-color');
  var relInput = document.getElementById('char-relationship');
  var errorEl = document.getElementById('character-form-error');

  var displayName = (nameInput.value || '').trim();
  var key = (keyInput.value || '').trim().toLowerCase();
  var shortName = (shortInput.value || '').trim() || displayName.toUpperCase().split(' ')[0];
  var role = (roleInput.value || '').trim();
  var color = colorInput.value || '#4A90D9';
  var initialRel = parseInt(relInput.value, 10) || 0;

  if (!displayName) {
    errorEl.textContent = 'Display name is required.';
    errorEl.hidden = false;
    return;
  }
  if (!key || !key.match(/^\w+$/)) {
    errorEl.textContent = 'Key must be alphanumeric/underscores only.';
    errorEl.hidden = false;
    return;
  }

  var editIdx = state.editingCharacterIdx;
  var isEdit = (editIdx >= 0);

  // Check for duplicate key (unless editing same)
  var varName = 'relationship_' + key;
  if (!isEdit) {
    if (state.parsedData && state.parsedData.variables && state.parsedData.variables[varName]) {
      errorEl.textContent = 'A character with key "' + key + '" already exists.';
      errorEl.hidden = false;
      return;
    }
  }

  window.editor.pushUndo(isEdit ? 'edit character "' + displayName + '"' : 'add character "' + displayName + '"');

  if (!state.parsedData) {
    state.parsedData = { knots: {}, variables: {}, startKnot: 'start', metadata: {} };
  }
  if (!state.parsedData.variables) {
    state.parsedData.variables = {};
  }

  if (isEdit && state.characters[editIdx]) {
    var oldKey = state.characters[editIdx].key;
    var oldVarName = 'relationship_' + oldKey;

    // Rename variable if key changed
    if (oldKey !== key) {
      // Delete old variable
      delete state.parsedData.variables[oldVarName];

      // Rename in all knot sources
      var oldPattern = new RegExp('relationship_' + escapeRegex(oldKey), 'g');
      var knots = state.parsedData.knots;
      Object.keys(knots).forEach(function (kn) {
        if (knots[kn].rawSource) {
          knots[kn].rawSource = knots[kn].rawSource.replace(oldPattern, 'relationship_' + key);
        }
      });
    }

    var portraits = collectPortraitData();
    state.characters[editIdx] = {
      name: displayName,
      key: key,
      shortName: shortName,
      role: role,
      color: color,
      relationship: initialRel,
      portraits: portraits,
      knots: state.characters[editIdx].knots || []
    };
  } else {
    var portraits = collectPortraitData();
    state.characters.push({
      name: displayName,
      key: key,
      shortName: shortName,
      role: role,
      color: color,
      relationship: initialRel,
      portraits: portraits,
      knots: []
    });
  }

  // Update/add variable
  state.parsedData.variables[varName] = {
    initial: String(initialRel),
    type: 'number',
    line: 0
  };

  // Also add to KNOWN_CHARACTERS if not present
  var capName = displayName.split(' ')[0];
  if (KNOWN_CHARACTERS.indexOf(capName) === -1) {
    KNOWN_CHARACTERS.push(capName);
  }

  document.getElementById('character-form-modal').hidden = true;
  saveCharacterData();
  window.editor.reprocessAfterEdit();
  window.editor.showToast(isEdit ? 'Updated character "' + displayName + '"' : 'Added character "' + displayName + '"');
}


// Check if a string is an embedded data URL
function isDataUrl(str) {
  return str && str.indexOf('data:') === 0;
}

// Resolve portrait src for display — asset refs, data URLs, or file paths
function portraitSrc(value) {
  if (!value) return '';
  if (value.indexOf('#asset:') === 0) {
    // Try synchronous cache first
    if (window.assetStore) {
      var cached = window.assetStore.resolveSync(value);
      if (cached) return cached;
    }
    return '';
  }
  if (isDataUrl(value)) return value;
  return '../' + value;
}

function renderPortraitGrid(portraits, charKey) {
  var grid = document.getElementById('portrait-grid');
  if (!grid) return;

  portraits = portraits || {};
  var html = '';

  // Show only tiers this character has — no hardcoded defaults
  var tiers = Object.keys(portraits);
  // Ensure 'default' is first if present
  if (tiers.indexOf('default') > 0) {
    tiers.splice(tiers.indexOf('default'), 1);
    tiers.unshift('default');
  }
  // If no tiers at all, show just 'default' as a starting point
  if (tiers.length === 0) {
    tiers = ['default'];
  }

  tiers.forEach(function (tier) {
    var value = portraits[tier] || '';
    var isEmbed = isDataUrl(value);
    var isAssetRef = value && value.indexOf('#asset:') === 0;
    html += '<div class="portrait-row" data-tier="' + escapeHtml(tier) + '">';
    html += '<span class="portrait-tier-name">' + escapeHtml(tier) + '</span>';

    if (value) {
      var previewSrc = portraitSrc(value);
      html += '<img class="portrait-preview" data-tier="' + escapeHtml(tier) + '" src="' + escapeHtml(previewSrc) + '" alt="' + escapeHtml(tier) + '" onerror="this.className=\'portrait-preview-empty\';this.innerHTML=\'?\';this.src=\'\'">';
    } else {
      html += '<span class="portrait-preview-empty">+</span>';
    }

    // Asset store refs: show label, hidden input with ref
    if (isAssetRef) {
      html += '<span class="portrait-embedded-label">Asset store</span>';
      html += '<input class="portrait-path" type="hidden" value="' + escapeHtml(value) + '" data-tier="' + escapeHtml(tier) + '">';
    } else if (isEmbed) {
      html += '<span class="portrait-embedded-label">Embedded image</span>';
      html += '<input class="portrait-path" type="hidden" value="' + escapeHtml(value) + '" data-tier="' + escapeHtml(tier) + '">';
    } else {
      html += '<input class="portrait-path" type="text" value="' + escapeHtml(value) + '" placeholder="Browse or enter path..." data-tier="' + escapeHtml(tier) + '">';
    }

    html += '<label class="portrait-upload-btn">Browse<input type="file" accept="image/*" data-tier="' + escapeHtml(tier) + '" hidden></label>';

    // All tiers except 'default' can be removed
    if (tier !== 'default') {
      html += '<button class="portrait-remove-btn" data-tier="' + escapeHtml(tier) + '" title="Remove tier">&times;</button>';
    }

    html += '</div>';
  });

  grid.innerHTML = html;

  // Resolve #asset: refs async for preview images
  if (window.assetStore) {
    tiers.forEach(function (tier) {
      var value = portraits[tier] || '';
      if (value.indexOf('#asset:') !== 0) return;
      window.assetStore.resolve(value, function (err, src) {
        if (!src) return;
        var img = grid.querySelector('img.portrait-preview[data-tier="' + tier + '"]');
        if (img) img.src = src;
      });
    });
  }

  // Bind file inputs — import via asset store
  grid.querySelectorAll('input[type="file"]').forEach(function (fileInput) {
    fileInput.addEventListener('change', function (e) {
      var tier = fileInput.getAttribute('data-tier');
      if (!e.target.files.length) return;
      var file = e.target.files[0];
      var ck = document.getElementById('char-key').value.trim() || '';

      if (window.assetStore) {
        // Import into IndexedDB asset store
        window.assetStore.importFile(file, {
          tags: ['portrait', ck || 'character'],
          category: 'image',
          scope: 'global'
        }, function (err, meta) {
          if (!meta) return;
          var ref = '#asset:' + meta.id;

          // Store asset ref in the hidden/text input
          var pathInput = grid.querySelector('input.portrait-path[data-tier="' + tier + '"]');
          if (pathInput) pathInput.value = ref;

          // Resolve for display, then re-render
          window.assetStore.resolve(ref, function (err2, src) {
            var currentPortraits = collectPortraitData();
            currentPortraits[tier] = ref;
            renderPortraitGrid(currentPortraits, ck);
          });
        });
      } else {
        alert('Asset store not available. Please refresh the page and try again.');
      }
    });
  });

  // Bind path input changes to update preview (for manual file path entry)
  grid.querySelectorAll('input.portrait-path[type="text"]').forEach(function (input) {
    input.addEventListener('change', function () {
      var row = input.closest('.portrait-row');
      var preview = row.querySelector('.portrait-preview, .portrait-preview-empty');
      if (preview && input.value) {
        var img = document.createElement('img');
        img.className = 'portrait-preview';
        img.src = portraitSrc(input.value);
        img.alt = input.getAttribute('data-tier');
        img.onerror = function () { img.className = 'portrait-preview-empty'; img.innerHTML = '?'; img.src = ''; };
        preview.replaceWith(img);
      }
    });
  });

  // Bind remove buttons for custom tiers
  grid.querySelectorAll('.portrait-remove-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var row = btn.closest('.portrait-row');
      if (row) row.remove();
    });
  });

  // Bind "Add portrait tier" button
  var addBtn = document.getElementById('btn-add-portrait-tier');
  if (addBtn) {
    // Remove old listeners
    var newAddBtn = addBtn.cloneNode(true);
    addBtn.parentNode.replaceChild(newAddBtn, addBtn);
    newAddBtn.addEventListener('click', function () {
      var tierName = prompt('Enter tier name (e.g., "scared", "confident", "damage_control"):');
      if (!tierName) return;
      tierName = tierName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (!tierName) return;

      // Check if already exists
      if (grid.querySelector('[data-tier="' + tierName + '"]')) {
        alert('Tier "' + tierName + '" already exists.');
        return;
      }

      var currentPortraits = collectPortraitData();
      currentPortraits[tierName] = '';
      var charKey = document.getElementById('char-key').value.trim() || '';
      renderPortraitGrid(currentPortraits, charKey);
    });
  }
}

function collectPortraitData() {
  var grid = document.getElementById('portrait-grid');
  if (!grid) return {};
  var portraits = {};
  grid.querySelectorAll('input.portrait-path').forEach(function (input) {
    var tier = input.getAttribute('data-tier');
    var path = input.value.trim();
    if (tier && path) {
      portraits[tier] = path;
    }
  });
  return portraits;
}

function getCharacterPortrait(charName) {
  if (!state.characters) return null;
  var ch = state.characters.find(function (c) {
    return c.name === charName || c.name.split(' ')[0] === charName;
  });
  if (ch && ch.portraits && ch.portraits['default']) {
    return ch.portraits['default'];
  }
  return null;
}

// Try to load portrait/character data from a project's characters.js
function loadPortraitsFromProject() {
  if (!projectConfig.charactersPath) return;
  fetch(projectConfig.charactersPath)
    .then(function (resp) { return resp.ok ? resp.text() : ''; })
    .then(function (text) {
      if (!text) return;

      // Parse each character profile block individually
      // Match top-level keys in CHARACTER_PROFILES: key: { ... }
      // We need to handle nested braces, so use a manual brace counter
      var startMatch = text.match(/CHARACTER_PROFILES\s*=\s*\{/);
      if (!startMatch) return;

      var pos = startMatch.index + startMatch[0].length;
      var len = text.length;

      while (pos < len) {
        // Skip whitespace and commas
        while (pos < len && /[\s,]/.test(text[pos])) pos++;
        if (pos >= len || text[pos] === '}') break;

        // Match key: {
        var keyMatch = text.substring(pos).match(/^(\w+)\s*:\s*\{/);
        if (!keyMatch) break;

        var charKey = keyMatch[1];
        pos += keyMatch[0].length;

        // Find matching closing brace (handle nesting)
        var depth = 1;
        var blockStart = pos;
        while (pos < len && depth > 0) {
          if (text[pos] === '{') depth++;
          else if (text[pos] === '}') depth--;
          pos++;
        }
        var blockContent = text.substring(blockStart, pos - 1);

        // Extract fields from this character block
        var nameMatch = blockContent.match(/name:\s*'([^']+)'/);
        var roleMatch = blockContent.match(/role:\s*'([^']+)'/);
        var colorMatch = blockContent.match(/color:\s*'([^']+)'/);
        var variableMatch = blockContent.match(/variable:\s*'([^']+)'/);
        var initialMatch = blockContent.match(/initial:\s*'([^']+)'/);
        var startValueMatch = blockContent.match(/startValue:\s*(\d+|null)/);

        // Extract portraits
        var portraits = {};
        var portraitsMatch = blockContent.match(/portraits:\s*\{([^}]+)\}/);
        if (portraitsMatch) {
          var pathRegex = /(\w+):\s*'([^']+)'/g;
          var pm;
          while ((pm = pathRegex.exec(portraitsMatch[1])) !== null) {
            portraits[pm[1]] = pm[2];
          }
        }

        var charName = nameMatch ? nameMatch[1] : charKey.charAt(0).toUpperCase() + charKey.slice(1);
        var charRole = roleMatch ? roleMatch[1] : '';
        var charColor = colorMatch ? colorMatch[1] : '#4A90D9';
        var varName = variableMatch ? variableMatch[1] : null;
        var startVal = startValueMatch ? startValueMatch[1] : '0';

        // Find or create character in state
        var existing = state.characters.find(function (c) { return c.key === charKey; });
        if (!existing) {
          // Check if matched by variable name (e.g., doug uses relationship_editor)
          if (varName) {
            existing = state.characters.find(function (c) {
              return 'relationship_' + c.key === varName;
            });
          }
        }

        if (existing) {
          // Update existing with game data
          existing.name = charName;
          if (charRole) existing.role = charRole;
          existing.color = charColor;
          if (Object.keys(portraits).length > 0) existing.portraits = portraits;
          if (initialMatch) existing.shortName = initialMatch[1];
        } else {
          // Add new character (e.g., Marcus who has no relationship variable)
          state.characters.push({
            name: charName,
            key: charKey,
            shortName: initialMatch ? initialMatch[1] : charKey.charAt(0).toUpperCase(),
            role: charRole,
            color: charColor,
            relationship: (startVal && startVal !== 'null') ? startVal : null,
            portraits: portraits,
            knots: []
          });
          // Add to known characters list
          var firstName = charName.split(' ')[0];
          if (KNOWN_CHARACTERS.indexOf(firstName) === -1) {
            KNOWN_CHARACTERS.push(firstName);
          }
        }
      }

      // Re-render to show all characters with portraits
      renderCharacters();
    })
    .catch(function (e) { console.warn('Could not load characters.js:', e); });
}

function deleteCharacter(charIdx) {
  if (charIdx < 0 || !state.characters[charIdx]) return;
  var ch = state.characters[charIdx];

  var knotList = ch.knots || [];
  var details = '';
  if (knotList.length > 0) {
    details = 'This character appears in these knots:\n' + knotList.join(', ');
  }

  window.editor.showConfirmDialog(
    'Delete Character',
    'Delete character "' + ch.name + '"? This will remove the relationship variable.',
    details,
    function () {
      window.editor.pushUndo('delete character "' + ch.name + '"');

      var varName = 'relationship_' + ch.key;
      if (state.parsedData && state.parsedData.variables) {
        delete state.parsedData.variables[varName];
      }

      // Optionally remove mutations from knots
      if (state.parsedData && state.parsedData.knots) {
        var knots = state.parsedData.knots;
        Object.keys(knots).forEach(function (kn) {
          if (knots[kn].rawSource) {
            var pattern = new RegExp('^\\s*~\\s+' + escapeRegex(varName) + '\\s*[=+\\-].*$', 'gm');
            knots[kn].rawSource = knots[kn].rawSource.replace(pattern, '').replace(/\n\n\n+/g, '\n\n');
          }
        });
      }

      state.characters.splice(charIdx, 1);
      saveCharacterData();
      window.editor.reprocessAfterEdit();
      window.editor.showToast('Deleted character "' + ch.name + '"');
    }
  );
}


// Save original renderCharacters before overriding

renderCharacters = function () {
  if (!state.parsedData || !state.parsedData.knots) {
    dom.charactersEmpty && (dom.charactersEmpty.style.display = '');
    dom.charactersList && (dom.charactersList.innerHTML = '');
    return;
  }

  var knots = state.parsedData.knots;
  var variables = state.parsedData.variables || {};

  // Auto-discover characters from the loaded story
  var characterMap = {};
  var colorIdx = state.characters.length;

  function ensureCharMap(charKey, charName, relationship) {
    charKey = charKey.toLowerCase();
    if (!charName) charName = charKey.charAt(0).toUpperCase() + charKey.slice(1);
    // Check state.characters first
    var existing = state.characters.find(function (c) { return c.key === charKey; });
    if (existing) {
      if (relationship !== undefined) existing.relationship = relationship;
      return;
    }
    if (!characterMap[charKey]) {
      characterMap[charKey] = {
        name: charName,
        key: charKey,
        shortName: charName.toUpperCase(),
        role: '',
        color: CHARACTER_COLORS[(colorIdx++) % CHARACTER_COLORS.length],
        relationship: relationship !== undefined ? relationship : null,
        knots: []
      };
    } else if (relationship !== undefined) {
      characterMap[charKey].relationship = relationship;
    }
  }

  // 1. Discover from CHARACTER: tags on knots
  Object.keys(knots).forEach(function (knotName) {
    var tags = knots[knotName].tags || [];
    tags.forEach(function (tag) {
      var match = tag.match(/^CHARACTER:\s*(.+)$/i);
      if (match) ensureCharMap(match[1].trim());
    });
  });

  // 2. Discover from relationship/trust/loyalty/rep variables
  Object.keys(variables).forEach(function (varName) {
    var match = varName.match(/^(?:relationship|trust|loyalty|rep)_(\w+)$/i);
    if (match) {
      var val = variables[varName];
      var initial = (typeof val === 'object' && val !== null) ? val.initial : val;
      ensureCharMap(match[1], null, initial);
    }
  });

  // 3. Include KNOWN_CHARACTERS (only adds if not already found)
  KNOWN_CHARACTERS.forEach(function (name) {
    ensureCharMap(name.toLowerCase(), name);
  });

  // Merge discovered characters into state.characters
  Object.keys(characterMap).forEach(function (key) {
    var exists = state.characters.some(function (c) { return c.key === key; });
    if (!exists) {
      state.characters.push(characterMap[key]);
    }
  });

  // Restore saved character data (portraits, colors, etc.) from localStorage
  restoreCharacterData();

  // Scan knots for character mentions
  state.characters.forEach(function (ch) {
    ch.knots = [];
    ch.mentionCounts = {};
    Object.keys(knots).forEach(function (knotName) {
      var content = (knots[knotName].rawSource || '').toLowerCase();
      var namePattern = new RegExp(ch.name.toLowerCase().split(' ')[0], 'gi');
      var matches = content.match(namePattern);
      if (matches && matches.length > 0) {
        ch.knots.push(knotName);
        ch.mentionCounts[knotName] = matches.length;
      }
    });
  });

  // Filter to characters that appear or have relationship
  var activeCharacters = state.characters.filter(function (c) {
    return c.knots.length > 0 || c.relationship !== null;
  });

  if (activeCharacters.length === 0 && state.characters.length === 0) {
    dom.charactersEmpty && (dom.charactersEmpty.style.display = '');
    dom.charactersList && (dom.charactersList.innerHTML = '');
    return;
  }

  dom.charactersEmpty && (dom.charactersEmpty.style.display = 'none');

  var html = '';
  activeCharacters.sort(function (a, b) { return a.name.localeCompare(b.name); });

  activeCharacters.forEach(function (ch, displayIdx) {
    // Find actual index in state.characters
    var actualIdx = state.characters.indexOf(ch);
    var isHeatmapTarget = state.heatmapActive && state.heatmapCharacter === actualIdx;

    html += '<div class="character-card' + (isHeatmapTarget ? ' heatmap-active' : '') + '" data-char-idx="' + actualIdx + '">';
    html += '<div class="character-card-header">';
    // Portrait thumbnail - prefer Character Studio visual packs, then legacy portraits.
    var packedImage = window.characterStudioData && window.characterStudioData.resolveCharacterImage ? window.characterStudioData.resolveCharacterImage(ch.key || ch.name, 'default') : null;
    var defaultPortrait = (packedImage && packedImage.assetRef) || (ch.portraits && ch.portraits['default']);
    if (defaultPortrait) {
      var thumbSrc = portraitSrc(defaultPortrait);
      html += '<img class="character-card-portrait" data-char-idx="' + actualIdx + '" src="' + escapeHtml(thumbSrc) + '" alt="" onerror="this.style.display=\'none\'" style="width:24px;height:24px;border-radius:50%;object-fit:cover;border:2px solid ' + (ch.color || '#4A90D9') + ';flex-shrink:0">';
    } else {
      html += '<span class="character-color-dot" style="background:' + (ch.color || '#4A90D9') + '"></span>';
    }
    html += '<span class="character-name">' + escapeHtml(ch.name) + '</span>';
    if (ch.relationship !== null && ch.relationship !== undefined) {
      html += '<span class="character-relationship">rel: ' + ch.relationship + '</span>';
    }
    html += '<span class="character-knot-count">' + ch.knots.length + ' knots</span>';
    html += '<span class="character-card-actions">';
    html += '<button class="btn btn-link char-edit-btn" data-idx="' + actualIdx + '" title="Open in Character Studio">Studio</button>';
    html += '<button class="btn btn-link char-delete-btn" data-idx="' + actualIdx + '" title="Remove from Character Studio" style="color:var(--error)">Remove</button>';
    html += '</span>';
    html += '</div>';

    if (ch.role) {
      html += '<div class="character-meta">' + escapeHtml(ch.role) + '</div>';
    }

    // Knot links hidden — character knot count shown in header

    html += '</div>';
  });

  dom.charactersList.innerHTML = html;

  // Resolve #asset: portrait refs async for character cards
  if (window.assetStore) {
    state.characters.forEach(function (ch, idx) {
      var packedImage = window.characterStudioData && window.characterStudioData.resolveCharacterImage ? window.characterStudioData.resolveCharacterImage(ch.key || ch.name, 'default') : null;
      var portrait = (packedImage && packedImage.assetRef) || (ch.portraits && ch.portraits['default']);
      if (!portrait || portrait.indexOf('#asset:') !== 0) return;
      window.assetStore.resolve(portrait, function (err, src) {
        if (!src) return;
        var img = dom.charactersList.querySelector('img.character-card-portrait[data-char-idx="' + idx + '"]');
        if (img) img.src = src;
      });
    });
  }

  // Bind clicks
  dom.charactersList.querySelectorAll('.character-knot-link[data-knot]').forEach(function (el) {
    el.addEventListener('click', function () {
      var knotName = el.getAttribute('data-knot');
      if (knotName) window.editor.selectKnot(knotName);
    });
  });

  dom.charactersList.querySelectorAll('.char-edit-btn').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var idx = parseInt(el.getAttribute('data-idx'), 10);
      openInCharacterStudio(idx);
    });
  });

  dom.charactersList.querySelectorAll('.char-delete-btn').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var idx = parseInt(el.getAttribute('data-idx'), 10);
      openInCharacterStudio(idx);
      if (window.editor && window.editor.showToast) window.editor.showToast('Remove character worksheets from Character Studio. Story-tagged characters remain until # CHARACTER tags change.');
    });
  });

  // Heatmap click: click on character card to highlight
  if (state.heatmapActive) {
    dom.charactersList.querySelectorAll('.character-card').forEach(function (card) {
      card.style.cursor = 'pointer';
      card.addEventListener('click', function () {
        var idx = parseInt(card.getAttribute('data-char-idx'), 10);
        activateHeatmap(idx);
      });
    });
  }
};

function openInCharacterStudio(charIdx) {
  var ch = state.characters && state.characters[charIdx];
  if (!ch) return;
  if (window.characterStudio && window.characterStudio.openCharacter) {
    window.characterStudio.openCharacter(ch.name || ch.key);
  } else if (window.workspace) {
    window.workspace.switchTo('characters');
  }
}

function activateHeatmap(charIdx) {
  if (!state.heatmapActive) return;
  var ch = state.characters[charIdx];
  if (!ch) return;

  state.heatmapCharacter = charIdx;

  var graphCy = window.storyGraph && window.storyGraph.getCy();
  if (!graphCy) return;

  graphCy.elements().addClass('dimmed').removeClass('highlighted');

  // Get max mention count for intensity scaling
  var maxMentions = 1;
  Object.keys(ch.mentionCounts || {}).forEach(function (kn) {
    if (ch.mentionCounts[kn] > maxMentions) maxMentions = ch.mentionCounts[kn];
  });

  (ch.knots || []).forEach(function (knotName) {
    var node = graphCy.getElementById(knotName);
    if (node && !node.empty()) {
      node.removeClass('dimmed').addClass('highlighted');
      var count = (ch.mentionCounts && ch.mentionCounts[knotName]) || 1;
      var intensity = 0.4 + (count / maxMentions) * 0.6;
      node.style('background-opacity', intensity);
    }
  });

  renderCharacters();
}

// Enhanced showKnotInspector override removed — now handled by
// inspector.js via TSCore.on('inspector:shown') event subscription.



  // ── Public API ───────────────────────────────────────────

  window.storyCharacters = {
    renderCharacters: renderCharacters,
    getCharacterPortrait: getCharacterPortrait,
    bindCharacterEvents: bindCharacterEvents,
    openCharacterForm: openCharacterForm,
    deleteCharacter: deleteCharacter,
    activateHeatmap: activateHeatmap,
    loadPortraitsFromProject: loadPortraitsFromProject
  };

  console.log('[TellStory] characters.js loaded');
})();
