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
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var ch = characters[i];
      var key = (ch.key || ch.name || '').toLowerCase();
      if (key === (characterKey || '').toLowerCase()) {
        var portraits = ch.portraits || {};
        // Try requested mood, fall back to default
        return portraits[mood] || portraits['default'] || null;
      }
    }
    return null;
  }

  // ── Get Character List ─────────────────────────────────────

  function getCharacterList() {
    var characters = window.TSCore.state.characters || [];
    return characters.map(function (ch) {
      return {
        key: (ch.key || ch.name || '').toLowerCase(),
        name: ch.name || ch.key || 'Unknown',
        moods: Object.keys(ch.portraits || { 'default': null })
      };
    });
  }

  // ── Get Available Moods for Character ──────────────────────

  function getMoodsForCharacter(characterKey) {
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var key = (characters[i].key || characters[i].name || '').toLowerCase();
      if (key === (characterKey || '').toLowerCase()) {
        return Object.keys(characters[i].portraits || { 'default': null });
      }
    }
    return ['default'];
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

    // Portrait preview
    if (currentKey) {
      var src = resolvePortrait(currentKey, currentMood);
      if (src) {
        html += '<div class="ds-prop-group"><div class="ds-prop-group-title">Preview</div>';
        html += '<div class="ds-portrait-preview"><img src="' + TSCore.escapeHtml(src) + '" class="ds-portrait-preview-img"></div>';
        html += '</div>';
      }
    }

    container.innerHTML = html;
    bindSpriteEvents(container, widget, knotName, onPropertyChange);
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
