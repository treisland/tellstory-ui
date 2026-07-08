/* ============================================================
   TellStory Character Studio — Living Worksheet Workspace
   Exposes: window.characterStudio
   ============================================================ */
(function () {
  'use strict';

  var data = null;
  var dom = {};
  var activeId = null;
  var activeTab = 'profile';

  function esc(value) {
    return window.TSCore && window.TSCore.escapeHtml ? window.TSCore.escapeHtml(value) : String(value || '');
  }

  function init() {
    data = window.characterStudioData;
    dom.root = document.getElementById('character-studio-container');
    if (!dom.root || !data) return;
    if (dom.root.getAttribute('data-ready') === '1') return;
    dom.root.setAttribute('data-ready', '1');
    renderShell();
    bindEvents();
    if (window.workspace) {
      window.workspace.onActivate('characters', refresh);
    }
    if (window.TSCore) {
      window.TSCore.on('story:loaded', refresh);
      window.TSCore.on('story:edited', refresh);
      window.TSCore.on('character:worksheet-updated', refresh);
    }
    refresh();
    console.log('[TellStory] character-studio.js initialized');
  }

  function renderShell() {
    dom.root.innerHTML =
      '<section class="cs-shell">' +
        '<aside class="cs-rail">' +
          '<div class="cs-rail-head">' +
            '<div><h2>Character Studio</h2><p>Living worksheets for cast, voice, visuals, and prompts.</p></div>' +
            '<button class="btn btn-small btn-primary" id="cs-generate-all">Generate All</button>' +
          '</div>' +
          '<div id="cs-character-list" class="cs-character-list"></div>' +
        '</aside>' +
        '<main class="cs-main">' +
          '<div id="cs-empty" class="cs-empty"><h2>No characters yet</h2><p>Add # CHARACTER: tags to scenes, then return here to create living worksheets.</p></div>' +
          '<div id="cs-detail" class="cs-detail" hidden>' +
            '<div class="cs-hero">' +
              '<div><p class="cs-kicker">Living Worksheet</p><h1 id="cs-title"></h1><p id="cs-subtitle"></p></div>' +
              '<div class="cs-hero-actions">' +
                '<button class="btn btn-small" id="cs-refresh">Refresh From Story</button>' +
                '<button class="btn btn-small btn-primary" id="cs-prompts">Generate Prompts</button>' +
                '<button class="btn btn-small" id="cs-ai-profile">AI Worksheet</button>' +
              '</div>' +
            '</div>' +
            '<div id="cs-tabs" class="cs-tabs">' +
              '<button data-cs-tab="profile">Profile</button>' +
              '<button data-cs-tab="voice">Voice</button>' +
              '<button data-cs-tab="visual">Visual</button>' +
              '<button data-cs-tab="prompts">Prompts</button>' +
              '<button data-cs-tab="evidence">Evidence</button>' +
            '</div>' +
            '<div id="cs-tab-body" class="cs-tab-body"></div>' +
          '</div>' +
        '</main>' +
        '<aside class="cs-side">' +
          '<div class="cs-side-card">' +
            '<h3>Production Status</h3>' +
            '<div class="cs-score-ring"><span id="cs-score">0%</span></div>' +
            '<p id="cs-score-copy">Generate a worksheet to start.</p>' +
          '</div>' +
          '<div class="cs-side-card">' +
            '<h3>Quick Actions</h3>' +
            '<button class="btn btn-small btn-block" id="cs-ai-voice">AI Voice Rules</button>' +
            '<button class="btn btn-small btn-block" id="cs-ai-visual">AI Visual Brief</button>' +
            '<button class="btn btn-small btn-block" id="cs-ai-consistency">AI Consistency Check</button>' +
          '</div>' +
          '<div class="cs-side-card">' +
            '<h3>Asset Checklist</h3>' +
            '<div id="cs-asset-checklist" class="cs-asset-checklist"></div>' +
          '</div>' +
        '</aside>' +
      '</section>';
    dom.list = document.getElementById('cs-character-list');
    dom.empty = document.getElementById('cs-empty');
    dom.detail = document.getElementById('cs-detail');
    dom.title = document.getElementById('cs-title');
    dom.subtitle = document.getElementById('cs-subtitle');
    dom.tabs = document.getElementById('cs-tabs');
    dom.body = document.getElementById('cs-tab-body');
    dom.score = document.getElementById('cs-score');
    dom.scoreCopy = document.getElementById('cs-score-copy');
    dom.assets = document.getElementById('cs-asset-checklist');
  }

  function bindEvents() {
    dom.root.addEventListener('click', function (e) {
      var target = e.target;
      var charBtn = target.closest && target.closest('[data-cs-character]');
      if (charBtn) {
        activeId = charBtn.getAttribute('data-cs-character');
        render();
        return;
      }
      var tabBtn = target.closest && target.closest('[data-cs-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-cs-tab');
        renderDetail();
        return;
      }
      var lockBtn = target.closest && target.closest('[data-cs-lock]');
      if (lockBtn) {
        toggleLock(lockBtn.getAttribute('data-cs-lock'));
        return;
      }
      var copyBtn = target.closest && target.closest('[data-cs-copy]');
      if (copyBtn) {
        copyPrompt(copyBtn.getAttribute('data-cs-copy'), copyBtn);
        return;
      }
    });

    dom.root.addEventListener('input', function (e) {
      var target = e.target;
      if (!target || !target.getAttribute || !target.getAttribute('data-cs-field')) return;
      saveField(target.getAttribute('data-cs-field'), target.value, target.getAttribute('data-cs-list') === '1');
    });

    document.getElementById('cs-generate-all').addEventListener('click', generateAll);
    document.getElementById('cs-refresh').addEventListener('click', function () { if (activeId) { data.refreshWorksheet(activeId); render(); toast('Worksheet refreshed from story evidence.'); } });
    document.getElementById('cs-prompts').addEventListener('click', function () { if (activeId) { data.updateGeneratedPrompts(activeId); activeTab = 'prompts'; render(); toast('Image prompts generated.'); } });
    document.getElementById('cs-ai-profile').addEventListener('click', function () { triggerAi('character_generate_worksheet'); });
    document.getElementById('cs-ai-voice').addEventListener('click', function () { triggerAi('character_voice'); });
    document.getElementById('cs-ai-visual').addEventListener('click', function () { triggerAi('character_visual_prompt'); });
    document.getElementById('cs-ai-consistency').addEventListener('click', function () { triggerAi('character_consistency'); });
  }

  function refresh() {
    if (!dom.root || !data) return;
    render();
  }

  function getCharactersWithWorksheets() {
    var discovered = data.discoverCharacters();
    var worksheets = data.getWorksheets();
    var map = {};
    discovered.forEach(function (ch) { map[ch.id] = ch; });
    Object.keys(worksheets).forEach(function (id) {
      if (!map[id]) {
        map[id] = {
          id: id,
          displayName: worksheets[id].displayName || id,
          taggedKnots: [],
          mentionedKnots: [],
          knots: [],
          sceneCount: 0
        };
      }
    });
    return Object.keys(map).map(function (id) { return map[id]; }).sort(function (a, b) { return a.displayName.localeCompare(b.displayName); });
  }

  function render() {
    var chars = getCharactersWithWorksheets();
    if (!activeId && chars.length) activeId = chars[0].id;
    renderList(chars);
    renderDetail();
  }

  function renderList(chars) {
    if (!chars.length) {
      dom.list.innerHTML = '<div class="cs-list-empty">No tagged characters found.</div>';
      dom.empty.hidden = false;
      dom.detail.hidden = true;
      return;
    }
    var worksheets = data.getWorksheets();
    dom.list.innerHTML = chars.map(function (ch) {
      var ws = worksheets[ch.id];
      var score = ws ? data.readinessScore(ws) : 0;
      var status = ws ? score + '% ready' : 'No worksheet';
      return '<button class="cs-character-row' + (ch.id === activeId ? ' active' : '') + '" data-cs-character="' + esc(ch.id) + '">' +
        '<span class="cs-avatar">' + esc((ch.displayName || '?').charAt(0).toUpperCase()) + '</span>' +
        '<span><strong>' + esc(ch.displayName) + '</strong><em>' + esc(status) + ' / ' + (ch.sceneCount || 0) + ' scenes</em></span>' +
      '</button>';
    }).join('');
  }

  function renderDetail() {
    var ws = activeId ? data.getWorksheet(activeId) : null;
    var discovered = data.discoverCharacters().filter(function (c) { return c.id === activeId; })[0];
    if (!activeId) {
      dom.empty.hidden = false;
      dom.detail.hidden = true;
      return;
    }
    if (!ws && discovered) ws = data.putWorksheet(data.createWorksheet(discovered.displayName));
    if (!ws) return;

    dom.empty.hidden = true;
    dom.detail.hidden = false;
    dom.title.textContent = ws.displayName;
    dom.subtitle.textContent = 'Canon, voice, visuals, secrets, prompts, and evidence in one editable worksheet.';

    var score = data.readinessScore(ws);
    dom.score.textContent = score + '%';
    dom.scoreCopy.textContent = score >= 80 ? 'Production-ready reference.' : score >= 45 ? 'Useful, with a few gaps to fill.' : 'Needs core canon and visual anchors.';
    dom.assets.innerHTML = renderAssetChecklist(ws);

    var tabs = dom.tabs.querySelectorAll('button');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-cs-tab') === activeTab);
    }

    if (activeTab === 'profile') dom.body.innerHTML = renderProfile(ws);
    if (activeTab === 'voice') dom.body.innerHTML = renderVoice(ws);
    if (activeTab === 'visual') dom.body.innerHTML = renderVisual(ws);
    if (activeTab === 'prompts') dom.body.innerHTML = renderPrompts(ws);
    if (activeTab === 'evidence') dom.body.innerHTML = renderEvidence(ws);
  }

  function renderAssetChecklist(ws) {
    var items = (ws.assets && ws.assets.neededAssets) || [];
    if (!items.length) return '<p class="cs-muted">No asset needs listed.</p>';
    return items.map(function (item) { return '<label><input type="checkbox" disabled> ' + esc(item) + '</label>'; }).join('');
  }

  function meta(field) {
    if (!field) return '';
    var bits = [field.source || 'manual', field.confidence || 'low', field.status || 'draft'];
    return '<span class="cs-field-meta">' + esc(bits.join(' / ')) + '</span>';
  }

  function textInput(label, path, field, placeholder) {
    return '<label class="cs-field"><span>' + esc(label) + lockButton(path, field) + '</span>' +
      '<input class="form-input" data-cs-field="' + esc(path) + '" value="' + esc(data.textValue(field)) + '" placeholder="' + esc(placeholder || '') + '"' + (field && field.locked ? ' readonly' : '') + '>' +
      meta(field) + '</label>';
  }

  function textArea(label, path, field, placeholder) {
    return '<label class="cs-field cs-field-wide"><span>' + esc(label) + lockButton(path, field) + '</span>' +
      '<textarea class="form-input" rows="4" data-cs-field="' + esc(path) + '" placeholder="' + esc(placeholder || '') + '"' + (field && field.locked ? ' readonly' : '') + '>' + esc(data.textValue(field)) + '</textarea>' +
      meta(field) + '</label>';
  }

  function listInput(label, path, field, placeholder) {
    return '<label class="cs-field"><span>' + esc(label) + lockButton(path, field) + '</span>' +
      '<input class="form-input" data-cs-field="' + esc(path) + '" data-cs-list="1" value="' + esc(data.listValue(field).join(', ')) + '" placeholder="' + esc(placeholder || 'comma-separated') + '"' + (field && field.locked ? ' readonly' : '') + '>' +
      meta(field) + '</label>';
  }

  function lockButton(path, field) {
    return '<button type="button" class="cs-lock' + (field && field.locked ? ' locked' : '') + '" data-cs-lock="' + esc(path) + '" title="' + (field && field.locked ? 'Unlock field' : 'Lock field') + '">' + (field && field.locked ? 'Locked' : 'Lock') + '</button>';
  }

  function renderProfile(ws) {
    return '<div class="cs-grid">' +
      textInput('Pronouns', 'pronouns', ws.pronouns, 'she/her, they/them...') +
      listInput('Narrative Roles', 'roles.narrative', ws.roles.narrative, 'protagonist, mentor, suspect') +
      listInput('Gameplay Roles', 'roles.gameplay', ws.roles.gameplay, 'companion, quest giver') +
      listInput('Arc Roles', 'roles.arc', ws.roles.arc, 'false ally, becomes ally') +
      textInput('Age Range', 'identity.ageRange', ws.identity.ageRange, 'late 30s') +
      textInput('Occupation / Social Role', 'identity.occupation', ws.identity.occupation, 'harbor archivist') +
      textArea('Public Face', 'identity.publicFace', ws.identity.publicFace, 'What the player believes at first.') +
      textArea('Author Truth', 'identity.authorTruth', ws.identity.authorTruth, 'Spoiler-safe author knowledge.') +
      textArea('Reveal Plan', 'identity.revealPlan', ws.identity.revealPlan, 'When and how hidden truth can surface.') +
      listInput('Core Traits', 'personality.coreTraits', ws.personality.coreTraits, 'guarded, precise, protective') +
      textArea('Wants', 'personality.wants', ws.personality.wants, 'What pushes them through the story.') +
      textArea('Fears', 'personality.fears', ws.personality.fears, 'What pressure exposes them.') +
      listInput('Secrets', 'personality.secrets', ws.personality.secrets, 'spoiler-protected facts') +
      listInput('Continuity Rules', 'continuityRules', ws.continuityRules, 'never uses contractions, carries keyring') +
    '</div>';
  }

  function renderVoice(ws) {
    return '<div class="cs-grid">' +
      textArea('Voice Summary', 'voice.summary', ws.voice.summary, 'How this character sounds on the page.') +
      listInput('Speech Patterns', 'voice.speechPatterns', ws.voice.speechPatterns, 'short sentences, dry corrections') +
      listInput('Avoids Saying', 'voice.avoidsSaying', ws.voice.avoidsSaying, 'direct emotional confessions') +
      listInput('Sample Lines', 'voice.sampleLines', ws.voice.sampleLines, 'canonical lines or extracted dialogue') +
      listInput('Anti-Examples', 'voice.antiExamples', ws.voice.antiExamples, 'phrases that sound wrong') +
    '</div>';
  }

  function renderVisual(ws) {
    return '<div class="cs-grid">' +
      textArea('Visual Anchor', 'visual.visualAnchor', ws.visual.visualAnchor, 'One durable visual identity sentence.') +
      textInput('Face', 'visual.face', ws.visual.face, 'tired gray-green eyes, angular face') +
      textInput('Hair', 'visual.hair', ws.visual.hair, 'dark hair tied loosely back') +
      textInput('Wardrobe', 'visual.wardrobe', ws.visual.wardrobe, 'weathered olive wool coat') +
      textInput('Silhouette / Posture', 'visual.silhouette', ws.visual.silhouette, 'narrow, upright, practical') +
      listInput('Palette', 'visual.palette', ws.visual.palette, 'olive, brass, storm gray') +
      listInput('Props / Symbols', 'visual.props', ws.visual.props, 'brass keyring, ledger') +
      listInput('Must Include', 'visual.mustInclude', ws.visual.mustInclude, 'gray-green eyes, ink-stained fingers') +
      listInput('Never Include', 'visual.neverInclude', ws.visual.neverInclude, 'fantasy armor, modern techwear') +
    '</div>';
  }

  function promptBox(label, path, field) {
    return '<div class="cs-prompt-box"><div><strong>' + esc(label) + '</strong>' + lockButton(path, field) + '</div>' +
      '<textarea class="form-input" rows="5" data-cs-field="' + esc(path) + '"' + (field && field.locked ? ' readonly' : '') + '>' + esc(data.textValue(field)) + '</textarea>' +
      '<button class="btn btn-small" data-cs-copy="' + esc(path) + '">Copy</button></div>';
  }

  function renderPrompts(ws) {
    return '<div class="cs-prompt-grid">' +
      promptBox('Canonical Identity Prompt', 'prompts.canonical', ws.prompts.canonical) +
      promptBox('Portrait Prompt', 'prompts.portrait', ws.prompts.portrait) +
      promptBox('Full Body Sprite Prompt', 'prompts.fullBody', ws.prompts.fullBody) +
      promptBox('Expression Sheet Prompt', 'prompts.expressionSheet', ws.prompts.expressionSheet) +
      promptBox('Negative Prompt', 'prompts.negative', ws.prompts.negative) +
    '</div>';
  }

  function renderEvidence(ws) {
    var ev = ws.evidence || {};
    var samples = ev.dialogueSamples || [];
    return '<div class="cs-evidence">' +
      '<div class="cs-evidence-card"><h3>Appearances</h3><p>Tagged scenes: ' + esc((ev.taggedKnots || []).join(', ') || 'none') + '</p><p>Mentions: ' + esc((ev.mentionedKnots || []).join(', ') || 'none') + '</p></div>' +
      '<div class="cs-evidence-card"><h3>Dialogue Samples</h3>' + (samples.length ? samples.map(function (s) { return '<blockquote>' + esc(s) + '</blockquote>'; }).join('') : '<p class="cs-muted">No dialogue samples found yet.</p>') + '</div>' +
      '<div class="cs-evidence-card"><h3>Source Notes</h3>' + ((ev.sourceLines || []).length ? '<pre>' + esc((ev.sourceLines || []).join('\n')) + '</pre>' : '<p class="cs-muted">No source notes yet.</p>') + '</div>' +
    '</div>';
  }

  function saveField(path, rawValue, isList) {
    var ws = data.getWorksheet(activeId);
    if (!ws) return;
    var value = isList ? rawValue.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : rawValue;
    if (data.setField(ws, path, value, 'manual')) data.putWorksheet(ws);
  }

  function toggleLock(path) {
    var ws = data.getWorksheet(activeId);
    if (!ws) return;
    var target = path.split('.').reduce(function (cur, key) { return cur && cur[key]; }, ws);
    data.lockField(ws, path, !(target && target.locked));
    data.putWorksheet(ws);
    renderDetail();
  }

  function copyPrompt(path, btn) {
    var ws = data.getWorksheet(activeId);
    var target = path.split('.').reduce(function (cur, key) { return cur && cur[key]; }, ws);
    var text = data.textValue(target);
    if (!text) return;
    navigator.clipboard.writeText(text).then(function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1200);
    });
  }

  function generateAll() {
    var chars = data.discoverCharacters();
    for (var i = 0; i < chars.length; i++) {
      if (!data.getWorksheet(chars[i].id)) data.putWorksheet(data.createWorksheet(chars[i].displayName));
    }
    if (!activeId && chars[0]) activeId = chars[0].id;
    render();
    toast('Generated worksheets for discovered characters.');
  }

  function triggerAi(actionId) {
    if (!activeId || !window.aiPanel || !window.aiPanel.triggerAction) {
      toast('Open the AI panel settings before using AI actions.');
      return;
    }
    var ws = data.getWorksheet(activeId);
    window.characterStudioActiveId = activeId;
    if (ws && window.editor && window.editor.state && ws.evidence && ws.evidence.knots && ws.evidence.knots[0]) {
      window.aiPanel.triggerAction(actionId, ws.evidence.knots[0]);
    } else {
      window.aiPanel.triggerAction(actionId);
    }
  }

  function openCharacter(idOrName) {
    activeId = data.slugify(idOrName);
    if (window.workspace) window.workspace.switchTo('characters');
    render();
  }

  function toast(message) {
    if (window.editor && window.editor.showToast) window.editor.showToast(message);
    else console.log('[Character Studio]', message);
  }

  window.characterStudio = {
    init: init,
    refresh: refresh,
    openCharacter: openCharacter
  };

  console.log('[TellStory] character-studio.js loaded');
})();
