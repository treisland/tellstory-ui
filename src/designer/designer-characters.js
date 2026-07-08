/* ============================================================
   TellStory Designer — Character Expression System
   Sprite widgets auto-switch portraits by # MOOD: tag.
   Portrait manager, position presets, expression picker.
   Exposes: window.designerCharacters
   ============================================================ */
(function () {
  'use strict';

  var POSITION_PRESETS = {
    'far-left':  { x: 0,  y: 15, w: 18, h: 55 },
    'left':      { x: 5,  y: 10, w: 20, h: 60 },
    'center':    { x: 40, y: 10, w: 20, h: 60 },
    'right':     { x: 75, y: 10, w: 20, h: 60 },
    'far-right': { x: 82, y: 15, w: 18, h: 55 }
  };

  var DEFAULT_MOODS = ['default', 'happy', 'sad', 'angry', 'scared', 'surprised', 'thinking', 'neutral'];

  // ── Resolve Mood from Ink Tags ─────────────────────────────

  function resolveMood(content) {
    if (!content || !content.tagInfo) return 'default';
    var tags = content.tags || [];
    for (var i = 0; i < tags.length; i++) {
      var moodMatch = tags[i].match(/^MOOD:\s*(.+)$/i);
      if (moodMatch) return moodMatch[1].trim().toLowerCase();
    }
    return 'default';
  }

  // ── Resolve Character Portrait ─────────────────────────────

  function resolvePortrait(characterKey, mood) {
    if (window.characterStudioData && window.characterStudioData.resolveCharacterImage) {
      var packed = window.characterStudioData.resolveCharacterImage(characterKey, mood || 'default');
      if (packed && packed.assetRef) return packed.assetRef;
    }
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var ch = characters[i];
      var key = (ch.key || ch.name || '').toLowerCase();
      if (key === (characterKey || '').toLowerCase()) {
        var portraits = ch.portraits || {};
        return portraits[mood] || portraits['default'] || null;
      }
    }
    return null;
  }

  // ── Get Character List ─────────────────────────────────────

  function getCharacterList() {
    var map = {};
    if (window.characterStudioData) {
      var discovered = window.characterStudioData.discoverCharacters ? window.characterStudioData.discoverCharacters() : [];
      var worksheets = window.characterStudioData.getWorksheets ? window.characterStudioData.getWorksheets() : {};
      discovered.forEach(function (ch) { map[ch.id] = { key: ch.id, name: ch.displayName, moods: getMoodsForCharacter(ch.id) }; });
      Object.keys(worksheets).forEach(function (id) { map[id] = { key: id, name: worksheets[id].displayName || id, moods: getMoodsForCharacter(id) }; });
    }
    var characters = window.TSCore.state.characters || [];
    characters.forEach(function (ch) {
      var key = (ch.key || ch.name || '').toLowerCase();
      if (!map[key]) map[key] = { key: key, name: ch.name || ch.key || 'Unknown', moods: Object.keys(ch.portraits || { 'default': null }) };
    });
    return Object.keys(map).map(function (key) { return map[key]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  // ── Get Available Moods for Character ──────────────────────

  function getMoodsForCharacter(characterKey) {
    var moodMap = {};
    DEFAULT_MOODS.forEach(function (m) { moodMap[m] = true; });
    if (window.characterStudioData && window.characterStudioData.getCharacterImageMoods) {
      window.characterStudioData.getCharacterImageMoods(characterKey).forEach(function (m) { moodMap[m] = true; });
    }
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var key = (characters[i].key || characters[i].name || '').toLowerCase();
      if (key === (characterKey || '').toLowerCase()) {
        Object.keys(characters[i].portraits || { 'default': null }).forEach(function (m) { moodMap[m] = true; });
      }
    }
    return Object.keys(moodMap);
  }

  // ── Render Character/Sprite Property Panel ─────────────────

  function renderSpritePanel(container, widget, knotName, onPropertyChange) {
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Character</div>';

    // Character picker
    var chars = getCharacterList();
    var currentKey = (widget.binding && widget.binding.characterKey) || '';

    html += '<div class="ds-prop-row"><label class="ds-style-label">Character</label>';
    html += '<select class="ds-font-select" id="ds-sprite-char-select">';
    html += '<option value="">— Auto (from tags) —</option>';
    chars.forEach(function (ch) {
      html += '<option value="' + ch.key + '"' + (currentKey === ch.key ? ' selected' : '') + '>' + TSCore.escapeHtml(ch.name) + '</option>';
    });
    html += '</select></div>';

    // Mood picker
    var moods = currentKey ? getMoodsForCharacter(currentKey) : DEFAULT_MOODS;
    var currentMood = (widget.props && widget.props.mood) || 'default';

    html += '<div class="ds-prop-row"><label class="ds-style-label">Mood</label>';
    html += '<select class="ds-font-select" id="ds-sprite-mood-select">';
    moods.forEach(function (m) {
      html += '<option value="' + m + '"' + (currentMood === m ? ' selected' : '') + '>' + m + '</option>';
    });
    html += '</select></div>';

    // Flip X
    html += '<div class="ds-prop-row"><label class="ds-style-label">Flip</label>';
    html += '<label class="ds-toggle"><input type="checkbox" id="ds-sprite-flip"' + (widget.props && widget.props.flipX ? ' checked' : '') + '><span class="ds-toggle-slider"></span></label></div>';

    html += '</div>';

    // Position presets
    html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Position Presets</div>';
    html += '<div class="ds-position-presets">';
    Object.keys(POSITION_PRESETS).forEach(function (name) {
      html += '<button class="ds-position-preset-btn" data-preset="' + name + '" title="' + name + '">' + name.replace('-', '\n') + '</button>';
    });
    html += '</div></div>';

    if (currentKey) {
      html += renderVisualPackTray(currentKey, currentMood);
    }

    container.innerHTML = html;
    resolveTrayThumbs(container);
    bindSpriteEvents(container, widget, knotName, onPropertyChange);
  }

  function characterImages(characterKey) {
    if (!window.characterStudioData || !window.characterStudioData.getWorksheet || !window.characterStudioData.allImageEntries) return [];
    var ws = window.characterStudioData.getWorksheet(characterKey);
    return ws ? window.characterStudioData.allImageEntries(ws) : [];
  }

  function renderVisualPackTray(characterKey, currentMood) {
    var images = characterImages(characterKey);
    var suggested = [];
    var rest = [];
    images.forEach(function (img) {
      if ((currentMood && img.mood === currentMood) || img.isDefault) suggested.push(img);
      else rest.push(img);
    });
    images = suggested.concat(rest).slice(0, 12);
    var html = '<div class="ds-prop-group"><div class="ds-prop-group-title">Character Images</div>';
    if (!images.length) return html + '<div class="ds-prop-row"><span class="ds-prop-hint">Add images in Character Studio.</span></div></div>';
    html += '<div class="ds-character-image-tray">';
    images.forEach(function (img) {
      html += '<button type="button" class="ds-character-image-choice" data-character-image-ref="' + TSCore.escapeHtml(img.assetRef) + '" data-character-image-mood="' + TSCore.escapeHtml(img.mood || '') + '" title="' + TSCore.escapeHtml(img.label || img.assetRef) + '">' +
        '<span><img data-character-image-thumb="' + TSCore.escapeHtml(img.assetRef) + '" alt=""></span>' +
        '<em>' + TSCore.escapeHtml(img.mood || img.group || 'image') + '</em></button>';
    });
    html += '</div><div class="ds-prop-hint">Click an image to use it for this sprite.</div></div>';
    return html;
  }

  function resolveTrayThumbs(container) {
    if (!window.assetStore) return;
    var thumbs = container.querySelectorAll('[data-character-image-thumb]');
    for (var i = 0; i < thumbs.length; i++) {
      (function (img) {
        window.assetStore.resolve(img.getAttribute('data-character-image-thumb'), function (err, src) { if (src) img.src = src; });
      })(thumbs[i]);
    }
  }

  function bindSpriteEvents(container, widget, knotName, onPropertyChange) {
    var charSelect = container.querySelector('#ds-sprite-char-select');
    if (charSelect) {
      charSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'binding.characterKey', this.value || null);
      });
    }

    var moodSelect = container.querySelector('#ds-sprite-mood-select');
    if (moodSelect) {
      moodSelect.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.mood', this.value);
      });
    }

    var flipCheck = container.querySelector('#ds-sprite-flip');
    if (flipCheck) {
      flipCheck.addEventListener('change', function () {
        onPropertyChange(widget.id, 'props.flipX', this.checked);
      });
    }

    var imageBtns = container.querySelectorAll('[data-character-image-ref]');
    for (var b = 0; b < imageBtns.length; b++) {
      imageBtns[b].addEventListener('click', function () {
        var ref = this.getAttribute('data-character-image-ref');
        var mood = this.getAttribute('data-character-image-mood');
        if (mood) onPropertyChange(widget.id, 'props.mood', mood);
        onPropertyChange(widget.id, 'props.assetRef', ref);
        if (window.designerPanel) window.designerPanel.refreshPreview();
      });
    }

    var presetBtns = container.querySelectorAll('.ds-position-preset-btn');
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function () {
        var preset = POSITION_PRESETS[this.dataset.preset];
        if (preset) {
          onPropertyChange(widget.id, 'rect.x', preset.x);
          onPropertyChange(widget.id, 'rect.y', preset.y);
          onPropertyChange(widget.id, 'rect.w', preset.w);
          onPropertyChange(widget.id, 'rect.h', preset.h);
          if (window.designerPanel) window.designerPanel.refreshPreview();
        }
      });
    }
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerCharacters = {
    resolveMood: resolveMood,
    resolvePortrait: resolvePortrait,
    getCharacterList: getCharacterList,
    getMoodsForCharacter: getMoodsForCharacter,
    renderSpritePanel: renderSpritePanel,
    POSITION_PRESETS: POSITION_PRESETS,
    DEFAULT_MOODS: DEFAULT_MOODS
  };

  console.log('[TellStory] designer-characters.js loaded');
})();
