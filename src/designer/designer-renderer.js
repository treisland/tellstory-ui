/* ============================================================
   TellStory Designer — Standalone DOM Scene Renderer
   Renders scenes with widgets, Ink binding, director execution.
   Can run standalone for game export or inside the editor canvas.
   Exposes: window.designerRenderer
   ============================================================ */
(function () {
  'use strict';

  var _activeDirector = null;
  var _activeTimers = [];
  var _editMode = false;
  var _onChoiceCallback = null;
  var _currentKnot = null;
  var _story = null;
  var _cachedInkJs = null;
  var _currentScene = null;

  // Pre-fetch inkjs for compilation
  fetch('ink-full.js').then(function (r) { return r.text(); }).then(function (t) { _cachedInkJs = t; });

  // ── Ink Compilation ────────────────────────────────────────

  function compileInk(source) {
    if (!window.inkjs) throw new Error('inkjs not loaded');
    var compiler = new inkjs.Compiler(source);
    var compiled = compiler.Compile();
    return new inkjs.Story(compiled.ToJson());
  }

  function ensureTopDivert(source) {
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeader = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeader) {
        source = source.substring(0, firstHeader.index) + '-> ' + firstHeader[1] + '\n\n' + source.substring(firstHeader.index);
      }
    }
    return source;
  }

  // ── Tag Parsing ────────────────────────────────────────────

  function parseTags(tags) {
    var info = { speaker: null, day: null, type: null, otherTags: [] };
    if (!tags) return info;
    for (var i = 0; i < tags.length; i++) {
      var tag = tags[i];
      var cm = tag.match(/^CHARACTER:\s*(.+)$/i);
      var dm = tag.match(/^DAY:\s*(\d+)$/i);
      var sm = tag.match(/^speaker:\s*(.+)$/i);
      var tm = tag.match(/^TYPE:\s*(.+)$/i);
      if (cm) info.speaker = cm[1].trim();
      else if (sm) info.speaker = sm[1].trim();
      else if (dm) info.day = dm[1];
      else if (tm) info.type = tm[1].trim();
      else if (!/^(?:DECISION|INVESTIGATION|TRANSITION|TRIGGER|MERGE|GATE)$/i.test(tag)) {
        info.otherTags.push(tag);
      }
    }
    return info;
  }

  // ── Collect Ink Content for Current Knot ───────────────────

  function collectKnotContent(story) {
    var paragraphs = [];
    var allTags = [];
    var tagInfo = { speaker: null, day: null, type: null, otherTags: [] };

    while (story.canContinue) {
      var text = story.Continue();
      var tags = story.currentTags;
      if (tags && tags.length > 0) {
        var parsed = parseTags(tags);
        allTags = allTags.concat(tags);
        if (parsed.speaker) tagInfo.speaker = parsed.speaker;
        if (parsed.day) tagInfo.day = parsed.day;
        if (parsed.type) tagInfo.type = parsed.type;
        tagInfo.otherTags = tagInfo.otherTags.concat(parsed.otherTags);
      }
      if (text.trim()) {
        paragraphs.push(text.trim());
      }
    }

    return {
      paragraphs: paragraphs,
      choices: story.currentChoices || [],
      tags: allTags,
      tagInfo: tagInfo,
      canContinue: story.canContinue
    };
  }

  // ── Resolve Asset Sources ──────────────────────────────────

  function resolveAssetSrc(ref) {
    if (window.designerAssets && window.designerAssets.resolveAssetSrc) {
      return window.designerAssets.resolveAssetSrc(ref);
    }
    return ref || '';
  }

  // ── Asset Cache Prewarm ─────────────────────────────────────

  // Collect all #asset: refs from a scene for cache prewarming
  function collectAssetRefs(scene) {
    var refs = [];
    if (!scene) return refs;
    if (scene.canvas && scene.canvas.background) refs.push(scene.canvas.background);
    if (scene.canvas && scene.canvas.overlayLayers) {
      scene.canvas.overlayLayers.forEach(function (l) { if (l.src) refs.push(l.src); });
    }
    if (scene.widgets) {
      scene.widgets.forEach(function (w) {
        if (w.props && w.props.assetRef) refs.push(w.props.assetRef);
      });
    }
    return refs.filter(function (r) { return r && r.indexOf('#asset:') === 0; });
  }

  // Collect all character portrait #asset: refs for prewarming
  function collectPortraitRefs() {
    var refs = [];
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var ch = characters[i];
      if (!ch.portraits) continue;
      var moods = Object.keys(ch.portraits);
      for (var m = 0; m < moods.length; m++) {
        var val = ch.portraits[moods[m]];
        if (val && val.indexOf('#asset:') === 0) refs.push(val);
      }
    }
    return refs;
  }

  // Prewarm the assetStore cache for a scene, then call callback
  function prewarmScene(scene, callback) {
    if (!window.assetStore) { callback(); return; }
    var refs = collectAssetRefs(scene).concat(collectPortraitRefs());
    if (refs.length === 0) { callback(); return; }
    window.assetStore.prewarm(refs, callback);
  }

  // Prewarm just character portraits (for fallback renderer)
  function prewarmPortraits(callback) {
    if (!window.assetStore) { callback(); return; }
    var refs = collectPortraitRefs();
    if (refs.length === 0) { callback(); return; }
    window.assetStore.prewarm(refs, callback);
  }

  // ── Widget Rendering ───────────────────────────────────────

  function renderWidget(widget, content, container) {
    var el = document.createElement('div');
    el.className = 'ds-widget ds-widget-' + widget.type;
    el.dataset.widgetId = widget.id;
    el.dataset.widgetType = widget.type;

    // Position: absolute for root widgets, flex for zone children
    if (!widget.parentId) {
      el.style.position = 'absolute';
      el.style.left = widget.rect.x + '%';
      el.style.top = widget.rect.y + '%';
      el.style.width = widget.rect.w + '%';
      el.style.height = widget.rect.h + '%';
      el.style.zIndex = widget.zIndex || 1;
    } else {
      el.classList.add('ds-zone-child');
    }

    if (!widget.visible) {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }

    // Apply widget style
    applyWidgetStyle(el, widget.style);

    // Render content based on type
    switch (widget.type) {
      case 'narration':
        renderNarrationWidget(el, widget, content);
        break;
      case 'choices':
        renderChoicesWidget(el, widget, content);
        break;
      case 'sprite':
        renderSpriteWidget(el, widget, content);
        break;
      case 'image':
        renderImageWidget(el, widget);
        break;
      case 'hotspot':
        renderHotspotWidget(el, widget, content);
        break;
      case 'textbox':
        renderTextboxWidget(el, widget, content);
        break;
      case 'variable-display':
        renderVariableWidget(el, widget);
        break;
      case 'media':
        renderMediaWidget(el, widget);
        break;
      case 'panel':
        renderPanelWidget(el, widget, content);
        // Root panels also render their children
        if (_currentScene && _currentScene.widgets) {
          var rpChildren = _currentScene.widgets
            .filter(function (w) { return w.parentId === widget.id; })
            .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
          for (var rpc = 0; rpc < rpChildren.length; rpc++) {
            renderWidget(rpChildren[rpc], content, el);
          }
        }
        break;
      case 'speech-bubble':
        if (window.designerComic) {
          window.designerComic.renderSpeechBubble(el, widget, content);
        }
        break;
      case 'frame':
        renderFrameWidget(el, widget, content);
        break;
      case 'zone':
        if (window.designerZones) {
          window.designerZones.renderZoneWidget(el, widget, content, _currentScene ? _currentScene.widgets : []);
        }
        break;
    }

    container.appendChild(el);
    return el;
  }

  function applyWidgetStyle(el, style) {
    if (!style) return;
    if (style.backgroundColor) el.style.backgroundColor = style.backgroundColor;
    if (style.borderRadius) el.style.borderRadius = style.borderRadius + 'px';
    if (style.border) el.style.border = style.border;
    if (style.opacity !== undefined && style.opacity !== null) el.style.opacity = style.opacity;
    if (style.fontFamily) el.style.fontFamily = style.fontFamily;
    if (style.fontSize) el.style.fontSize = style.fontSize + 'px';
    if (style.color) el.style.color = style.color;
    if (style.padding !== undefined && style.padding !== null) el.style.padding = style.padding + 'px';
    if (style.boxShadow) el.style.boxShadow = style.boxShadow;
    if (style.textAlign) el.style.textAlign = style.textAlign;
    if (style.textShadow) el.style.textShadow = style.textShadow;
    if (style.lineHeight) el.style.lineHeight = style.lineHeight;
    if (style.letterSpacing) el.style.letterSpacing = style.letterSpacing;
    if (style.fontWeight) el.style.fontWeight = style.fontWeight;
    if (style.textTransform) el.style.textTransform = style.textTransform;
    if (style.webkitTextStroke) el.style.webkitTextStroke = style.webkitTextStroke;
    if (style.filter) el.style.filter = style.filter;
    if (style.backdropFilter) { el.style.backdropFilter = style.backdropFilter; el.style.webkitBackdropFilter = style.backdropFilter; }
    if (style.mixBlendMode) el.style.mixBlendMode = style.mixBlendMode;
    if (style.cssClass) el.classList.add(style.cssClass);
    if (!_editMode) el.style.overflow = 'hidden';
    el.style.boxSizing = 'border-box';
  }

  function renderNarrationWidget(el, widget, content) {
    if (!content || !content.paragraphs) return;
    var binding = widget.binding || {};
    var paragraphs = content.paragraphs;
    var text = '';

    if (binding.paragraphIndex !== undefined && binding.paragraphIndex !== null) {
      text = paragraphs[binding.paragraphIndex] || '';
    } else if (binding.paragraphRange) {
      var start = binding.paragraphRange[0] || 0;
      var end = binding.paragraphRange[1];
      if (end === -1 || end === undefined) end = paragraphs.length;
      text = paragraphs.slice(start, end).join('<br><br>');
    } else {
      text = paragraphs.join('<br><br>');
    }

    el.innerHTML = '<div class="ds-narration-text">' + text + '</div>';
    // Always allow vertical scroll for narration — text often exceeds widget height
    el.style.overflowY = 'auto';
    el.style.overflowX = 'hidden';
  }

  function renderChoicesWidget(el, widget, content) {
    if (!content || !content.choices || content.choices.length === 0) {
      el.style.display = 'none';
      return;
    }

    var props = widget.props || {};
    var layout = props.layout || 'vertical';
    el.classList.add('ds-choices-' + layout);

    content.choices.forEach(function (choice, i) {
      var btn = document.createElement('button');
      btn.className = 'ds-choice-btn';
      btn.textContent = choice.text;

      if (props.buttonStyle) {
        applyWidgetStyle(btn, props.buttonStyle);
      }

      btn.addEventListener('click', function () {
        if (!_story || !_story.currentChoices || _story.currentChoices.length === 0) return;
        _story.ChooseChoiceIndex(i);
        if (_onChoiceCallback) _onChoiceCallback(i, choice.text);
        if (!_editMode) {
          advanceStory(el.closest('.ds-scene-container'));
        }
      });

      el.appendChild(btn);
    });
  }

  function renderSpriteWidget(el, widget, content) {
    var props = widget.props || {};
    var src = '';

    // Try to resolve from character portraits with mood support
    if (widget.binding && widget.binding.source === 'character') {
      var charKey = widget.binding.characterKey;
      // Auto-detect character from Ink tags if no key set
      if (!charKey && content && content.tagInfo && content.tagInfo.speaker) {
        charKey = content.tagInfo.speaker.toLowerCase();
      }
      // Resolve mood from Ink # MOOD: tag, fall back to widget prop
      var mood = props.mood || 'default';
      if (window.designerCharacters && content) {
        var tagMood = window.designerCharacters.resolveMood(content);
        if (tagMood && tagMood !== 'default') mood = tagMood;
      }
      // Look up portrait
      var portraitRef = '';
      if (charKey && window.designerCharacters) {
        portraitRef = window.designerCharacters.resolvePortrait(charKey, mood) || '';
      } else if (charKey && window.TSCore && window.TSCore.state.characters) {
        var chars = window.TSCore.state.characters;
        for (var i = 0; i < chars.length; i++) {
          if ((chars[i].key || '').toLowerCase() === charKey || (chars[i].name || '').toLowerCase() === charKey) {
            portraitRef = (chars[i].portraits && chars[i].portraits[mood]) || '';
            break;
          }
        }
      }
      if (portraitRef) src = resolveAssetSrc(portraitRef);
    }

    if (!src && props.assetRef) {
      src = resolveAssetSrc(props.assetRef);
    }

    if (src) {
      var img = document.createElement('img');
      img.className = 'ds-sprite-img';
      img.src = src;
      img.alt = '';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'contain';
      if (props.flipX) img.style.transform = 'scaleX(-1)';
      img.onerror = function () { this.style.display = 'none'; };
      el.appendChild(img);
    }

    el.style.backgroundColor = el.style.backgroundColor || 'transparent';
  }

  function renderImageWidget(el, widget) {
    var props = widget.props || {};
    var src = resolveAssetSrc(props.assetRef);

    if (src) {
      var img = document.createElement('img');
      img.className = 'ds-image-fill';
      img.src = src;
      img.alt = '';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = props.fit || 'cover';
      img.onerror = function () { this.style.display = 'none'; };
      el.appendChild(img);
    }
  }

  function renderHotspotWidget(el, widget, content) {
    var props = widget.props || {};
    el.style.cursor = props.cursor || 'pointer';

    if (_editMode) {
      // Show hotspot outline in edit mode
      el.style.backgroundColor = 'rgba(74, 144, 217, 0.15)';
      el.style.border = '2px dashed rgba(74, 144, 217, 0.5)';
      var label = document.createElement('span');
      label.className = 'ds-hotspot-label';
      label.textContent = 'Hotspot';
      el.appendChild(label);
    } else {
      el.style.backgroundColor = 'transparent';
      el.style.border = 'none';
    }

    // Hover effect
    if (props.hoverStyle) {
      el.addEventListener('mouseenter', function () {
        if (props.hoverStyle.backgroundColor) el.style.backgroundColor = props.hoverStyle.backgroundColor;
        if (props.hoverStyle.border) el.style.border = props.hoverStyle.border;
      });
      el.addEventListener('mouseleave', function () {
        if (!_editMode) {
          el.style.backgroundColor = 'transparent';
          el.style.border = 'none';
        }
      });
    }

    // Click binding
    if (widget.binding) {
      if (widget.binding.source === 'choice' && widget.binding.choiceIndex !== undefined) {
        el.addEventListener('click', function () {
          if (_story && content && content.choices && content.choices[widget.binding.choiceIndex]) {
            _story.ChooseChoiceIndex(widget.binding.choiceIndex);
            if (_onChoiceCallback) _onChoiceCallback(widget.binding.choiceIndex, content.choices[widget.binding.choiceIndex].text);
            if (!_editMode) {
              advanceStory(el.closest('.ds-scene-container'));
            }
          }
        });
      }
    }
  }

  function renderTextboxWidget(el, widget, content) {
    var props = widget.props || {};
    var binding = widget.binding || {};
    var text = props.text || '';

    // If bound to character, show character name
    if (binding.source === 'character') {
      if (content && content.tagInfo && content.tagInfo.speaker) {
        text = content.tagInfo.speaker;
      }
    }

    // If bound to passage, show specific paragraph
    if (binding.source === 'passage' && content && content.paragraphs) {
      var paragraphs = content.paragraphs;
      if (binding.paragraphIndex !== undefined && binding.paragraphIndex !== null) {
        var idx = parseInt(binding.paragraphIndex, 10);
        text = paragraphs[idx] || '';
      } else if (binding.paragraphRange) {
        var start = binding.paragraphRange[0] || 0;
        var end = binding.paragraphRange[1];
        if (end === -1 || end === undefined) end = paragraphs.length;
        text = paragraphs.slice(start, end).join('\n');
      }
    }

    if (text) {
      var span = document.createElement('span');
      span.className = 'ds-textbox-content';
      span.textContent = text;
      el.appendChild(span);
    }
  }

  function renderVariableWidget(el, widget) {
    var binding = widget.binding || {};
    var props = widget.props || {};
    var value = '';

    if (_story && binding.variableName) {
      try {
        value = _story.variablesState[binding.variableName];
      } catch (e) {
        value = '?';
      }
    }

    var display = (props.prefix || '') + value + (props.suffix || '');
    el.textContent = display;
  }

  function renderMediaWidget(el, widget) {
    var props = widget.props || {};
    var src = resolveAssetSrc(props.assetRef);
    if (!src) return;

    var mediaType = (props.assetRef || '').match(/\.(mp4|webm|mov|avi)/i) ? 'video' : 'audio';
    var media = document.createElement(mediaType);
    media.className = 'ds-media-player';
    media.src = src;
    media.style.width = '100%';
    media.style.height = '100%';
    if (props.controls) media.controls = true;
    if (props.loop) media.loop = true;
    if (props.autoplay) {
      media.autoplay = true;
      media.muted = true; // browsers require muted for autoplay
    }
    el.appendChild(media);
  }

  function renderPanelWidget(el, widget, content) {
    el.classList.add('ds-panel-container');
    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.overflow = 'hidden';

    // Check if panel has children
    var hasChildren = false;
    if (_currentScene && _currentScene.widgets) {
      for (var ci = 0; ci < _currentScene.widgets.length; ci++) {
        if (_currentScene.widgets[ci].parentId === widget.id) { hasChildren = true; break; }
      }
    }

    // Show placeholder in edit mode when empty
    if (_editMode && !hasChildren) {
      var ph = document.createElement('div');
      ph.className = 'ds-panel-placeholder';
      ph.innerHTML = '<span>Drop widgets here</span>';
      el.appendChild(ph);
    }
  }

  function renderFrameWidget(el, widget, content) {
    var props = widget.props || {};
    var src = '';

    // Resolve image from assetRef
    if (props.assetRef) {
      src = resolveAssetSrc(props.assetRef);
    }

    // Mask shape via border-radius
    var shape = props.maskShape || 'rectangle';
    if (shape === 'circle') {
      el.style.borderRadius = '50%';
    } else if (shape === 'rounded') {
      el.style.borderRadius = (props.cornerRadius || 12) + 'px';
    }

    el.style.overflow = 'hidden';

    if (src) {
      var img = document.createElement('img');
      img.className = 'ds-frame-img';
      img.src = src;
      img.alt = '';
      img.draggable = false;

      // Fill mode
      var fit = props.fillMode || 'cover';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = fit;
      img.style.display = 'block';

      // Focal point for cover mode
      if (fit === 'cover' && props.focalPoint) {
        img.style.objectPosition = props.focalPoint;
      }

      img.onerror = function () { this.style.display = 'none'; };
      el.appendChild(img);
    } else if (_editMode) {
      // Empty frame placeholder in edit mode
      var placeholder = document.createElement('div');
      placeholder.className = 'ds-frame-placeholder';
      placeholder.innerHTML = '<span class="ds-frame-placeholder-icon">&#128444;</span>' +
        '<span class="ds-frame-placeholder-text">Drop image here</span>';
      el.appendChild(placeholder);
    }

    // Overlay text — frames can optionally show a paragraph or caption
    if (widget.binding && widget.binding.source === 'passage' && content && content.paragraphs) {
      var binding = widget.binding;
      var text = '';
      if (binding.paragraphIndex !== undefined && binding.paragraphIndex !== null) {
        text = content.paragraphs[parseInt(binding.paragraphIndex, 10)] || '';
      }
      if (text) {
        var overlay = document.createElement('div');
        overlay.className = 'ds-frame-overlay-text';
        overlay.textContent = text;
        if (props.overlayStyle) applyWidgetStyle(overlay, props.overlayStyle);
        el.appendChild(overlay);
      }
    }
  }

  // ── Scene Rendering ────────────────────────────────────────

  function renderScene(container, scene, story, options) {
    var opts = options || {};
    _story = story;
    _editMode = opts.editMode || false;
    _currentScene = scene;

    // Clear container — reset all inline styles and classes to avoid stale state
    container.innerHTML = '';
    container.style.cssText = '';

    // Preserve non-template classes (like ds-edit-mode)
    var keepClasses = ['ds-scene-container'];
    for (var ci = 0; ci < container.classList.length; ci++) {
      var cls = container.classList[ci];
      if (cls === 'ds-edit-mode') keepClasses.push(cls);
    }
    container.className = keepClasses.join(' ');

    // Set canvas size with aspect ratio
    var canvas = scene.canvas || { width: 1280, height: 720 };
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.aspectRatio = canvas.width + ' / ' + canvas.height;
    container.style.overflow = 'hidden';
    container.style.maxHeight = '100%';

    // Background
    var bgVal = scene.canvas.background || '';
    var bgSrc = resolveAssetSrc(bgVal);
    if (bgSrc && (bgSrc.indexOf('data:') === 0 || bgSrc.indexOf('http') === 0 || bgSrc.indexOf('/') !== -1 || bgSrc.indexOf('.') !== -1)) {
      container.style.backgroundImage = 'url(' + bgSrc + ')';
      container.style.backgroundSize = scene.canvas.backgroundFit || 'cover';
      container.style.backgroundPosition = 'center';
    } else if (bgVal.indexOf('gradient') !== -1) {
      container.style.backgroundImage = bgVal;
    } else if (bgVal) {
      container.style.backgroundColor = bgVal;
    }

    // Background layers (overlays)
    var bgLayers = (scene.canvas.backgroundLayers) || [];
    bgLayers.forEach(function (layer, idx) {
      var layerEl = document.createElement('div');
      layerEl.className = 'ds-bg-layer';
      layerEl.style.position = 'absolute';
      layerEl.style.top = '0';
      layerEl.style.left = '0';
      layerEl.style.right = '0';
      layerEl.style.bottom = '0';
      layerEl.style.zIndex = idx + 1;
      layerEl.style.pointerEvents = 'none';
      layerEl.style.opacity = layer.opacity !== undefined ? layer.opacity : 1;

      var layerSrc = resolveAssetSrc(layer.src || '');
      if (layerSrc && (layerSrc.indexOf('data:') === 0 || layerSrc.indexOf('http') === 0 || layerSrc.indexOf('.') !== -1)) {
        layerEl.style.backgroundImage = 'url(' + layerSrc + ')';
        layerEl.style.backgroundSize = layer.fit || 'cover';
        layerEl.style.backgroundPosition = 'center';
      } else if ((layer.src || '').indexOf('gradient') !== -1) {
        layerEl.style.backgroundImage = layer.src;
      } else if (layer.src) {
        layerEl.style.backgroundColor = layer.src;
      }

      container.appendChild(layerEl);
    });

    // Collect Ink content
    var content = null;
    if (story) {
      content = collectKnotContent(story);
    }

    // Render root widgets sorted by zIndex (children render inside their parent zones)
    var sortedWidgets = (scene.widgets || []).slice()
      .filter(function (w) { return !w.parentId; })
      .sort(function (a, b) { return (a.zIndex || 0) - (b.zIndex || 0); });

    sortedWidgets.forEach(function (widget) {
      renderWidget(widget, content, container);
    });

    // If no content and story is over
    if (story && !story.canContinue && (!content || content.choices.length === 0) && (!content || content.paragraphs.length === 0)) {
      var endDiv = document.createElement('div');
      endDiv.className = 'ds-end-card';
      endDiv.innerHTML = '<h3>THE END</h3><p>Story complete.</p>';
      container.appendChild(endDiv);
    }

    // Execute director script
    if (!_editMode && scene.director && scene.director.steps.length > 0) {
      executeDirector(scene.director, container, story, content);
    }

    return container;
  }

  // ── Speaker Portrait Resolution for Fallback ────────────────

  function buildPortraitMap() {
    var map = {};
    var characters = window.TSCore.state.characters || [];
    for (var i = 0; i < characters.length; i++) {
      var ch = characters[i];
      var key = (ch.key || ch.name || '').toLowerCase();
      var name = ch.name || key;
      if (!key) continue;
      var src = '';
      if (ch.portraits && ch.portraits['default']) {
        src = resolveAssetSrc(ch.portraits['default']);
      }
      map[key] = { name: name, src: src, color: ch.color || '#4A90D9' };
      // Also map by full name
      if (name.toLowerCase() !== key) {
        map[name.toLowerCase()] = map[key];
      }
    }
    return map;
  }

  function detectSpeaker(text, charNames) {
    if (charNames.length === 0) return null;
    var plain = text.replace(/<[^>]+>/g, '');
    var hasDialogue = /[""\u201C\u201D]/.test(plain);
    var hasAction = /\b(?:says?|asks?|whispers?|shouts?|laughs?|sighs?|nods?|smiles?|turns?|looks?)\b/i.test(plain);
    if (!hasDialogue && !hasAction) return null;

    for (var i = 0; i < charNames.length; i++) {
      var re = new RegExp('\\b' + charNames[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
      if (re.test(plain)) return charNames[i].toLowerCase();
    }
    return null;
  }

  // ── Fallback Text Renderer ─────────────────────────────────
  // Text-only with speaker portraits — mirrors preview.js visual style

  function renderFallback(container, story) {
    _story = story;
    _editMode = false;
    container.innerHTML = '';
    container.style.cssText = '';
    container.className = 'ds-scene-container ds-fallback';

    var content = collectKnotContent(story);
    var portraits = buildPortraitMap();
    var charNames = Object.keys(portraits);
    var tagSpeaker = (content.tagInfo && content.tagInfo.speaker) ? content.tagInfo.speaker.toLowerCase() : null;

    // Render paragraphs with speaker detection
    var lastSpeaker = null;
    content.paragraphs.forEach(function (p) {
      var lineSpeaker = detectSpeaker(p, charNames);
      var speaker = lineSpeaker || tagSpeaker;

      // For bare dialogue, inherit last speaker
      if (!speaker && /[""\u201C\u201D]/.test(p) && lastSpeaker) {
        speaker = lastSpeaker;
      }

      var speakerData = speaker ? portraits[speaker] : null;

      if (speakerData && speaker !== lastSpeaker) {
        // New speaker — portrait + name + text
        var wrapper = document.createElement('div');
        wrapper.className = 'ds-fallback-speaker-row';
        if (speakerData.src) {
          var img = document.createElement('img');
          img.className = 'ds-fallback-portrait';
          img.src = speakerData.src;
          img.alt = speakerData.name;
          img.style.borderColor = speakerData.color;
          img.onerror = function () { this.style.display = 'none'; };
          wrapper.appendChild(img);
        }
        var bubble = document.createElement('div');
        bubble.className = 'ds-fallback-bubble';
        var nameEl = document.createElement('span');
        nameEl.className = 'ds-fallback-speaker-name';
        nameEl.textContent = speakerData.name;
        nameEl.style.color = speakerData.color;
        bubble.appendChild(nameEl);
        var textEl = document.createElement('p');
        textEl.className = 'ds-fallback-speaker-text';
        textEl.textContent = p;
        bubble.appendChild(textEl);
        wrapper.appendChild(bubble);
        container.appendChild(wrapper);
        lastSpeaker = speaker;
      } else if (speakerData && speaker === lastSpeaker) {
        // Continued speaker — indented text
        var contDiv = document.createElement('div');
        contDiv.className = 'ds-fallback-continued';
        contDiv.textContent = p;
        container.appendChild(contDiv);
      } else {
        // No speaker — plain passage
        var div = document.createElement('div');
        div.className = 'ds-fallback-passage';
        div.textContent = p;
        container.appendChild(div);
        lastSpeaker = null;
      }
    });

    // Render choices
    if (content.choices.length > 0) {
      var choicesDiv = document.createElement('div');
      choicesDiv.className = 'ds-fallback-choices';
      content.choices.forEach(function (choice, i) {
        var btn = document.createElement('button');
        btn.className = 'ds-fallback-choice';
        btn.textContent = choice.text;
        btn.addEventListener('click', function () {
          if (!_story || !_story.currentChoices || _story.currentChoices.length === 0) {
            console.warn('[Designer] Choice click ignored — no current choices on story');
            return;
          }
          if (i >= _story.currentChoices.length) {
            console.warn('[Designer] Choice index', i, 'out of range, only', _story.currentChoices.length, 'choices');
            return;
          }
          _story.ChooseChoiceIndex(i);
          if (_onChoiceCallback) _onChoiceCallback(i, choice.text);
          if (!_editMode) {
            advanceStory(container);
          }
        });
        choicesDiv.appendChild(btn);
      });
      container.appendChild(choicesDiv);
    } else if (!story.canContinue) {
      var endDiv = document.createElement('div');
      endDiv.className = 'ds-end-card';
      endDiv.innerHTML = '<h3>THE END</h3><p>Story complete.</p>';
      container.appendChild(endDiv);
    }
  }

  // ── Story Advancement ──────────────────────────────────────

  function advanceStory(container) {
    if (!_story || !container) return;

    stopDirector();

    // Detect current knot from Ink path
    var detectedKnot = '';
    var savedState = _story.state.ToJson();
    var knots = window.TSCore.state.parsedData && window.TSCore.state.parsedData.knots;

    var prePath = _story.state.currentPathString || '';
    if (prePath) {
      var preCandidate = prePath.split('.')[0] || '';
      if (knots && knots[preCandidate]) detectedKnot = preCandidate;
    }

    // Continue (possibly multiple times) to follow diverts into a knot
    var peekAttempts = 0;
    while (!detectedKnot && _story.canContinue && peekAttempts < 5) {
      _story.Continue();
      var postPath = _story.state.currentPathString || '';
      var postKnot = postPath.split('.')[0] || '';
      if (knots && knots[postKnot]) detectedKnot = postKnot;
      peekAttempts++;
    }

    // Restore state so the renderer gets full content
    _story.state.LoadJson(savedState);
    _currentKnot = detectedKnot;

    if (detectedKnot) {
      TSCore.emit('playback:knot-changed', { name: detectedKnot });
    }

    // Check for designed scene
    var scene = null;
    if (detectedKnot && window.designerData) {
      scene = window.designerData.getScene(detectedKnot);
    }
    // Auto-generate from style doc if no scene exists (defaults to visual-novel)
    if (!scene && detectedKnot && window.designerSceneGen && window.designerStyleDoc) {
      window.designerStyleDoc.ensureStyleDoc();
      var generated = window.designerSceneGen.generateScene(detectedKnot);
      if (generated) {
        window.designerData.applyGeneration(detectedKnot, generated);
        scene = window.designerData.getScene(detectedKnot);
      }
    }
    if (scene) {
      _editMode = false;
      renderScene(container, scene, _story);

      // Rebind choice buttons to use scene-aware advancement
      var choiceBtns = container.querySelectorAll('.ds-choice-btn');
      for (var ci = 0; ci < choiceBtns.length; ci++) {
        (function (btn, idx) {
          var newBtn = btn.cloneNode(true);
          btn.parentNode.replaceChild(newBtn, btn);
          newBtn.addEventListener('click', function () {
            if (!_story.currentChoices || _story.currentChoices.length === 0) return;
            _story.ChooseChoiceIndex(idx);
            if (_onChoiceCallback) _onChoiceCallback(idx, newBtn.textContent);
            advanceStory(container);
          });
        })(choiceBtns[ci], ci);
      }
    } else {
      renderFallback(container, _story);
    }
  }

  // ── Director Execution Engine ──────────────────────────────

  function executeDirector(script, container, story, content) {
    stopDirector();
    _activeDirector = script;

    var steps = script.steps || [];
    steps.forEach(function (step) {
      // Check condition
      if (step.condition && story) {
        try {
          var val = story.variablesState[step.condition];
          if (!val) return; // condition not met
        } catch (e) { /* ignore */ }
      }

      switch (step.trigger.type) {
        case 'enter':
          executeActions(step.actions, container);
          break;
        case 'auto':
          var timer = setTimeout(function () {
            executeActions(step.actions, container);
          }, step.trigger.delayMs || 0);
          _activeTimers.push(timer);
          break;
        case 'click':
          var targetEl = container.querySelector('[data-widget-id="' + step.trigger.widgetId + '"]');
          if (targetEl) {
            targetEl.addEventListener('click', function onceClick() {
              targetEl.removeEventListener('click', onceClick);
              executeActions(step.actions, container);
            });
          }
          break;
        case 'media-end':
          var mediaEl = container.querySelector('[data-widget-id="' + step.trigger.widgetId + '"] video, [data-widget-id="' + step.trigger.widgetId + '"] audio');
          if (mediaEl) {
            mediaEl.addEventListener('ended', function () {
              executeActions(step.actions, container);
            });
          }
          break;
        case 'after-step':
          // Handled by chaining — store callback for later
          break;
      }
    });
  }

  function executeActions(actions, container) {
    if (!actions || !container) return;

    actions.forEach(function (action) {
      var targetEl = action.widgetId ? container.querySelector('[data-widget-id="' + action.widgetId + '"]') : null;

      switch (action.type) {
        case 'show':
          if (targetEl) {
            targetEl.style.transition = buildTransition(action);
            targetEl.style.opacity = '1';
            targetEl.style.pointerEvents = '';
            targetEl.classList.add('ds-visible');
          }
          break;

        case 'hide':
          if (targetEl) {
            targetEl.style.transition = buildTransition(action);
            targetEl.style.opacity = '0';
            targetEl.style.pointerEvents = 'none';
            targetEl.classList.remove('ds-visible');
          }
          break;

        case 'move':
          if (targetEl && action.toRect) {
            targetEl.style.transition = 'all ' + (action.durationMs || 300) + 'ms ' + (action.easing || 'ease');
            targetEl.style.left = action.toRect.x + '%';
            targetEl.style.top = action.toRect.y + '%';
            if (action.toRect.w) targetEl.style.width = action.toRect.w + '%';
            if (action.toRect.h) targetEl.style.height = action.toRect.h + '%';
          }
          break;

        case 'set-style':
          if (targetEl && action.style) {
            targetEl.style.transition = 'all ' + (action.durationMs || 300) + 'ms ease';
            applyWidgetStyle(targetEl, action.style);
          }
          break;

        case 'set-background':
          if (action.background) {
            container.style.transition = 'background ' + (action.durationMs || 300) + 'ms ease';
            var bgSrc = resolveAssetSrc(action.background);
            if (bgSrc.indexOf('.') !== -1 || bgSrc.indexOf('data:') === 0) {
              container.style.backgroundImage = 'url(' + bgSrc + ')';
            } else {
              container.style.backgroundColor = action.background;
            }
          }
          break;

        case 'shake':
          if (targetEl) {
            targetEl.classList.add('ds-shake');
            var shakeTimer = setTimeout(function () {
              targetEl.classList.remove('ds-shake');
            }, action.durationMs || 500);
            _activeTimers.push(shakeTimer);
          }
          break;

        case 'typewriter':
          if (targetEl) {
            var textEl = targetEl.querySelector('.ds-narration-text, .ds-textbox-content');
            if (textEl) {
              typewriterEffect(textEl, action.speedMs || 30);
            }
          }
          break;

        case 'play-media':
          if (targetEl) {
            var media = targetEl.querySelector('video, audio');
            if (media) media.play();
          }
          break;

        case 'pause-media':
          if (targetEl) {
            var media2 = targetEl.querySelector('video, audio');
            if (media2) media2.pause();
          }
          break;

        case 'wait':
          // Handled by sequencer — no-op in parallel execution
          break;

        case 'emit':
          if (action.event) {
            TSCore.emit(action.event, action.data || {});
          }
          break;
      }
    });
  }

  function buildTransition(action) {
    var transition = action.transition || 'fade';
    var duration = action.durationMs || 300;
    if (transition === 'none') return 'none';
    if (transition === 'fade') return 'opacity ' + duration + 'ms ease';
    if (transition === 'slide-up') return 'opacity ' + duration + 'ms ease, transform ' + duration + 'ms ease';
    return 'all ' + duration + 'ms ease';
  }

  function typewriterEffect(el, speedMs) {
    var fullText = el.textContent;
    el.textContent = '';
    el.style.visibility = 'visible';
    var idx = 0;

    function tick() {
      if (idx < fullText.length) {
        el.textContent += fullText.charAt(idx);
        idx++;
        var timer = setTimeout(tick, speedMs);
        _activeTimers.push(timer);
      }
    }
    tick();
  }

  function stopDirector() {
    _activeTimers.forEach(function (t) { clearTimeout(t); });
    _activeTimers = [];
    _activeDirector = null;
  }

  // ── Full Game Playback ─────────────────────────────────────

  function startGame(container, inkSource, sceneData, options) {
    var opts = options || {};
    var textOnly = opts.textOnly || false;
    stopDirector();

    // Prewarm character portrait assets before rendering
    prewarmPortraits(function () {});

    try {
      var source = ensureTopDivert(inkSource);
      var story = compileInk(source);
      _story = story;
      _onChoiceCallback = opts.onChoiceMade || null;

      if (sceneData && !textOnly) {
        window.TSCore.state.sceneData = sceneData;
      }

      // Ensure style doc is ready before any scene rendering
      if (!textOnly && window.designerStyleDoc) {
        window.designerStyleDoc.ensureStyleDoc();
      }

      // Pre-generate scenes for all knots so the first scene is ready
      if (!textOnly && window.designerSceneGen && window.designerStyleDoc) {
        window.designerSceneGen.generateAllScenes({ skipExisting: true });
      }

      // Scene-aware render loop.
      // After each Continue cycle, detect knot name from Ink path.
      // If knot has a designed scene, render it; otherwise use text fallback.
      var _lastPlaybackKnot = null;

      function renderWithTransition() {
        // Check if the outgoing scene has a transition, fall back to default
        var transConfig = null;
        if (window.designerTransitions) {
          if (_lastPlaybackKnot) {
            transConfig = window.designerTransitions.getTransition(_lastPlaybackKnot);
          }
          // Fall back to scene file default transition
          if (!transConfig && window.designerData) {
            var sf = window.designerData.getSceneFile();
            if (sf.defaultTransition) transConfig = sf.defaultTransition;
          }
        }

        if (transConfig && transConfig.type !== 'none') {
          window.designerTransitions.executeTransition(container, transConfig, function () {
            renderPlayback();
          });
        } else {
          renderPlayback();
        }
      }

      function restartGame() {
        story = compileInk(source);
        _story = story;
        renderTitleScreen(container, function () {
          renderPlayback();
        });
      }

      function isKnownKnot(name) {
        if (!name) return false;
        var pd = window.TSCore.state.parsedData;
        return !!(pd && pd.knots && pd.knots[name]);
      }

      function renderPlayback() {
        // Check if story is completely done (no content, no choices)
        if (!story.canContinue && (!story.currentChoices || story.currentChoices.length === 0)) {
          renderEndScreen(container, restartGame);
          return;
        }

        // Save state, peek to detect knot, then decide renderer
        var savedState = story.state.ToJson();
        var detectedKnot = '';

        // Try to detect current knot from path before continuing
        var prePath = story.state.currentPathString || '';
        if (prePath) {
          var candidate = prePath.split('.')[0] || '';
          if (isKnownKnot(candidate)) detectedKnot = candidate;
        }

        // Continue (possibly multiple times) to follow diverts and enter a knot
        var peekAttempts = 0;
        while (!detectedKnot && story.canContinue && peekAttempts < 5) {
          story.Continue();
          var path = story.state.currentPathString || '';
          var postKnot = path.split('.')[0] || '';
          if (isKnownKnot(postKnot)) detectedKnot = postKnot;
          peekAttempts++;
        }

        // Fallback: use the parsed start knot if detection still failed
        if (!detectedKnot && window.TSCore.state.parsedData) {
          var startKnot = window.TSCore.state.parsedData.startKnot || 'start';
          if (isKnownKnot(startKnot)) detectedKnot = startKnot;
        }

        // Restore so the chosen renderer gets full content
        story.state.LoadJson(savedState);
        _lastPlaybackKnot = detectedKnot;
        _currentKnot = detectedKnot;

        // Notify strip and UI of current playback knot
        if (detectedKnot) {
          TSCore.emit('playback:knot-changed', { name: detectedKnot });
        }

        // Check for designed scene, or auto-generate (skip in text-only mode)
        var scene = null;
        if (!textOnly) {
          if (detectedKnot && window.designerData) {
            scene = window.designerData.getScene(detectedKnot);
          }
          // Auto-generate from style doc if no scene (defaults to visual-novel)
          if (!scene && detectedKnot && window.designerSceneGen && window.designerStyleDoc) {
            window.designerStyleDoc.ensureStyleDoc();
            var generated = window.designerSceneGen.generateScene(detectedKnot);
            if (generated) {
              window.designerData.applyGeneration(detectedKnot, generated);
              scene = window.designerData.getScene(detectedKnot);
            }
          }
        }

        if (scene) {
          // Render with visual template — wire choices to renderPlayback
          _editMode = false;
          _onChoiceCallback = opts.onChoiceMade || null;
          renderScene(container, scene, story);

          // Rebind all choice buttons in the scene to use renderPlayback
          var choiceBtns = container.querySelectorAll('.ds-choice-btn');
          for (var ci = 0; ci < choiceBtns.length; ci++) {
            (function (btn, idx) {
              // Clone to remove old listeners
              var newBtn = btn.cloneNode(true);
              btn.parentNode.replaceChild(newBtn, btn);
              newBtn.addEventListener('click', function () {
                if (!story.currentChoices || story.currentChoices.length === 0) return;
                story.ChooseChoiceIndex(idx);
                if (_onChoiceCallback) _onChoiceCallback(idx, newBtn.textContent);
                renderWithTransition();
              });
            })(choiceBtns[ci], ci);
          }

          // If story ended after rendering this scene (no choices, can't continue),
          // show end screen after a brief pause to let the player read the last text
          if (!story.canContinue && (!story.currentChoices || story.currentChoices.length === 0)) {
            var noChoiceBtns = container.querySelectorAll('.ds-choice-btn');
            if (noChoiceBtns.length === 0) {
              // No choices rendered — add a continue button overlaid on the scene
              var endOverlay = document.createElement('div');
              endOverlay.className = 'ds-end-overlay';
              endOverlay.innerHTML = '<button class="ds-end-continue-btn">Continue...</button>';
              container.appendChild(endOverlay);
              endOverlay.querySelector('.ds-end-continue-btn').addEventListener('click', function () {
                renderEndScreen(container, restartGame);
              });
            }
          }
        } else {
          // Text fallback with speaker portraits
          renderFallback(container, story);

          // Rebind fallback choice buttons to use renderWithTransition
          var fallbackBtns = container.querySelectorAll('.ds-fallback-choice');
          for (var fi = 0; fi < fallbackBtns.length; fi++) {
            (function (btn, idx) {
              var newBtn = btn.cloneNode(true);
              btn.parentNode.replaceChild(newBtn, btn);
              newBtn.addEventListener('click', function () {
                story.ChooseChoiceIndex(idx);
                if (_onChoiceCallback) _onChoiceCallback(idx, newBtn.textContent);
                renderWithTransition();
              });
            })(fallbackBtns[fi], fi);
          }

          // Same end detection for fallback mode
          if (!story.canContinue && (!story.currentChoices || story.currentChoices.length === 0)) {
            var endOverlayFb = document.createElement('div');
            endOverlayFb.className = 'ds-end-overlay';
            endOverlayFb.innerHTML = '<button class="ds-end-continue-btn">Continue...</button>';
            endOverlayFb.querySelector('.ds-end-continue-btn').addEventListener('click', function () {
              renderEndScreen(container, restartGame);
            });
            container.appendChild(endOverlayFb);
          }
        }
      }

      // Show title screen first, then start playback on click
      renderTitleScreen(container, function () {
        renderPlayback();
      });
    } catch (e) {
      container.innerHTML = '<div class="ds-error"><strong>Compile Error</strong><pre>' +
        TSCore.escapeHtml(e.message) + '</pre></div>';
    }
  }

  // ── Title & End Screens ──────────────────────────────────

  function getStoryTitle() {
    var state = window.TSCore.state;
    if (state.fileName) {
      // Strip extension and humanize
      var name = state.fileName.replace(/\.ink$/, '').replace(/[_-]/g, ' ');
      return name.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }
    return 'Untitled Story';
  }

  function getStoryAuthor() {
    // Check for VAR author in parsed data
    var pd = window.TSCore.state.parsedData;
    if (pd && pd.variables) {
      if (pd.variables.author) return pd.variables.author;
      if (pd.variables.AUTHOR) return pd.variables.AUTHOR;
    }
    return '';
  }

  function renderTitleScreen(container, onStart) {
    container.innerHTML = '';
    container.style.cssText = '';

    var styleDoc = window.designerStyleDoc ? window.designerStyleDoc.getStyleDoc() : null;
    var bgColor = (styleDoc && styleDoc.background && styleDoc.background.fallbackColor) || '#0e0e1a';
    var accentColor = (styleDoc && styleDoc.activeTheme && window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme] && window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme].colors)
      ? window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme].colors.accent
      : '#4A90D9';

    var title = getStoryTitle();
    var author = getStoryAuthor();

    var screen = document.createElement('div');
    screen.className = 'ds-title-screen';
    screen.style.backgroundColor = bgColor;

    var html = '<div class="ds-title-content">';
    html += '<h1 class="ds-title-name">' + TSCore.escapeHtml(title) + '</h1>';
    if (author) {
      html += '<p class="ds-title-author">by ' + TSCore.escapeHtml(author) + '</p>';
    }
    html += '<button class="ds-title-start-btn" style="border-color: ' + accentColor + '; color: ' + accentColor + ';">Begin</button>';
    html += '</div>';
    screen.innerHTML = html;

    container.appendChild(screen);

    var startBtn = screen.querySelector('.ds-title-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        onStart();
      });
    }

    // Also allow Enter or Space to start
    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        document.removeEventListener('keydown', onKey);
        onStart();
      }
    }
    document.addEventListener('keydown', onKey);
  }

  function renderEndScreen(container, onRestart) {
    container.innerHTML = '';
    container.style.cssText = '';

    var styleDoc = window.designerStyleDoc ? window.designerStyleDoc.getStyleDoc() : null;
    var bgColor = (styleDoc && styleDoc.background && styleDoc.background.fallbackColor) || '#0e0e1a';
    var accentColor = (styleDoc && styleDoc.activeTheme && window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme] && window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme].colors)
      ? window.designerStyleDoc.THEME_COLORS[styleDoc.activeTheme].colors.accent
      : '#4A90D9';

    var title = getStoryTitle();

    var screen = document.createElement('div');
    screen.className = 'ds-end-screen';
    screen.style.backgroundColor = bgColor;

    var html = '<div class="ds-end-content">';
    html += '<h2 class="ds-end-heading">The End</h2>';
    html += '<p class="ds-end-title">' + TSCore.escapeHtml(title) + '</p>';
    if (onRestart) {
      html += '<button class="ds-end-restart-btn" style="border-color: ' + accentColor + '; color: ' + accentColor + ';">Play Again</button>';
    }
    html += '</div>';
    screen.innerHTML = html;

    container.appendChild(screen);

    if (onRestart) {
      var restartBtn = screen.querySelector('.ds-end-restart-btn');
      if (restartBtn) {
        restartBtn.addEventListener('click', function () {
          onRestart();
        });
      }
    }
  }

  // ── Single Knot Preview ────────────────────────────────────

  function previewKnot(container, knotName, options) {
    var opts = options || {};
    var state = window.TSCore.state;

    if (!state.rawSource) {
      container.innerHTML = '<div class="ds-placeholder">No story loaded</div>';
      return;
    }

    stopDirector();

    try {
      var source = state.rawSource;

      // Replace or prepend the top-level divert to target this knot.
      // Only replace the divert that appears BEFORE the first knot header.
      var firstKnotIdx = source.search(/^===\s*\w+\s*===/m);
      var preamble = firstKnotIdx > 0 ? source.substring(0, firstKnotIdx) : '';
      var body = firstKnotIdx > 0 ? source.substring(firstKnotIdx) : source;

      // Remove any existing top-level divert from preamble
      preamble = preamble.replace(/^\s*->\s*\w+\s*$/m, '');
      source = '-> ' + knotName + '\n' + preamble + body;

      _story = compileInk(source);
      _onChoiceCallback = opts.onChoiceMade || null;
      _currentKnot = knotName;

      var scene = window.designerData && window.designerData.getScene(knotName);
      if (scene) {
        // Prewarm asset cache before rendering so resolveAssetSrc hits cache
        prewarmScene(scene, function () {
          renderScene(container, scene, _story, { editMode: opts.editMode || false });
          if (opts.onRendered) opts.onRendered();
        });
      } else {
        renderFallback(container, _story);
        if (opts.onRendered) opts.onRendered();
      }
    } catch (e) {
      container.innerHTML = '<div class="ds-error"><strong>Preview Error</strong><pre>' +
        TSCore.escapeHtml(e.message) + '</pre></div>';
    }
  }

  // ── Edit Mode ──────────────────────────────────────────────

  function setEditMode(enabled) {
    _editMode = enabled;
  }

  function highlightWidget(widgetId) {
    var existing = document.querySelectorAll('.ds-widget-highlight');
    for (var i = 0; i < existing.length; i++) {
      existing[i].classList.remove('ds-widget-highlight');
    }
    if (widgetId) {
      var el = document.querySelector('[data-widget-id="' + widgetId + '"]');
      if (el) el.classList.add('ds-widget-highlight');
    }
  }

  function getWidgetElement(widgetId) {
    return document.querySelector('[data-widget-id="' + widgetId + '"]');
  }

  // ── Public API ─────────────────────────────────────────────

  // Render a widget as a flex child inside a zone container
  function renderWidgetInZone(widget, content, container, parentLayout) {
    var el = document.createElement('div');
    el.className = 'ds-widget ds-widget-' + widget.type + ' ds-zone-child';
    el.dataset.widgetId = widget.id;
    el.dataset.widgetType = widget.type;

    // Flex child sizing — use rect dimensions as flex-basis
    var dir = parentLayout && parentLayout.direction;
    if (dir === 'row') {
      el.style.flex = '1 1 ' + (widget.rect.w || 50) + '%';
      el.style.minWidth = '0';
    } else {
      el.style.flex = '1 1 ' + (widget.rect.h || 50) + '%';
      el.style.minHeight = '0';
    }

    el.style.position = 'relative';
    el.style.zIndex = widget.zIndex || 1;

    if (!widget.visible) {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }

    applyWidgetStyle(el, widget.style);

    // Render content by type (same switch as renderWidget)
    switch (widget.type) {
      case 'narration': renderNarrationWidget(el, widget, content); break;
      case 'choices': renderChoicesWidget(el, widget, content); break;
      case 'sprite': renderSpriteWidget(el, widget, content); break;
      case 'image': renderImageWidget(el, widget); break;
      case 'hotspot': renderHotspotWidget(el, widget, content); break;
      case 'textbox': renderTextboxWidget(el, widget, content); break;
      case 'variable-display': renderVariableWidget(el, widget); break;
      case 'media': renderMediaWidget(el, widget); break;
      case 'frame': renderFrameWidget(el, widget, content); break;
      case 'panel':
        renderPanelWidget(el, widget, content);
        break;
      case 'zone':
        // Nested zone — render as zone container with its own children
        if (window.designerZones) {
          window.designerZones.renderZoneWidget(el, widget, content, _currentScene ? _currentScene.widgets : []);
        }
        break;
      case 'speech-bubble':
        if (window.designerComic) window.designerComic.renderSpeechBubble(el, widget, content);
        break;
    }

    return el;
  }

  window.designerRenderer = {
    prewarmScene: prewarmScene,
    renderScene: renderScene,
    renderWidgetInZone: renderWidgetInZone,
    renderFallback: renderFallback,
    advanceStory: advanceStory,
    startGame: startGame,
    previewKnot: previewKnot,
    collectKnotContent: collectKnotContent,
    parseTags: parseTags,
    compileInk: compileInk,
    setEditMode: setEditMode,
    highlightWidget: highlightWidget,
    getWidgetElement: getWidgetElement,
    stopDirector: stopDirector,
    executeDirectorPreview: function (script, container, onStepCallback) {
      stopDirector();
      var steps = script.steps || [];
      steps.forEach(function (step) {
        if (step.trigger.type === 'enter') {
          if (onStepCallback) onStepCallback(step.id);
          executeActions(step.actions, container);
        } else if (step.trigger.type === 'auto') {
          var timer = setTimeout(function () {
            if (onStepCallback) onStepCallback(step.id);
            executeActions(step.actions, container);
          }, step.trigger.delayMs || 0);
          _activeTimers.push(timer);
        } else if (step.trigger.type === 'click' && step.trigger.widgetId) {
          var el = container.querySelector('[data-widget-id="' + step.trigger.widgetId + '"]');
          if (el) {
            el.addEventListener('click', function once() {
              el.removeEventListener('click', once);
              if (onStepCallback) onStepCallback(step.id);
              executeActions(step.actions, container);
            });
          }
        }
      });
    },
    onChoiceMade: function (cb) { _onChoiceCallback = cb; },
    getCurrentKnot: function () { return _currentKnot; },
    getStory: function () { return _story; }
  };

  console.log('[TellStory] designer-renderer.js loaded');
})();
