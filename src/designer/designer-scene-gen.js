/* ============================================================
   TellStory Designer — Rule-Based Scene Generator
   Generates scenes from Ink content + style document rules.
   Exposes: window.designerSceneGen
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;

  // ── Extract Knot Metadata from Tags ────────────────────────

  function extractKnotMeta(parsedKnot) {
    if (!parsedKnot) return {};
    var pd = state.parsedData;
    // Use getEffectiveKnotMeta for cascading properties (inherits from chapter)
    var eMeta = TSCore.getEffectiveKnotMeta || TSCore.getKnotMeta;
    var meta = {
      type: TSCore.getKnotMeta(parsedKnot, 'TYPE') || parsedKnot.classifiedType || null,
      character: TSCore.getKnotMeta(parsedKnot, 'CHARACTER') || null,
      mood: eMeta(parsedKnot, 'MOOD', pd) || null,
      location: eMeta(parsedKnot, 'LOCATION', pd) || eMeta(parsedKnot, 'BACKGROUND', pd) || null,
      day: eMeta(parsedKnot, 'DAY', pd) || null,
      displayName: TSCore.getKnotMeta(parsedKnot, 'DISPLAY_NAME') || null,
      music: eMeta(parsedKnot, 'MUSIC', pd) || null,
      layout: TSCore.getKnotMeta(parsedKnot, 'LAYOUT') || null
    };
    return meta;
  }

  // ── Estimate Ink Content (without compiling) ───────────────

  function estimateInkContent(parsedKnot) {
    if (!parsedKnot) return { paragraphCount: 0, choiceCount: 0, characters: [], hasConditionals: false };

    var content = parsedKnot.content || [];
    var paragraphCount = 0;

    for (var i = 0; i < content.length; i++) {
      var line = (typeof content[i] === 'string' ? content[i] : (content[i].text || '')).trim();
      // Skip non-text lines
      if (!line) continue;
      if (line.charAt(0) === '~') continue;   // variable assignment
      if (line.charAt(0) === '{') continue;    // conditional
      if (line.indexOf('//') === 0) continue;  // comment
      if (line.charAt(0) === '#') continue;    // tag
      if (line.charAt(0) === '*' || line.charAt(0) === '+') continue; // choice
      if (line.indexOf('->') === 0) continue;  // divert
      if (line.indexOf('<-') === 0) continue;  // tunnel return
      paragraphCount++;
    }

    var choices = parsedKnot.choices || [];
    var choiceCount = choices.length;

    // Detect characters from tags and inline # CHARACTER: markers
    var characters = [];
    var mainChar = TSCore.getKnotMeta(parsedKnot, 'CHARACTER');
    if (mainChar) characters.push(mainChar.toLowerCase());

    // Scan content for inline character tags
    for (var j = 0; j < content.length; j++) {
      var lineStr = typeof content[j] === 'string' ? content[j] : (content[j].text || '');
      var charMatch = lineStr.match(/#\s*CHARACTER:\s*(\w+)/i);
      if (charMatch && characters.indexOf(charMatch[1].toLowerCase()) === -1) {
        characters.push(charMatch[1].toLowerCase());
      }
    }

    var hasConditionals = (parsedKnot.conditionals && parsedKnot.conditionals.length > 0) ||
      content.some(function (c) { var s = typeof c === 'string' ? c : (c.text || ''); return s.indexOf('{') !== -1; });

    return {
      paragraphCount: Math.max(paragraphCount, 1),
      choiceCount: choiceCount,
      characters: characters,
      hasConditionals: hasConditionals
    };
  }

  // ── Resolve Background ─────────────────────────────────────

  function resolveBackground(meta, rules) {
    // 1. Check location map in style doc
    if (meta.location && rules.background && rules.background.locationMap) {
      var mapped = rules.background.locationMap[meta.location.toLowerCase()];
      if (mapped) return mapped;
    }

    // 2. Search asset store by location tag name
    if (meta.location && window.assetStore) {
      // Synchronous check — will work if assets prewarmed
      // For now, return fallback. Asset matching is async and done in phase 2.
    }

    // 3. Fallback color
    return (rules.background && rules.background.fallbackColor) || '#1a1a2e';
  }

  // ── Resolve Character Assets ───────────────────────────────

  function resolveCharacterSlots(meta, rules, inkContent) {
    var slots = [];
    var maxSlots = (rules.characters && rules.characters.maxSlots) || 0;
    if (maxSlots === 0) return slots;

    var positions = (rules.characters && rules.characters.positions) || [];
    var allChars = inkContent.characters || [];

    // Primary character from tags
    if (meta.character) {
      var charKey = meta.character.toLowerCase();
      if (allChars.indexOf(charKey) === -1) allChars.unshift(charKey);
    }

    // Fill slots
    for (var i = 0; i < Math.min(allChars.length, maxSlots, positions.length); i++) {
      var pos = positions[i];
      var ch = findCharacterData(allChars[i]);
      slots.push({
        characterKey: allChars[i],
        rect: pos.rect,
        flipX: pos.flipX || false,
        mood: meta.mood || 'default',
        portraitRef: ch ? getPortraitRef(ch, meta.mood) : null
      });
    }

    return slots;
  }

  function findCharacterData(charKey) {
    if (!state.characters) return null;
    for (var i = 0; i < state.characters.length; i++) {
      var ch = state.characters[i];
      var key = (ch.key || ch.name || '').toLowerCase();
      if (key === charKey || (ch.name && ch.name.toLowerCase() === charKey)) return ch;
    }
    return null;
  }

  function getPortraitRef(ch, mood) {
    if (!ch.portraits) return null;
    if (mood && ch.portraits[mood]) return ch.portraits[mood];
    return ch.portraits['default'] || null;
  }

  // ── Generate Widgets ───────────────────────────────────────

  function generateWidgets(knotName, meta, rules, inkContent) {
    var widgets = [];
    var prefix = 'gen_' + sanitizeId(knotName) + '_';

    // 1. Background image widget
    var bgRef = resolveBackground(meta, rules);
    var bgIsAsset = bgRef && (bgRef.indexOf('#asset:') === 0 || bgRef.indexOf('http') === 0 || bgRef.indexOf('/') !== -1);
    if (bgIsAsset) {
      widgets.push(createWidget(prefix + 'bg', 'image', {
        rect: { x: 0, y: 0, w: 100, h: 100 },
        zIndex: 0,
        locked: true,
        props: { assetRef: bgRef, fit: (rules.background && rules.background.fit) || 'cover' }
      }));
    }

    // 2. Character sprites
    var charSlots = resolveCharacterSlots(meta, rules, inkContent);
    for (var c = 0; c < charSlots.length; c++) {
      var slot = charSlots[c];
      widgets.push(createWidget(prefix + 'sprite_' + slot.characterKey, 'sprite', {
        rect: slot.rect,
        zIndex: 5 + c,
        binding: { source: 'character', characterKey: slot.characterKey },
        props: { mood: slot.mood, flipX: slot.flipX, assetRef: slot.portraitRef }
      }));
    }

    // 3. Speaker name textbox
    if (rules.speaker && rules.speaker.show && meta.character) {
      widgets.push(createWidget(prefix + 'speaker', 'textbox', {
        rect: rules.speaker.rect,
        zIndex: rules.speaker.zIndex || 11,
        style: rules.speaker.style || {},
        binding: { source: 'character', characterKey: meta.character.toLowerCase() },
        props: { text: meta.character }
      }));
    }

    // 4. Narration
    if (rules.narration) {
      if (rules.narration.mode === 'per-paragraph') {
        // Comic mode: use layout panels for positioning
        var pCount = inkContent.paragraphCount;
        var layoutId = (meta.layout) ||
          (rules.comicLayout) ||
          (window.designerStyleDoc ? window.designerStyleDoc.autoSelectComicLayout(pCount) : '2x2-grid');
        var layout = window.designerStyleDoc ? window.designerStyleDoc.getComicLayout(layoutId) : null;
        var panelRects = layout ? layout.panels(pCount) : [];

        for (var p = 0; p < pCount; p++) {
          var pRect = panelRects[p % panelRects.length] || computePanelRect(p, pCount);

          // Frame widget for panel background image (drop target)
          var frameStyle = { backgroundColor: rules.background.fallbackColor || '#0f1628', border: '2px solid rgba(255,255,255,0.08)', borderRadius: 4 };
          if (pRect.clipPath) frameStyle.clipPath = pRect.clipPath;
          if (pRect.transform) frameStyle.transform = pRect.transform;
          if (pRect.border !== undefined) frameStyle.border = pRect.border;
          if (pRect.borderRadius !== undefined) frameStyle.borderRadius = pRect.borderRadius;
          widgets.push(createWidget(prefix + 'frame_p' + p, 'frame', {
            rect: { x: pRect.x, y: pRect.y, w: pRect.w, h: pRect.h },
            zIndex: (rules.narration.zIndex || 10) + p + (pRect.zOffset || 0),
            style: frameStyle,
            binding: { source: 'passage', paragraphIndex: p },
            props: { assetRef: null, fillMode: 'cover', maskShape: pRect.maskShape || 'rectangle', focalPoint: 'center' }
          }));

          // Speech bubble overlaid on the frame
          var bubbleRect = {
            x: pRect.x + pRect.w * 0.05,
            y: pRect.y + pRect.h * 0.55,
            w: pRect.w * 0.9,
            h: pRect.h * 0.4
          };
          widgets.push(createWidget(prefix + 'narration_p' + p, 'speech-bubble', {
            rect: bubbleRect,
            zIndex: (rules.narration.zIndex || 10) + pCount + p,
            style: rules.narration.style || {},
            binding: { source: 'passage', paragraphIndex: p },
            props: { shape: 'round', tailDirection: 'bottom-left', text: '' }
          }));
        }

        // Use the layout's choice rect if available
        if (layout && layout.choiceRect && rules.choices) {
          rules.choices = JSON.parse(JSON.stringify(rules.choices));
          rules.choices.rect = layout.choiceRect;
        }
      } else {
        // Standard: single narration widget showing all paragraphs
        widgets.push(createWidget(prefix + 'narration', 'narration', {
          rect: rules.narration.rect,
          zIndex: rules.narration.zIndex || 10,
          style: rules.narration.style || {},
          binding: rules.narration.binding || { source: 'passage', paragraphRange: [0, -1] },
          props: rules.narration.props || {}
        }));
      }
    }

    // 5. Choices
    if (inkContent.choiceCount > 0 && rules.choices) {
      if (rules.choices.mode === 'hotspots') {
        // One hotspot per choice, distributed across the scene
        for (var h = 0; h < inkContent.choiceCount; h++) {
          var hRect = computeHotspotRect(h, inkContent.choiceCount, rules.choices.rect);
          widgets.push(createWidget(prefix + 'hotspot_' + h, 'hotspot', {
            rect: hRect,
            zIndex: (rules.choices.zIndex || 15) + h,
            style: rules.choices.buttonStyle || {},
            binding: { source: 'choice', choiceIndex: h }
          }));
        }
      } else {
        // Standard choice buttons widget
        widgets.push(createWidget(prefix + 'choices', 'choices', {
          rect: rules.choices.rect,
          zIndex: rules.choices.zIndex || 20,
          style: rules.choices.style || {},
          binding: { source: 'choices' },
          props: {
            layout: rules.choices.layout || 'vertical',
            buttonStyle: rules.choices.buttonStyle || {}
          }
        }));
      }
    }

    // 6. Day banner (if DAY tag present)
    if (meta.day) {
      widgets.push(createWidget(prefix + 'day', 'textbox', {
        rect: { x: 30, y: 2, w: 40, h: 5 },
        zIndex: 25,
        style: { backgroundColor: 'rgba(74,144,217,0.15)', borderRadius: 4, fontSize: 12, color: '#FFD700', padding: 4, textAlign: 'center', border: '1px solid rgba(74,144,217,0.3)' },
        props: { text: 'Day ' + meta.day }
      }));
    }

    // 7. Create zones from style doc and reparent widgets into them
    widgets = applyZoneStructure(widgets, rules, prefix);

    return widgets;
  }

  // ── Zone Structure from Style Doc ──────────────────────────

  function applyZoneStructure(widgets, rules, prefix) {
    var zoneDefs = rules.zones;
    if (!zoneDefs || !zoneDefs.length) return widgets;

    var zoneWidgets = [];
    var zoneIdMap = {}; // zone name → zone widget id

    // Create zone widgets
    for (var z = 0; z < zoneDefs.length; z++) {
      var def = zoneDefs[z];
      var zoneId = prefix + 'zone_' + sanitizeId(def.name);
      var zone = createWidget(zoneId, 'zone', {
        rect: def.rect,
        zIndex: 2 + z,
        style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1 }
      });
      zone.layout = {
        direction: (def.layout && def.layout.direction) || 'column',
        gap: (def.layout && def.layout.gap !== undefined) ? def.layout.gap : 2,
        align: (def.layout && def.layout.align) || 'stretch',
        wrap: (def.layout && def.layout.wrap) || false,
        columns: (def.layout && def.layout.columns) || 0
      };
      zone.name = def.name;
      zone.parentId = null;
      zone.order = 0;
      zoneWidgets.push(zone);
      zoneIdMap[def.name] = zoneId;
    }

    // Reparent content widgets into matching zones based on 'contains' arrays
    var reparented = {};
    for (var zi = 0; zi < zoneDefs.length; zi++) {
      var contains = zoneDefs[zi].contains || [];
      if (!contains.length) continue;

      var orderCounter = 0;
      for (var wi = 0; wi < widgets.length; wi++) {
        var w = widgets[wi];
        if (reparented[w.id]) continue;

        var wRole = getWidgetRole(w);
        if (contains.indexOf(wRole) !== -1) {
          w.parentId = zoneIdMap[zoneDefs[zi].name];
          w.order = orderCounter++;
          reparented[w.id] = true;
        }
      }
    }

    // Zones first, then content widgets (zone children rendered by zone)
    return zoneWidgets.concat(widgets);
  }

  function getWidgetRole(widget) {
    if (!widget) return '';
    // Match widget type/binding to zone 'contains' role names
    if (widget.type === 'sprite') return 'sprite';
    if (widget.type === 'narration') return 'narration';
    if (widget.type === 'choices' || widget.type === 'hotspot') return 'choices';
    if (widget.type === 'frame') return 'frame';
    if (widget.type === 'speech-bubble') return 'speech-bubble';
    if (widget.type === 'textbox') {
      if (widget.binding && widget.binding.source === 'character') return 'speaker';
      if (widget.id && widget.id.indexOf('_day') !== -1) return 'day';
      return 'textbox';
    }
    if (widget.type === 'image') return 'background';
    return widget.type;
  }

  // ── Generate Director Steps ────────────────────────────────

  function generateDirectorSteps(widgets, rules) {
    var steps = [];
    var trans = rules.transitions || {};
    var sequence = trans.enterSequence || 'staggered';
    var delay = trans.staggerDelayMs || 200;
    var transition = trans.defaultTransition || 'fade';
    var duration = trans.defaultDurationMs || 300;

    if (sequence === 'simultaneous') {
      // One step shows everything
      var actions = [];
      widgets.forEach(function (w) {
        if (w.type === 'choices') return; // choices appear naturally
        actions.push({ type: 'show', widgetId: w.id, transition: transition, durationMs: duration });
      });
      if (actions.length > 0) {
        steps.push(createStep('step_enter', { type: 'enter' }, actions));
      }
    } else if (sequence === 'staggered') {
      // Group by role, stagger groups
      var groups = [
        { filter: function (w) { return w.type === 'image'; }, label: 'bg' },
        { filter: function (w) { return w.type === 'sprite'; }, label: 'sprites' },
        { filter: function (w) { return w.type === 'textbox' && w.id.indexOf('_speaker') !== -1; }, label: 'speaker' },
        { filter: function (w) { return w.type === 'narration' || w.type === 'speech-bubble'; }, label: 'narration' },
        { filter: function (w) { return w.type === 'choices' || w.type === 'hotspot'; }, label: 'choices' },
        { filter: function (w) { return w.type === 'textbox' && w.id.indexOf('_day') !== -1; }, label: 'day' }
      ];

      var stepDelay = 0;
      groups.forEach(function (group, gi) {
        var matching = widgets.filter(group.filter);
        if (matching.length === 0) return;
        var actions = matching.map(function (w) {
          return { type: 'show', widgetId: w.id, transition: transition, durationMs: duration };
        });
        var trigger = stepDelay === 0 ? { type: 'enter' } : { type: 'auto', delayMs: stepDelay };
        steps.push(createStep('step_' + group.label, trigger, actions));
        stepDelay += delay;
      });
    } else if (sequence === 'narrative-order') {
      // Each paragraph appears one at a time
      var bgWidgets = widgets.filter(function (w) { return w.type === 'image' || w.type === 'sprite'; });
      if (bgWidgets.length > 0) {
        steps.push(createStep('step_bg', { type: 'enter' }, bgWidgets.map(function (w) {
          return { type: 'show', widgetId: w.id, transition: transition, durationMs: duration };
        })));
      }
      var narWidgets = widgets.filter(function (w) { return w.type === 'narration' || w.type === 'speech-bubble'; });
      var narDelay = delay;
      narWidgets.forEach(function (w, ni) {
        steps.push(createStep('step_nar_' + ni, { type: 'auto', delayMs: narDelay }, [
          { type: 'show', widgetId: w.id, transition: transition, durationMs: duration }
        ]));
        narDelay += delay;
      });
    }

    return steps;
  }

  // ── Widget / Step Factories ────────────────────────────────

  function createWidget(id, type, overrides) {
    var w = {
      id: id,
      type: type,
      rect: { x: 10, y: 10, w: 30, h: 20 },
      zIndex: 1,
      visible: true,
      locked: false,
      style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1, fontFamily: null, fontSize: null, color: null, padding: 8, boxShadow: null, cssClass: null },
      binding: null,
      props: {},
      label: null
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        if (k === 'style' && overrides[k] && typeof overrides[k] === 'object') {
          Object.keys(overrides[k]).forEach(function (sk) { w.style[sk] = overrides[k][sk]; });
        } else if (k === 'rect' && overrides[k]) {
          Object.keys(overrides[k]).forEach(function (rk) { w.rect[rk] = overrides[k][rk]; });
        } else if (k === 'props' && overrides[k]) {
          Object.keys(overrides[k]).forEach(function (pk) { w.props[pk] = overrides[k][pk]; });
        } else {
          w[k] = overrides[k];
        }
      });
    }
    return w;
  }

  function createStep(id, trigger, actions) {
    return { id: id, trigger: trigger, actions: actions || [], condition: null };
  }

  // ── Layout Helpers ─────────────────────────────────────────

  function computePanelRect(index, total) {
    // Distribute speech bubbles across a grid
    var cols = total <= 2 ? total : (total <= 4 ? 2 : 3);
    var rows = Math.ceil(total / cols);
    var col = index % cols;
    var row = Math.floor(index / cols);
    var gapX = 2, gapY = 2;
    var w = (96 - gapX * (cols - 1)) / cols;
    var h = (90 - gapY * (rows - 1)) / rows;
    return {
      x: 2 + col * (w + gapX),
      y: 2 + row * (h + gapY),
      w: w,
      h: h
    };
  }

  function computeHotspotRect(index, total, containerRect) {
    var cr = containerRect || { x: 10, y: 10, w: 80, h: 60 };
    var cols = Math.min(total, 3);
    var rows = Math.ceil(total / cols);
    var col = index % cols;
    var row = Math.floor(index / cols);
    var w = cr.w / cols;
    var h = cr.h / rows;
    return {
      x: cr.x + col * w,
      y: cr.y + row * h,
      w: w,
      h: h
    };
  }

  function sanitizeId(str) {
    return (str || '').replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 30);
  }

  // ── Main Generation Entry Point ────────────────────────────

  function generateScene(knotName, options) {
    options = options || {};
    var parsedKnot = options.parsedKnot ||
      (state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName]);
    if (!parsedKnot) return null;

    var styleDoc = options.styleDoc || (window.designerStyleDoc && window.designerStyleDoc.ensureStyleDoc());
    if (!styleDoc) return null;

    var meta = extractKnotMeta(parsedKnot);
    var rules = options.rules || (window.designerStyleDoc ? window.designerStyleDoc.getEffectiveRules(meta.type) : styleDoc);
    var inkContent = estimateInkContent(parsedKnot);

    var widgets = generateWidgets(knotName, meta, rules, inkContent);
    var directorSteps = generateDirectorSteps(widgets, rules);

    var bgRef = resolveBackground(meta, rules);

    var scene = {
      id: knotName,
      template: styleDoc.preset || 'generated',
      canvas: {
        width: (rules.canvas && rules.canvas.width) || 1280,
        height: (rules.canvas && rules.canvas.height) || 720,
        background: bgRef,
        backgroundFit: (rules.background && rules.background.fit) || 'cover',
        overlayLayers: []
      },
      widgets: widgets,
      director: {
        steps: directorSteps,
        defaultTiming: {
          delayMs: 0,
          transition: (rules.transitions && rules.transitions.defaultTransition) || 'fade',
          durationMs: (rules.transitions && rules.transitions.defaultDurationMs) || 300
        }
      },
      // Generation metadata for validation
      generated: {
        contentSnapshot: {
          paragraphCount: inkContent.paragraphCount,
          choiceCount: inkContent.choiceCount,
          characters: inkContent.characters,
          location: meta.location || null,
          character: meta.character || null,
          knotType: meta.type || null,
          mood: meta.mood || null
        },
        generatedAt: Date.now(),
        presetUsed: styleDoc.preset || null
      },
      overrides: {},
      pinned: false
    };

    return scene;
  }

  // ── Batch Generation ───────────────────────────────────────

  function generateAllScenes(options) {
    options = options || {};
    var knots = state.parsedData && state.parsedData.knots;
    if (!knots) return { generated: 0, skipped: 0, errors: [] };

    var result = { generated: 0, skipped: 0, errors: [] };
    var filter = options.filter || null;
    var skipExisting = options.skipExisting !== false; // default true
    var skipPinned = options.skipPinned !== false;      // default true

    Object.keys(knots).forEach(function (knotName) {
      // Skip filtered knots
      if (filter && !filter(knotName, knots[knotName])) {
        result.skipped++;
        return;
      }

      // Skip pinned scenes
      if (window.designerData) {
        var existing = window.designerData.getScene(knotName);
        if (skipPinned && existing && existing.pinned) {
          result.skipped++;
          return;
        }
        // Skip manually created scenes (no generated field) unless forced
        if (skipExisting && existing && !existing.generated) {
          result.skipped++;
          return;
        }
      }

      try {
        var scene = generateScene(knotName, { parsedKnot: knots[knotName] });
        if (scene && window.designerData) {
          // Preserve existing overrides only for incremental generation
          if (skipExisting) {
            var old = window.designerData.getScene(knotName);
            if (old && old.overrides && Object.keys(old.overrides).length > 0) {
              scene.overrides = old.overrides;
            }
          }
          window.designerData.setScene(knotName, scene);
          result.generated++;
        } else {
          result.skipped++;
        }
      } catch (e) {
        result.errors.push({ knotName: knotName, error: e.message });
      }
    });

    return result;
  }

  // ── Re-Layout (rearrange existing widgets, don't delete) ────

  function relayoutScene(knotName, layoutId) {
    if (!window.designerData || !window.designerStyleDoc) return false;
    var scene = window.designerData.getScene(knotName);
    if (!scene || !scene.widgets) return false;

    var doc = window.designerStyleDoc.getStyleDoc();
    var presetId = doc ? doc.preset : 'visual-novel';
    var layout = window.designerStyleDoc.getStyleLayout(presetId, layoutId);
    if (!layout || !layout.zones) return false;

    // Snapshot for undo
    if (window.designerHistory) {
      window.designerHistory.pushSceneSnapshot(knotName, 'Re-layout: ' + layout.name);
    }

    // Collect all non-zone widgets (content widgets)
    var contentWidgets = [];
    var oldZoneIds = {};
    for (var i = 0; i < scene.widgets.length; i++) {
      if (scene.widgets[i].type === 'zone') {
        oldZoneIds[scene.widgets[i].id] = true;
      } else {
        // Detach from any old zone
        scene.widgets[i].parentId = null;
        scene.widgets[i].order = 0;
        contentWidgets.push(scene.widgets[i]);
      }
    }

    // Remove old zone widgets
    scene.widgets = contentWidgets;

    // Create new zone widgets from the layout
    var prefix = 'gen_' + sanitizeId(knotName) + '_';
    var newZones = [];
    var zoneIdMap = {};

    for (var z = 0; z < layout.zones.length; z++) {
      var def = layout.zones[z];
      var zoneId = prefix + 'zone_' + sanitizeId(def.name) + '_' + Date.now();
      var zone = createWidget(zoneId, 'zone', {
        rect: def.rect,
        zIndex: 2 + z,
        style: { backgroundColor: null, borderRadius: 0, border: null, opacity: 1 }
      });
      zone.layout = {
        direction: (def.layout && def.layout.direction) || 'column',
        gap: (def.layout && def.layout.gap !== undefined) ? def.layout.gap : 2,
        align: (def.layout && def.layout.align) || 'stretch',
        wrap: (def.layout && def.layout.wrap) || false,
        columns: (def.layout && def.layout.columns) || 0
      };
      zone.name = def.name;
      zone.parentId = null;
      zone.order = 0;
      newZones.push(zone);
      zoneIdMap[def.name] = zoneId;
    }

    // Reparent content widgets into new zones based on contains
    var reparented = {};
    for (var zi = 0; zi < layout.zones.length; zi++) {
      var contains = layout.zones[zi].contains || [];
      if (!contains.length) continue;

      var orderCounter = 0;
      for (var wi = 0; wi < contentWidgets.length; wi++) {
        var w = contentWidgets[wi];
        if (reparented[w.id]) continue;

        var wRole = getWidgetRole(w);
        if (contains.indexOf(wRole) !== -1) {
          w.parentId = zoneIdMap[layout.zones[zi].name];
          w.order = orderCounter++;
          reparented[w.id] = true;
        }
      }
    }

    // Combine: zones first, then content
    scene.widgets = newZones.concat(contentWidgets);

    window.designerData.setScene(knotName, scene);
    return true;
  }

  // ── Public API ─────────────────────────────────────────────

  window.designerSceneGen = {
    generateScene: generateScene,
    generateAllScenes: generateAllScenes,
    estimateInkContent: estimateInkContent,
    extractKnotMeta: extractKnotMeta,
    relayoutScene: relayoutScene,
    getWidgetRole: getWidgetRole
  };

  console.log('[TellStory] designer-scene-gen.js loaded');
})();
