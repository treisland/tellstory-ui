/* ============================================================
   TellStory Preview — Play-test story in sandboxed iframe
   Extracted from editor.js monolith.
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var cachedInkJs = '';

  // Pre-fetch ink-full.js for the sandboxed iframe (no allow-same-origin)
  fetch('ink-full.js').then(function (r) { return r.text(); }).then(function (t) { cachedInkJs = t; });

  // ── Open Preview ─────────────────────────────────────────

  function openPreview() {
    if (!state.rawSource && !state.parsedData) {
      alert('No story loaded. Load a file first.');
      return;
    }
    if (!cachedInkJs) {
      alert('Preview engine is still loading. Please try again in a moment.');
      return;
    }

    var modal = document.getElementById('preview-modal');
    var frame = document.getElementById('preview-frame');
    if (!modal || !frame) return;

    // Get current source — use rebuilt source if edits exist
    var source = state.rawSource;
    var hasEdits = window.storyExport && window.storyExport.getModifiedKnots && Object.keys(window.storyExport.getModifiedKnots()).length > 0;
    if (hasEdits && window.editor && window.editor.rebuildSource) {
      window.editor.rebuildSource();
      source = state.rawSource;
    }

    // Safety net: ensure -> start divert exists if story has a start knot
    // Without this, inkjs has no entry point and ends immediately
    if (/^===\s*start\s*===/m.test(source) && !/^\s*->\s*start\b/m.test(source)) {
      var headerIdx = source.search(/^===\s*\w+\s*===/m);
      if (headerIdx > -1) {
        source = source.substring(0, headerIdx) + '-> start\n\n' + source.substring(headerIdx);
      } else {
        source = '-> start\n\n' + source;
      }
    }

    modal.hidden = false;

    // Pass source to iframe via postMessage after it loads
    var previewHtml = buildPreviewHtml();
    frame.srcdoc = previewHtml;
    // Build portrait map for preview
    var previewPortraits = {};
    (state.characters || []).forEach(function (ch) {
      var key = (ch.key || ch.name || '').toLowerCase();
      var name = ch.name || key;
      if (ch.portraits && ch.portraits['default']) {
        var val = ch.portraits['default'];
        if (val.indexOf('data:') !== 0 && val.indexOf('../') !== 0) val = '../' + val;
        previewPortraits[name.toLowerCase()] = { name: name, src: val, color: ch.color || '#4A90D9' };
      }
    });

    frame.onload = function () {
      // Target '*' required: sandboxed iframe without allow-same-origin has opaque origin
      frame.contentWindow.postMessage({ type: 'ink-source', source: source, portraits: previewPortraits }, '*');
    };
  }

  // ── Close Preview ────────────────────────────────────────

  function closePreview() {
    var modal = document.getElementById('preview-modal');
    var frame = document.getElementById('preview-frame');
    if (modal) modal.hidden = true;
    if (frame) frame.srcdoc = '';
  }

  // ── Build Preview HTML ───────────────────────────────────

  function buildPreviewHtml() {
    return [
      '<!DOCTYPE html>',
      '<html><head><meta charset="UTF-8"><style>',
      'body { background: #1a1a2e; color: #e0e0e0; font-family: "Libre Franklin", "Segoe UI", sans-serif; padding: 24px; max-width: 700px; margin: 0 auto; line-height: 1.7; }',
      'h2 { color: #4A90D9; margin-bottom: 16px; }',
      '.passage { margin-bottom: 12px; }',
      '.passage-with-speaker { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px; }',
      '.speaker-portrait { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0; border: 2px solid #4A90D9; }',
      '.speaker-bubble { flex: 1; }',
      '.speaker-name { font-weight: 700; font-size: 13px; margin-bottom: 2px; display: block; }',
      '.speaker-text { margin: 0; }',
      '.speaker-continued { margin-left: 58px; margin-bottom: 12px; }',
      '.choices { margin-top: 20px; }',
      '.choice { display: block; background: #16213e; border: 1px solid #2a2a4a; color: #e0e0e0; padding: 10px 16px; margin: 6px 0; cursor: pointer; font-size: 14px; border-radius: 4px; text-align: left; width: 100%; font-family: inherit; transition: border-color 0.15s; }',
      '.choice:hover { background: #243154; border-color: #4A90D9; }',
      '.tag { font-size: 11px; color: #5a6278; font-family: "Source Code Pro", monospace; margin-bottom: 2px; }',
      '.day-banner { text-align: center; margin: 24px 0 12px; padding: 8px 16px; background: rgba(74,144,217,0.1); border: 1px solid rgba(74,144,217,0.3); border-radius: 6px; color: #4A90D9; font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; }',
      '.end { text-align: center; margin-top: 40px; padding: 20px; border: 1px solid #2a2a4a; border-radius: 8px; }',
      '.end h3 { color: #50C878; margin-bottom: 8px; }',
      '.error { color: #E74C3C; background: rgba(231,76,60,0.1); padding: 12px; border-radius: 4px; white-space: pre-wrap; font-family: "Source Code Pro", monospace; font-size: 12px; }',
      '.compiling { color: #8892a8; font-style: italic; }',
      '#content { min-height: 60vh; }',
      '</style></head><body>',
      '<h2>&#9654; Story Preview</h2>',
      '<div id="content"><p class="compiling">Compiling story...</p></div>',
      '<script>' + cachedInkJs + '<\/script>',
      '<script>',
      'var storyEl = document.getElementById("content");',
      'var story = null;',
      'var portraits = {};',
      'var charNames = [];',
      '',
      'window.addEventListener("message", function(evt) {',
      '  if (!evt.data || evt.data.type !== "ink-source") return;',
      '  if (evt.data.portraits) portraits = evt.data.portraits;',
      '  charNames = Object.keys(portraits).map(function(k) {',
      '    return { key: k, name: portraits[k].name, re: new RegExp("\\\\b" + portraits[k].name + "\\\\b", "gi") };',
      '  });',
      '  try {',
      '    var compiler = new inkjs.Compiler(evt.data.source);',
      '    var compiled = compiler.Compile();',
      '    story = new inkjs.Story(compiled.ToJson());',
      '    render();',
      '  } catch(e) {',
      '    var errDiv = document.createElement("div"); errDiv.className = "error"; errDiv.textContent = "Compile error:\\n" + e.message; storyEl.innerHTML = ""; storyEl.appendChild(errDiv);',
      '  }',
      '});',
      '',
      'function parseTags(tags) {',
      '  var info = { speaker: null, day: null, otherTags: [] };',
      '  if (!tags) return info;',
      '  for (var i = 0; i < tags.length; i++) {',
      '    var tag = tags[i];',
      '    var cm = tag.match(/^CHARACTER:\\s*(.+)$/i);',
      '    var dm = tag.match(/^DAY:\\s*(\\d+)$/i);',
      '    var sm = tag.match(/^speaker:\\s*(.+)$/i);',
      '    if (cm) { info.speaker = cm[1].trim(); }',
      '    else if (sm) { info.speaker = sm[1].trim(); }',
      '    else if (dm) { info.day = dm[1]; }',
      '    else if (/^(?:TYPE|DECISION|INVESTIGATION|TRANSITION|TRIGGER|MERGE|GATE)$/i.test(tag) || /^TYPE:/i.test(tag)) {}',
      '    else { info.otherTags.push(tag); }',
      '  }',
      '  return info;',
      '}',
      '',
      '// Detect speaker from text content — mirrors game detectSpeaker() logic',
      'function detectSpeaker(text) {',
      '  if (charNames.length === 0) return null;',
      '  var plain = text.replace(/<[^>]+>/g, "");',
      '  var hasDialogue = /[""\\u201C\\u201D]/.test(plain);',
      '  var actionVerbs = /\\b(?:says?|asks?|whispers?|shouts?|laughs?|sighs?|stares?|nods?|slides?|pulls?|smiles?|texts?|calls?|appears?|narrows|lowers|bursts?|confirms?|tells?|looks? (?:up|down|away|at)|turns? (?:to|around)|walks?|stands?|sits?|leans?|grabs?|hands?|raises?|shakes?|frowns?|pauses?|puts?|cranks?|slaps?|flips?|kicks?|shines?|fires?|swings?|chants?|drops?|coughs?)\\b/i;',
      '  var hasAction = actionVerbs.test(plain);',
      '  if (!hasDialogue && !hasAction) return null;',
      '',
      '  // Build quote ranges',
      '  var quoteRanges = [];',
      '  var qre = /[""\\u201C]([^""\\u201D]*?)[""\\u201D]/g;',
      '  var qm;',
      '  while ((qm = qre.exec(plain)) !== null) { quoteRanges.push([qm.index, qm.index + qm[0].length]); }',
      '  function isInQuote(pos) { for (var i=0;i<quoteRanges.length;i++) { if (pos>=quoteRanges[i][0]&&pos<quoteRanges[i][1]) return true; } return false; }',
      '',
      '  // Find all character mentions',
      '  var mentions = [];',
      '  for (var i = 0; i < charNames.length; i++) {',
      '    var c = charNames[i];',
      '    c.re.lastIndex = 0;',
      '    var m;',
      '    while ((m = c.re.exec(plain)) !== null) { mentions.push({ key: c.key, pos: m.index }); }',
      '  }',
      '  if (mentions.length === 0) return null;',
      '',
      '  // Prefer mentions outside quotes (narrator attribution)',
      '  var outside = mentions.filter(function(m) { return !isInQuote(m.pos); });',
      '  if (outside.length > 0) return outside[0].key;',
      '',
      '  // All inside quotes — only attribute if it looks like self-intro',
      '  return null;',
      '}',
      '',
      'function hasQuotes(text) { return /[""\\u201C\\u201D]/.test(text); }',
      '',
      'function render() {',
      '  storyEl.innerHTML = "";',
      '  var lastSpeaker = null;',
      '  var tagSpeaker = null;',
      '',
      '  while (story.canContinue) {',
      '    var text = story.Continue();',
      '    var tags = story.currentTags;',
      '    var tagInfo = parseTags(tags);',
      '',
      '    // Knot boundary: update tag-based speaker',
      '    if (tags && tags.length > 0) {',
      '      tagSpeaker = tagInfo.speaker ? tagInfo.speaker.toLowerCase() : null;',
      '      lastSpeaker = null;',
      '    }',
      '',
      '    if (tagInfo.day) {',
      '      var dayBanner = document.createElement("div");',
      '      dayBanner.className = "day-banner";',
      '      dayBanner.textContent = "Day " + tagInfo.day;',
      '      storyEl.appendChild(dayBanner);',
      '    }',
      '',
      '    if (tagInfo.otherTags.length > 0) {',
      '      var tagDiv = document.createElement("div");',
      '      tagDiv.className = "tag";',
      '      tagDiv.textContent = tagInfo.otherTags.join(" | ");',
      '      storyEl.appendChild(tagDiv);',
      '    }',
      '',
      '    if (!text.trim()) continue;',
      '',
      '    // Hybrid speaker detection: inline # speaker: tag > line-level name detection > knot-level CHARACTER: tag',
      '    var lineSpeaker = detectSpeaker(text);',
      '    var effectiveSpeaker = lineSpeaker || tagSpeaker;',
      '',
      '    // For bare dialogue with no detected speaker, inherit last speaker',
      '    if (!effectiveSpeaker && hasQuotes(text) && lastSpeaker) {',
      '      var outsideQuote = text.replace(/[""\\u201C][^""\\u201D]*[""\\u201D]/g, "").replace(/<[^>]+>/g, "").trim();',
      '      if (outsideQuote.length < 20) effectiveSpeaker = lastSpeaker;',
      '    }',
      '',
      '    var speakerData = effectiveSpeaker ? portraits[effectiveSpeaker] : null;',
      '',
      '    if (speakerData && effectiveSpeaker !== lastSpeaker) {',
      '      // New speaker — show portrait + name',
      '      var wrapper = document.createElement("div");',
      '      wrapper.className = "passage-with-speaker";',
      '      if (speakerData.src) {',
      '        var img = document.createElement("img");',
      '        img.className = "speaker-portrait";',
      '        img.src = speakerData.src;',
      '        img.alt = speakerData.name;',
      '        img.style.borderColor = speakerData.color;',
      '        img.onerror = function() { this.style.display = "none"; };',
      '        wrapper.appendChild(img);',
      '      }',
      '      var bubble = document.createElement("div");',
      '      bubble.className = "speaker-bubble";',
      '      var nameEl = document.createElement("span");',
      '      nameEl.className = "speaker-name";',
      '      nameEl.style.color = speakerData.color;',
      '      nameEl.textContent = speakerData.name;',
      '      var textEl = document.createElement("div");',
      '      textEl.className = "speaker-text";',
      '      textEl.textContent = text;',
      '      bubble.appendChild(nameEl);',
      '      bubble.appendChild(textEl);',
      '      wrapper.appendChild(bubble);',
      '      storyEl.appendChild(wrapper);',
      '      lastSpeaker = effectiveSpeaker;',
      '    } else if (speakerData && effectiveSpeaker === lastSpeaker) {',
      '      // Same speaker continues — indent, no duplicate portrait',
      '      var p = document.createElement("div");',
      '      p.className = "speaker-continued";',
      '      p.textContent = text;',
      '      storyEl.appendChild(p);',
      '    } else {',
      '      // Narrative / no speaker',
      '      var p = document.createElement("div");',
      '      p.className = "passage";',
      '      p.textContent = text;',
      '      storyEl.appendChild(p);',
      '      // Long non-dialogue text resets speaker context',
      '      if (!hasQuotes(text) && text.replace(/<[^>]+>/g, "").length > 60) lastSpeaker = null;',
      '    }',
      '  }',
      '',
      '  if (story.currentChoices.length > 0) {',
      '    var choicesDiv = document.createElement("div");',
      '    choicesDiv.className = "choices";',
      '    story.currentChoices.forEach(function(choice, i) {',
      '      var btn = document.createElement("button");',
      '      btn.className = "choice";',
      '      btn.textContent = choice.text;',
      '      btn.addEventListener("click", function() {',
      '        story.ChooseChoiceIndex(i);',
      '        render();',
      '        window.scrollTo(0, document.body.scrollHeight);',
      '      });',
      '      choicesDiv.appendChild(btn);',
      '    });',
      '    storyEl.appendChild(choicesDiv);',
      '  } else {',
      '    var endDiv = document.createElement("div");',
      '    endDiv.className = "end";',
      '    var endH = document.createElement("h3"); endH.textContent = "THE END"; var endP = document.createElement("p"); endP.textContent = "Story complete."; endDiv.appendChild(endH); endDiv.appendChild(endP);',
      '    storyEl.appendChild(endDiv);',
      '  }',
      '}',
      '<\/script>',
      '</body></html>'
    ].join('\n');
  }

  // ── Public API ───────────────────────────────────────────

  window.storyPreview = {
    openPreview: openPreview,
    closePreview: closePreview
  };

  console.log('[TellStory] preview.js loaded');
})();
