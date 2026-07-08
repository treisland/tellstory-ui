/* ============================================================
   TellStory Character Studio - Living Worksheet Workspace
   Exposes: window.characterStudio
   ============================================================ */
(function () {
  'use strict';

  var data = null;
  var dom = {};
  var activeRef = null;
  var activeTab = 'profile';
  var activeFilter = 'story';
  var assetLibraryResults = [];
  var characterPipeline = null;
  var enrichmentJobs = {};
  var statusTimer = null;

  function esc(value) {
    return window.TSCore && window.TSCore.escapeHtml ? window.TSCore.escapeHtml(value) : String(value || '');
  }

  function makeRef(scope, id) {
    return (scope === 'story' ? 'story' : 'global') + ':' + id;
  }

  function parseRef(ref) {
    var parts = String(ref || '').split(':');
    return {
      scope: parts[0] === 'global' ? 'global' : 'story',
      id: parts.slice(1).join(':') || parts[0] || ''
    };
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
            '<div><h2>Character Studio</h2><p>Living worksheets for cast, voice, visuals, and reusable character templates.</p></div>' +
            '<div class="cs-rail-actions">' +
              '<button class="btn btn-small btn-primary" id="cs-new-character">New Character</button>' +
              '<button class="btn btn-small" id="cs-global-library">Global Library</button>' +
              '<button class="btn btn-small" id="cs-use-template">Use Template</button>' +
              '<button class="btn btn-small" id="cs-generate-all">Generate All</button>' +
            '</div>' +
          '</div>' +
          '<div class="cs-filter-tabs" id="cs-filter-tabs">' +
            '<button data-cs-filter="story">This Story</button>' +
            '<button data-cs-filter="global">Global Library</button>' +
            '<button data-cs-filter="templates">Templates</button>' +
            '<button data-cs-filter="all">All</button>' +
          '</div>' +
          '<div id="cs-character-list" class="cs-character-list"></div>' +
        '</aside>' +
        '<main class="cs-main">' +
          '<div id="cs-empty" class="cs-empty"><h2>No characters yet</h2><p>Create a character from scratch, import a reusable character, or add # CHARACTER: tags to scenes.</p></div>' +
          '<div id="cs-detail" class="cs-detail" hidden>' +
            '<div class="cs-hero">' +
              '<div><p class="cs-kicker">Living Worksheet</p><h1 id="cs-title"></h1><p id="cs-subtitle"></p><div id="cs-badges" class="cs-badges"></div></div>' +
              '<div class="cs-hero-actions">' +
                '<button class="btn btn-small" id="cs-refresh">Refresh From Story</button>' +
                '<button class="btn btn-small btn-primary" id="cs-prompts">Generate Prompts</button>' +
                '<button class="btn btn-small" id="cs-ai-profile">AI Worksheet</button>' +
                '<span class="cs-ai-status" id="cs-ai-status" hidden></span>' +
                '<button class="btn btn-small" id="cs-copy-global">Copy To Global</button>' +
                '<button class="btn btn-small" id="cs-import-story">Import To Story</button>' +
                '<button class="btn btn-small" id="cs-variant">Duplicate Variant</button>' +
                '<button class="btn btn-small btn-danger" id="cs-remove-story">Remove Character</button>' +
                '<button class="btn btn-small btn-danger" id="cs-delete-global">Delete Global</button>' +
              '</div>' +
            '</div>' +
            '<div id="cs-tabs" class="cs-tabs">' +
              '<button data-cs-tab="profile">Profile</button>' +
              '<button data-cs-tab="voice">Voice</button>' +
              '<button data-cs-tab="visual">Visual</button>' +
              '<button data-cs-tab="images">Images</button>' +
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
      '</section>' +
      '<div id="cs-wizard" class="cs-wizard" hidden>' +
        '<div class="cs-wizard-panel" role="dialog" aria-modal="true" aria-labelledby="cs-wizard-title">' +
          '<div class="cs-wizard-head"><div><p class="cs-kicker">Create Character</p><h2 id="cs-wizard-title">New living worksheet</h2></div><button type="button" class="cs-wizard-close" id="cs-wizard-close" aria-label="Close">x</button></div>' +
          '<div class="cs-wizard-grid">' +
            '<label><span>Scope</span><select class="form-input" id="cs-wiz-scope"><option value="story">Story Character</option><option value="global">Global Character</option><option value="template">Template</option></select></label>' +
            '<label><span>Name</span><input class="form-input" id="cs-wiz-name" placeholder="Mara Vale"></label>' +
            '<label><span>Purpose</span><select class="form-input" id="cs-wiz-purpose"><option value="protagonist">Protagonist</option><option value="antagonist">Antagonist</option><option value="love interest">Love Interest</option><option value="mentor">Mentor</option><option value="rival">Rival</option><option value="supporting ally">Supporting Ally</option><option value="mystery figure">Mystery Figure</option></select></label>' +
            '<label><span>Depth</span><select class="form-input" id="cs-wiz-depth"><option value="full">Full</option><option value="quick">Quick</option><option value="visual-first">Visual First</option><option value="voice-first">Voice First</option><option value="gameplay-first">Gameplay First</option></select></label>' +
            '<label><span>Genre</span><input class="form-input" id="cs-wiz-genre" placeholder="cozy mystery, dark fantasy, sci-fi romance"></label>' +
            '<label><span>Series</span><input class="form-input" id="cs-wiz-series" placeholder="Optional reusable world or series"></label>' +
            '<label class="cs-wizard-wide"><span>Core Spark</span><textarea class="form-input" rows="4" id="cs-wiz-spark" placeholder="The one thing that makes this character interesting on the page."></textarea></label>' +
            '<label class="cs-wizard-wide"><span>Visual Direction</span><textarea class="form-input" rows="3" id="cs-wiz-visual" placeholder="Silhouette, wardrobe, face, palette, props, image model constraints."></textarea></label>' +
            '<label><span>Must Include</span><input class="form-input" id="cs-wiz-must" placeholder="scar, brass keyring, green coat"></label>' +
            '<label><span>Never Include</span><input class="form-input" id="cs-wiz-never" placeholder="modern techwear, glowing eyes"></label>' +
            '<label class="cs-wizard-wide"><span>Reuse Notes</span><textarea class="form-input" rows="3" id="cs-wiz-reuse" placeholder="How this character can be reused, remixed, or adapted later."></textarea></label>' +
          '</div>' +
          '<div class="cs-wizard-review" id="cs-wizard-review"></div>' +
          '<div class="cs-wizard-actions">' +
            '<button class="btn btn-small" id="cs-wizard-ai">AI Brief</button>' +
            '<button class="btn btn-small" id="cs-wizard-cancel">Cancel</button>' +
            '<button class="btn btn-small btn-primary" id="cs-wizard-save">Save Character</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    dom.list = document.getElementById('cs-character-list');
    dom.empty = document.getElementById('cs-empty');
    dom.detail = document.getElementById('cs-detail');
    dom.title = document.getElementById('cs-title');
    dom.subtitle = document.getElementById('cs-subtitle');
    dom.badges = document.getElementById('cs-badges');
    dom.tabs = document.getElementById('cs-tabs');
    dom.body = document.getElementById('cs-tab-body');
    dom.score = document.getElementById('cs-score');
    dom.scoreCopy = document.getElementById('cs-score-copy');
    dom.assets = document.getElementById('cs-asset-checklist');
    dom.aiStatus = document.getElementById('cs-ai-status');
    dom.filters = document.getElementById('cs-filter-tabs');
    dom.wizard = document.getElementById('cs-wizard');
  }

  function bindEvents() {
    dom.root.addEventListener('click', function (e) {
      var target = e.target;
      var charBtn = target.closest && target.closest('[data-cs-character]');
      if (charBtn) {
        activeRef = charBtn.getAttribute('data-cs-character');
        render();
        return;
      }
      var filterBtn = target.closest && target.closest('[data-cs-filter]');
      if (filterBtn) {
        activeFilter = filterBtn.getAttribute('data-cs-filter');
        activeRef = null;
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
      var imageAction = target.closest && target.closest('[data-cs-image-action]');
      if (imageAction) {
        handleImageAction(imageAction);
        return;
      }
    });

    dom.root.addEventListener('input', function (e) {
      var target = e.target;
      if (!target || !target.getAttribute) return;
      if (target.getAttribute('data-cs-image-field')) {
        saveImageField(target);
        return;
      }
      if (!target.getAttribute('data-cs-field')) return;
      saveField(target.getAttribute('data-cs-field'), target.value, target.getAttribute('data-cs-list') === '1');
    });

    document.getElementById('cs-generate-all').addEventListener('click', generateAll);
    document.getElementById('cs-new-character').addEventListener('click', function () { openWizard('story'); });
    document.getElementById('cs-global-library').addEventListener('click', function () {
      activeFilter = 'global';
      activeRef = null;
      render();
    });
    document.getElementById('cs-use-template').addEventListener('click', function () {
      activeFilter = 'templates';
      activeRef = null;
      render();
      var hasTemplates = getCharactersWithWorksheets().some(function (row) { return row.scope === 'template'; });
      if (!hasTemplates) openWizard('template');
    });
    document.getElementById('cs-refresh').addEventListener('click', refreshActiveFromStory);
    document.getElementById('cs-prompts').addEventListener('click', generateActivePrompts);
    document.getElementById('cs-ai-profile').addEventListener('click', enrichActiveWorksheet);
    document.getElementById('cs-ai-voice').addEventListener('click', function () { triggerAi('character_voice'); });
    document.getElementById('cs-ai-visual').addEventListener('click', function () { triggerAi('character_visual_prompt'); });
    document.getElementById('cs-ai-consistency').addEventListener('click', function () { triggerAi('character_consistency'); });
    document.getElementById('cs-copy-global').addEventListener('click', function () { copyActiveToGlobal(false); });
    document.getElementById('cs-import-story').addEventListener('click', importActiveToStory);
    document.getElementById('cs-variant').addEventListener('click', duplicateActiveVariant);
    document.getElementById('cs-remove-story').addEventListener('click', removeActiveStoryCharacter);
    document.getElementById('cs-delete-global').addEventListener('click', deleteActiveGlobal);

    document.getElementById('cs-wizard-close').addEventListener('click', closeWizard);
    document.getElementById('cs-wizard-cancel').addEventListener('click', closeWizard);
    document.getElementById('cs-wizard-save').addEventListener('click', saveWizard);
    document.getElementById('cs-wizard-ai').addEventListener('click', function () { triggerAi('character_wizard_brief'); });
    dom.wizard.addEventListener('input', renderWizardPreview);
    dom.wizard.addEventListener('change', renderWizardPreview);
  }

  function refresh() {
    if (!dom.root || !data) return;
    render();
  }

  function getCharactersWithWorksheets() {
    var discovered = data.discoverCharacters();
    var worksheets = data.getWorksheets();
    var globalRaw = data.getGlobalCharacters ? data.getGlobalCharacters() : [];
    var globalChars = Array.isArray(globalRaw) ? globalRaw : Object.keys(globalRaw).map(function (id) { return globalRaw[id]; });
    var map = {};
    discovered.forEach(function (ch) {
      map[ch.id] = {
        ref: makeRef('story', ch.id),
        id: ch.id,
        scope: 'story',
        displayName: ch.displayName,
        taggedKnots: ch.taggedKnots,
        mentionedKnots: ch.mentionedKnots,
        knots: ch.knots,
        sceneCount: ch.sceneCount || 0,
        worksheet: worksheets[ch.id] || null
      };
    });
    Object.keys(worksheets).forEach(function (id) {
      if (!map[id]) {
        map[id] = {
          ref: makeRef('story', id),
          id: id,
          scope: 'story',
          displayName: worksheets[id].displayName || id,
          taggedKnots: [],
          mentionedKnots: [],
          knots: [],
          sceneCount: 0,
          worksheet: worksheets[id]
        };
      }
    });
    var storyRows = Object.keys(map).map(function (id) { return map[id]; });
    var globalRows = globalChars.map(function (ws) {
      return {
        ref: makeRef('global', ws.id),
        id: ws.id,
        scope: ws.template || ws.scope === 'template' ? 'template' : 'global',
        displayName: ws.displayName || ws.id,
        sceneCount: 0,
        worksheet: ws
      };
    });
    return storyRows.concat(globalRows).filter(function (row) {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'story') return row.scope === 'story';
      if (activeFilter === 'global') return row.scope === 'global';
      if (activeFilter === 'templates') return row.scope === 'template';
      return true;
    }).sort(function (a, b) {
      return a.displayName.localeCompare(b.displayName);
    });
  }

  function getActiveWorksheet() {
    if (!activeRef) return null;
    var ref = parseRef(activeRef);
    if (ref.scope === 'global') return data.getGlobalCharacter ? data.getGlobalCharacter(ref.id) : null;
    return data.getWorksheet(ref.id);
  }

  function saveActiveWorksheet(ws) {
    if (!ws || !activeRef) return null;
    var ref = parseRef(activeRef);
    if (ref.scope === 'global' && data.putGlobalCharacter) return data.putGlobalCharacter(ws);
    return data.putWorksheet(ws);
  }

  function render() {
    var chars = getCharactersWithWorksheets();
    if (!activeRef && chars.length) activeRef = chars[0].ref;
    if (activeRef && !chars.some(function (ch) { return ch.ref === activeRef; })) activeRef = chars[0] ? chars[0].ref : null;
    renderFilters();
    renderList(chars);
    renderDetail();
  }

  function renderFilters() {
    var buttons = dom.filters.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].getAttribute('data-cs-filter') === activeFilter);
    }
  }

  function badge(label, tone) {
    return '<span class="cs-badge ' + esc(tone || '') + '">' + esc(label) + '</span>';
  }

  function renderList(chars) {
    if (!chars.length) {
      dom.list.innerHTML = '<div class="cs-list-empty">No characters in this view.</div>';
      dom.empty.hidden = false;
      dom.detail.hidden = true;
      renderSideEmpty();
      return;
    }
    dom.list.innerHTML = chars.map(function (ch) {
      var ws = ch.worksheet;
      var score = ws ? data.readinessScore(ws) : 0;
      var status = ws ? score + '% ready' : 'No worksheet';
      var badges = badge(ch.scope === 'template' ? 'Template' : ch.scope === 'global' ? 'Global' : 'Story', ch.scope);
      if (ws && ws.copiedFromGlobalId) badges += badge('Copied', 'copied');
      return '<button class="cs-character-row' + (ch.ref === activeRef ? ' active' : '') + '" data-cs-character="' + esc(ch.ref) + '">' +
        '<span class="cs-avatar">' + esc((ch.displayName || '?').charAt(0).toUpperCase()) + '</span>' +
        '<span><strong>' + esc(ch.displayName) + '</strong><em>' + esc(status) + ' / ' + (ch.sceneCount || 0) + ' scenes</em><span class="cs-row-badges">' + badges + '</span></span>' +
      '</button>';
    }).join('');
  }

  function renderDetail() {
    var ref = parseRef(activeRef);
    var ws = getActiveWorksheet();
    var discovered = data.discoverCharacters().filter(function (c) { return c.id === ref.id; })[0];
    if (!activeRef) {
      dom.empty.hidden = false;
      dom.detail.hidden = true;
      renderSideEmpty();
      return;
    }
    if (!ws && ref.scope === 'story' && discovered && data.createWorksheet && data.putWorksheet) {
      ws = data.putWorksheet(data.createWorksheet(discovered.displayName || ref.id));
    }
    if (!ws) {
      dom.empty.hidden = false;
      dom.detail.hidden = true;
      renderSideEmpty();
      return;
    }

    dom.empty.hidden = true;
    dom.detail.hidden = false;
    dom.title.textContent = ws.displayName;
    dom.subtitle.textContent = subtitleFor(ws, ref);
    dom.badges.innerHTML = renderBadges(ws, ref);
    updateActionVisibility(ref, ws);
    updateAiStatusPill(ref);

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
    if (activeTab === 'images') { dom.body.innerHTML = renderImages(ws); resolveImageThumbs(); }
    if (activeTab === 'prompts') dom.body.innerHTML = renderPrompts(ws);
    if (activeTab === 'evidence') dom.body.innerHTML = renderEvidence(ws);
  }

  function subtitleFor(ws, ref) {
    if (ref.scope === 'global') {
      if (ws.template || ws.scope === 'template') return 'Reusable archetype for starting new cast members and variants.';
      return 'Reusable library character. Importing creates an independent story copy.';
    }
    if (ws.copiedFromName) return 'Story copy imported from ' + ws.copiedFromName + '. Edits here do not change the original.';
    return 'Canon, voice, visuals, secrets, prompts, and evidence in one editable worksheet.';
  }

  function renderBadges(ws, ref) {
    var out = '';
    if (ref.scope === 'story') out += badge('Story', 'story');
    else out += badge(ws.template || ws.scope === 'template' ? 'Template' : 'Global', ws.template || ws.scope === 'template' ? 'template' : 'global');
    if (ws.source) out += badge(ws.source.replace(/_/g, ' '), 'source');
    if (ws.copiedFromGlobalId) out += badge('Copied', 'copied');
    return out;
  }

  function updateActionVisibility(ref, ws) {
    document.getElementById('cs-refresh').hidden = ref.scope !== 'story';
    document.getElementById('cs-remove-story').hidden = ref.scope !== 'story';
    document.getElementById('cs-copy-global').hidden = ref.scope !== 'story';
    document.getElementById('cs-import-story').hidden = ref.scope !== 'global';
    document.getElementById('cs-delete-global').hidden = ref.scope !== 'global';
    document.getElementById('cs-ai-profile').textContent = ref.scope === 'global' && (ws.template || ws.scope === 'template') ? 'AI Template' : 'AI Worksheet';
  }

  function renderSideEmpty() {
    dom.score.textContent = '0%';
    dom.scoreCopy.textContent = 'Create or select a character to start.';
    dom.assets.innerHTML = '<p class="cs-muted">No asset needs listed.</p>';
    if (dom.aiStatus) dom.aiStatus.hidden = true;
  }

  function ensureCharacterPipeline() {
    if (characterPipeline || !window.aiPipeline || !window.aiPipeline.create) return characterPipeline;
    var host = document.getElementById('ai-pipeline-overlay-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ai-pipeline-overlay-host';
      host.className = 'ai-pipeline-host';
      host.hidden = true;
      document.body.appendChild(host);
    }
    characterPipeline = window.aiPipeline.create(host, { placement: 'overlay', autoDismissMs: 4500 });
    return characterPipeline;
  }

  function jobKeyForRef(ref) {
    return ref && ref.scope === 'story' && ref.id ? ref.id : '__all__';
  }

  function jobForRef(ref) {
    if (!ref || ref.scope !== 'story') return null;
    return enrichmentJobs[ref.id] || enrichmentJobs.__all__ || null;
  }

  function elapsedText(job) {
    if (!job || !job.startedAt) return '';
    var end = job.finishedAt || Date.now();
    var sec = Math.max(0, Math.floor((end - job.startedAt) / 1000));
    return Math.floor(sec / 60) + ':' + String(sec % 60).replace(/^(\d)$/, '0$1');
  }

  function refreshStatusTimer() {
    var running = Object.keys(enrichmentJobs).some(function (key) { return enrichmentJobs[key].state === 'running'; });
    if (running && !statusTimer) {
      statusTimer = setInterval(function () { updateAiStatusPill(parseRef(activeRef)); }, 1000);
    } else if (!running && statusTimer) {
      clearInterval(statusTimer);
      statusTimer = null;
    }
  }

  function updateAiStatusPill(ref) {
    if (!dom.aiStatus) return;
    var job = jobForRef(ref);
    if (!job) { dom.aiStatus.hidden = true; return; }
    dom.aiStatus.hidden = false;
    dom.aiStatus.className = 'cs-ai-status ' + esc(job.state || 'running');
    var label = job.state === 'done' ? 'Worksheet enriched' : job.state === 'failed' ? 'Worksheet needs review' : 'AI Worksheet running...';
    dom.aiStatus.textContent = label + (job.state === 'running' ? ' ' + elapsedText(job) : '');
    dom.aiStatus.title = (job.characterName || 'Character') + ': ' + (job.detail || label);
  }

  function beginEnrichmentJob(ref, count) {
    var key = jobKeyForRef(ref);
    var displayName = ref && ref.id && data.getWorksheet ? (data.getWorksheet(ref.id) || {}).displayName : '';
    var job = {
      key: key,
      characterName: displayName || (key === '__all__' ? 'All characters' : key),
      state: 'running',
      detail: 'Gathering story evidence and worksheet context.',
      startedAt: Date.now(),
      finishedAt: 0,
      count: count || 0
    };
    enrichmentJobs[key] = job;
    var pipeline = ensureCharacterPipeline();
    if (pipeline) {
      pipeline.begin('character', {
        title: key === '__all__' ? 'Enriching character worksheets' : 'Enriching ' + job.characterName,
        detail: job.detail
      });
      pipeline.setStep('context', 'running', job.detail);
    }
    refreshStatusTimer();
    updateAiStatusPill(parseRef(activeRef));
    return job;
  }

  function updateEnrichmentJob(ref, state, detail, summary) {
    var key = jobKeyForRef(ref);
    var job = enrichmentJobs[key] || beginEnrichmentJob(ref);
    job.state = state || job.state;
    if (detail) job.detail = detail;
    if (state === 'done' || state === 'failed') job.finishedAt = Date.now();
    var pipeline = ensureCharacterPipeline();
    if (pipeline && summary && summary.step) pipeline.setStep(summary.step, summary.status || 'running', detail, summary.summary);
    updateAiStatusPill(parseRef(activeRef));
    refreshStatusTimer();
    return job;
  }

  function renderAssetChecklist(ws) {
    var items = (ws.assets && ws.assets.neededAssets) || [];
    var images = data.allImageEntries ? data.allImageEntries(ws) : [];
    var moodCount = data.getCharacterImageMoods ? data.getCharacterImageMoods(ws.id).length : 0;
    var checks = [
      { label: 'Default/profile image', done: !!(data.resolveCharacterImage && data.resolveCharacterImage(ws.id, 'default')) },
      { label: 'Emotion variants', done: moodCount >= 2 },
      { label: 'Action or reference image', done: images.some(function (img) { return img.group === 'action' || img.group === 'reference'; }) }
    ];
    items.forEach(function (item) { checks.push({ label: item, done: false }); });
    if (!checks.length) return '<p class="cs-muted">No asset needs listed.</p>';
    return checks.map(function (item) { return '<label><input type="checkbox" disabled' + (item.done ? ' checked' : '') + '> ' + esc(item.label) + '</label>'; }).join('');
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
      textInput('Series Name', 'seriesName', { value: ws.seriesName || '', source: 'manual', confidence: 'medium', status: 'draft' }, 'Optional reusable world or series') +
      textArea('Reuse Notes', 'reuseNotes', { value: ws.reuseNotes || '', source: 'manual', confidence: 'medium', status: 'draft' }, 'How to reuse or adapt this character later.') +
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

  function renderImages(ws) {
    var groups = (data.IMAGE_GROUPS || ['profile', 'emotion', 'action', 'outfit', 'reference']).slice();
    var imageGroups = (data.migrateWorksheet ? data.migrateWorksheet(ws) : ws).assets.imageGroups || {};
    Object.keys(imageGroups).forEach(function (group) { if (groups.indexOf(group) === -1) groups.push(group); });
    var libHtml = assetLibraryResults.length ? '<div class="cs-image-library-results">' + assetLibraryResults.map(renderLibraryAsset).join('') + '</div>' : '';
    return '<div class="cs-images-panel">' +
      '<div class="cs-images-toolbar">' +
        '<button class="btn btn-small btn-primary" data-cs-image-action="upload">Upload Images</button>' +
        '<button class="btn btn-small" data-cs-image-action="assetlibrary">Choose from AssetLibrary</button>' +
        '<select class="form-input cs-image-upload-group" id="cs-image-upload-group">' + groups.map(function (g) { return '<option value="' + esc(g) + '">' + esc(groupLabel(g)) + '</option>'; }).join('') + '</select>' +
      '</div>' + libHtml +
      groups.map(function (group) { return renderImageGroup(ws, group, imageGroups[group] || []); }).join('') +
    '</div>';
  }

  function groupLabel(group) {
    return String(group || '').replace(/_/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase(); });
  }

  function renderImageGroup(ws, group, entries) {
    return '<section class="cs-image-group"><div class="cs-image-group-head"><h3>' + esc(groupLabel(group)) + '</h3><span>' + entries.length + ' image' + (entries.length === 1 ? '' : 's') + '</span></div>' +
      (entries.length ? '<div class="cs-image-grid">' + entries.map(function (entry) { return renderImageCard(ws, entry); }).join('') + '</div>' : '<p class="cs-muted">No ' + esc(groupLabel(group).toLowerCase()) + ' images yet.</p>') +
    '</section>';
  }

  function renderImageCard(ws, entry) {
    var groups = data.IMAGE_GROUPS || ['profile', 'emotion', 'action', 'outfit', 'reference'];
    return '<article class="cs-image-card" data-cs-image-id="' + esc(entry.id) + '">' +
      '<div class="cs-image-thumb"><img data-cs-image-thumb="' + esc(entry.assetRef) + '" alt=""></div>' +
      '<div class="cs-image-card-body">' +
        '<input class="form-input" data-cs-image-field="label" data-cs-image-id="' + esc(entry.id) + '" value="' + esc(entry.label || '') + '" placeholder="Label">' +
        '<div class="cs-image-row"><select class="form-input" data-cs-image-field="group" data-cs-image-id="' + esc(entry.id) + '">' + groups.map(function (g) { return '<option value="' + esc(g) + '"' + (entry.group === g ? ' selected' : '') + '>' + esc(groupLabel(g)) + '</option>'; }).join('') + '</select>' +
        '<input class="form-input" data-cs-image-field="mood" data-cs-image-id="' + esc(entry.id) + '" value="' + esc(entry.mood || '') + '" placeholder="mood"></div>' +
        '<input class="form-input" data-cs-image-field="tags" data-cs-image-id="' + esc(entry.id) + '" value="' + esc((entry.tags || []).join(', ')) + '" placeholder="tags">' +
        '<textarea class="form-input" rows="2" data-cs-image-field="prompt" data-cs-image-id="' + esc(entry.id) + '" placeholder="Prompt lineage">' + esc(entry.prompt || '') + '</textarea>' +
        '<div class="cs-image-actions"><button class="btn btn-small" data-cs-image-action="default" data-cs-image-id="' + esc(entry.id) + '">' + (entry.isDefault ? 'Default' : 'Set Default') + '</button>' +
        '<button class="btn btn-small btn-danger" data-cs-image-action="unlink" data-cs-image-id="' + esc(entry.id) + '">Unlink</button></div>' +
      '</div></article>';
  }

  function renderLibraryAsset(asset, idx) {
    return '<button type="button" class="cs-library-result" data-cs-image-action="import-library" data-cs-lib-index="' + idx + '">' +
      '<span class="cs-library-thumb">' + (asset.thumbnail_url || asset.file_url ? '<img src="' + esc(asset.thumbnail_url || asset.file_url) + '" alt="">' : '') + '</span>' +
      '<span>' + esc(asset.name || asset.display_name || 'AssetLibrary image') + '</span></button>';
  }

  function resolveImageThumbs() {
    if (!window.assetStore || !dom.body) return;
    var imgs = dom.body.querySelectorAll('[data-cs-image-thumb]');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        var ref = img.getAttribute('data-cs-image-thumb');
        window.assetStore.resolve(ref, function (err, src) { if (src) img.src = src; });
      })(imgs[i]);
    }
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
    var provenance = ws.copiedFromName ? '<div class="cs-evidence-card"><h3>Provenance</h3><p>Copied from ' + esc(ws.copiedFromName) + (ws.copiedAt ? ' on ' + esc(ws.copiedAt) : '') + '.</p></div>' : '';
    return '<div class="cs-evidence">' +
      provenance +
      '<div class="cs-evidence-card"><h3>Appearances</h3><p>Tagged scenes: ' + esc((ev.taggedKnots || []).join(', ') || 'none') + '</p><p>Mentions: ' + esc((ev.mentionedKnots || []).join(', ') || 'none') + '</p></div>' +
      '<div class="cs-evidence-card"><h3>Dialogue Samples</h3>' + (samples.length ? samples.map(function (s) { return '<blockquote>' + esc(s) + '</blockquote>'; }).join('') : '<p class="cs-muted">No dialogue samples found yet.</p>') + '</div>' +
      '<div class="cs-evidence-card"><h3>Source Notes</h3>' + ((ev.sourceLines || []).length ? '<pre>' + esc((ev.sourceLines || []).join('\n')) + '</pre>' : '<p class="cs-muted">No source notes yet.</p>') + '</div>' +
    '</div>';
  }

  function activeUploadGroup() {
    var el = document.getElementById('cs-image-upload-group');
    return el ? el.value : 'profile';
  }

  function handleImageAction(btn) {
    var action = btn.getAttribute('data-cs-image-action');
    if (action === 'upload') { uploadCharacterImages(); return; }
    if (action === 'assetlibrary') { loadAssetLibraryImages(); return; }
    if (action === 'import-library') { importLibraryImage(parseInt(btn.getAttribute('data-cs-lib-index'), 10)); return; }
    var imageId = btn.getAttribute('data-cs-image-id');
    var ref = parseRef(activeRef);
    if (!imageId || ref.scope !== 'story') return;
    if (action === 'default') data.updateCharacterImage(ref.id, imageId, { isDefault: true });
    if (action === 'unlink' && window.confirm('Unlink this image from the character? The asset itself will remain in the Asset Manager.')) data.unlinkCharacterImage(ref.id, imageId);
    render();
  }

  function saveImageField(input) {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story') return;
    var field = input.getAttribute('data-cs-image-field');
    var imageId = input.getAttribute('data-cs-image-id');
    var patch = {};
    patch[field] = input.value;
    data.updateCharacterImage(ref.id, imageId, patch);
    if (field === 'group') render();
  }

  function uploadCharacterImages() {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story' || !window.designerAssets || !window.designerAssets.openFilePicker) return;
    window.designerAssets.openFilePicker('image/*', function (err, entries) {
      if (err) { toast(err.message); return; }
      (entries || []).forEach(function (entry) {
        data.addCharacterImage(ref.id, { id: entry.id, assetRef: '#asset:' + entry.id, name: entry.name }, { group: activeUploadGroup(), isDefault: !(data.resolveCharacterImage && data.resolveCharacterImage(ref.id, 'default')) });
      });
      activeTab = 'images';
      render();
      toast((entries || []).length + ' image' + ((entries || []).length === 1 ? '' : 's') + ' added to character.');
    });
  }

  function loadAssetLibraryImages() {
    if (!window.assetLibraryClient || !window.assetLibraryClient.isEnabled || !window.assetLibraryClient.isEnabled()) {
      toast('Enable AssetLibrary in Settings to choose shared images.');
      return;
    }
    window.assetLibraryClient.listAssets({ kind: 'image' }).then(function (assets) {
      assetLibraryResults = (assets || []).slice(0, 24);
      renderDetail();
      toast(assetLibraryResults.length ? 'Choose an AssetLibrary image to attach.' : 'No AssetLibrary images found.');
    });
  }

  function importLibraryImage(index) {
    var ref = parseRef(activeRef);
    var asset = assetLibraryResults[index];
    if (ref.scope !== 'story' || !asset || !window.designerAssets || !window.designerAssets.importFromAssetLibrary) return;
    window.designerAssets.importFromAssetLibrary(asset, function (err, entry) {
      if (err) { toast(err.message); return; }
      data.addCharacterImage(ref.id, { id: entry.id, assetRef: '#asset:' + entry.id, name: entry.name }, { group: activeUploadGroup(), isDefault: !(data.resolveCharacterImage && data.resolveCharacterImage(ref.id, 'default')) });
      assetLibraryResults = [];
      activeTab = 'images';
      render();
      toast('AssetLibrary image linked to character.');
    });
  }

  function saveField(path, rawValue, isList) {
    var ws = getActiveWorksheet();
    if (!ws) return;
    var value = isList ? rawValue.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : rawValue;
    if (path === 'seriesName' || path === 'reuseNotes') {
      ws[path] = rawValue;
      saveActiveWorksheet(ws);
      return;
    }
    if (data.setField(ws, path, value, 'manual')) saveActiveWorksheet(ws);
  }

  function toggleLock(path) {
    var ws = getActiveWorksheet();
    if (!ws) return;
    var target = path.split('.').reduce(function (cur, key) { return cur && cur[key]; }, ws);
    data.lockField(ws, path, !(target && target.locked));
    saveActiveWorksheet(ws);
    renderDetail();
  }

  function copyPrompt(path, btn) {
    var ws = getActiveWorksheet();
    var target = path.split('.').reduce(function (cur, key) { return cur && cur[key]; }, ws);
    var text = data.textValue(target);
    if (!text) return;
    navigator.clipboard.writeText(text).then(function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1200);
    });
  }

  function generateAll() {
    var worksheets = data.ensureStoryWorksheets ? data.ensureStoryWorksheets({ refresh: true }) : [];
    if (!activeRef && worksheets[0]) activeRef = makeRef('story', worksheets[0].id);
    activeFilter = 'story';
    render();
    enrichStoryCharacters('Generated basic worksheets for discovered characters.', { ref: parseRef(activeRef) });
  }

  function getAISettings(callback) {
    if (window.aiStore && window.aiStore.getSettings) {
      window.aiStore.getSettings().then(function (settings) { callback(settings || {}); }).catch(function () { callback({}); });
    } else {
      callback({});
    }
  }

  function enrichStoryCharacters(startMessage, opts) {
    opts = opts || {};
    var jobRef = opts.ref || parseRef(activeRef);
    if (!window.aiCharacterEnricher || !window.aiCharacterEnricher.enrichCharacters) {
      beginEnrichmentJob(jobRef, 0);
      updateEnrichmentJob(jobRef, 'failed', 'Character enrichment is not available.', { step: 'context', status: 'fail' });
      var missingPipeline = ensureCharacterPipeline();
      if (missingPipeline) missingPipeline.fail('Character enrichment is not available.');
      toast(startMessage || 'Generated basic character worksheets.');
      return;
    }
    beginEnrichmentJob(jobRef, 0);
    getAISettings(function (settings) {
      window.aiCharacterEnricher.enrichCharacters({ settings: settings }, {
        onStart: function (info) {
          var count = info && info.count || 0;
          updateEnrichmentJob(jobRef, 'running', count ? 'Gathered evidence for ' + count + ' character worksheet' + (count === 1 ? '' : 's') + '.' : 'No discovered characters found yet.', { step: 'context', status: count ? 'complete' : 'warn' });
          toast(count ? 'Enriching ' + count + ' character worksheet' + (count === 1 ? '' : 's') + '...' : (startMessage || 'Generated basic character worksheets.'));
        },
        onDraftStart: function () {
          updateEnrichmentJob(jobRef, 'running', 'Drafting structured worksheet suggestions.', { step: 'draft', status: 'running' });
        },
        onRepairStart: function () {
          updateEnrichmentJob(jobRef, 'running', 'Repairing worksheet JSON before applying it.', { step: 'repair', status: 'running' });
        },
        onRepairDone: function () {
          updateEnrichmentJob(jobRef, 'running', 'Worksheet JSON repaired.', { step: 'repair', status: 'complete' });
        },
        onMergeStart: function (info) {
          updateEnrichmentJob(jobRef, 'running', 'Applying ' + ((info && info.count) || 0) + ' worksheet suggestion' + ((info && info.count) === 1 ? '' : 's') + '.', { step: 'merge', status: 'running' });
        },
        onDone: function (result) {
          var pipeline = ensureCharacterPipeline();
          render();
          if (result && result.skipped) {
            updateEnrichmentJob(jobRef, 'done', 'No discovered characters to enrich.', { step: 'result', status: 'warn' });
            if (pipeline) pipeline.complete('No discovered characters to enrich.', { Characters: '0' });
            toast('No discovered characters to enrich.');
          } else {
            updateEnrichmentJob(jobRef, 'done', 'Character worksheets enriched.', { step: 'result', status: 'complete' });
            if (pipeline) pipeline.complete('Character worksheets enriched.', { Characters: String(result && result.enriched || 0) });
            toast('Character worksheets enriched.');
          }
        },
        onFail: function (result) {
          var pipeline = ensureCharacterPipeline();
          render();
          updateEnrichmentJob(jobRef, 'failed', result && result.error || 'AI enrichment needs review.', { step: 'result', status: 'fail' });
          if (pipeline) pipeline.fail('Basic character worksheets created; AI enrichment needs review.');
          toast('Basic character worksheets created; AI enrichment needs review.');
        }
      });
    });
  }

  function enrichActiveWorksheet() {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story') { triggerAi('character_generate_worksheet'); return; }
    if (!data.getWorksheet(ref.id) && data.createWorksheet) data.putWorksheet(data.createWorksheet(ref.id));
    enrichStoryCharacters('Enriching character worksheet...', { ref: ref });
  }

  function refreshActiveFromStory() {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story' || !ref.id) return;
    data.refreshWorksheet(ref.id);
    render();
    toast('Worksheet refreshed from story evidence.');
  }

  function generateActivePrompts() {
    var ref = parseRef(activeRef);
    var ws = getActiveWorksheet();
    if (!ws) return;
    if (ref.scope === 'story') ws = data.updateGeneratedPrompts(ref.id);
    else {
      data.updatePromptFields(ws);
      ws = data.putGlobalCharacter(ws);
    }
    activeTab = 'prompts';
    render();
    toast('Image prompts generated.');
  }

  function openWizard(scope) {
    dom.wizard.hidden = false;
    document.getElementById('cs-wiz-scope').value = scope || 'story';
    document.getElementById('cs-wiz-name').value = '';
    document.getElementById('cs-wiz-purpose').value = 'protagonist';
    document.getElementById('cs-wiz-depth').value = 'full';
    document.getElementById('cs-wiz-genre').value = '';
    document.getElementById('cs-wiz-series').value = '';
    document.getElementById('cs-wiz-spark').value = '';
    document.getElementById('cs-wiz-visual').value = '';
    document.getElementById('cs-wiz-must').value = '';
    document.getElementById('cs-wiz-never').value = '';
    document.getElementById('cs-wiz-reuse').value = '';
    renderWizardPreview();
    document.getElementById('cs-wiz-name').focus();
  }

  function closeWizard() {
    dom.wizard.hidden = true;
  }

  function wizardInput() {
    return {
      scope: document.getElementById('cs-wiz-scope').value,
      displayName: document.getElementById('cs-wiz-name').value,
      purpose: document.getElementById('cs-wiz-purpose').value,
      depth: document.getElementById('cs-wiz-depth').value,
      genre: document.getElementById('cs-wiz-genre').value,
      seriesName: document.getElementById('cs-wiz-series').value,
      spark: document.getElementById('cs-wiz-spark').value,
      visual: document.getElementById('cs-wiz-visual').value,
      mustInclude: document.getElementById('cs-wiz-must').value,
      neverInclude: document.getElementById('cs-wiz-never').value,
      reuseNotes: document.getElementById('cs-wiz-reuse').value,
      template: document.getElementById('cs-wiz-scope').value === 'template'
    };
  }

  function renderWizardPreview() {
    var input = wizardInput();
    var scopeLabel = input.scope === 'template' ? 'Template' : input.scope === 'global' ? 'Global Library' : 'This Story';
    document.getElementById('cs-wizard-review').innerHTML =
      '<strong>' + esc(input.displayName || 'Unnamed character') + '</strong>' +
      '<p>' + esc(scopeLabel) + ' / ' + esc(input.purpose || 'role') + ' / ' + esc(input.depth || 'full') + '</p>' +
      '<p>' + esc(input.spark || 'Add a spark to shape the worksheet draft.') + '</p>';
  }

  function saveWizard() {
    var input = wizardInput();
    if (!input.displayName.trim()) {
      toast('Give the character a name first.');
      return;
    }
    var ws = data.createWizardWorksheet(input);
    if (input.scope === 'story') {
      ws = data.putWorksheet(ws);
      activeFilter = 'story';
      activeRef = makeRef('story', ws.id);
    } else {
      ws = data.putGlobalCharacter(ws);
      activeFilter = input.scope === 'template' ? 'templates' : 'global';
      activeRef = makeRef('global', ws.id);
    }
    closeWizard();
    activeTab = 'profile';
    render();
    toast('Character worksheet created.');
  }

  function copyActiveToGlobal(asTemplate) {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story') return;
    var ws = data.copyStoryToGlobal(ref.id, { template: !!asTemplate });
    if (!ws) return;
    activeFilter = ws.template ? 'templates' : 'global';
    activeRef = makeRef('global', ws.id);
    render();
    toast('Copied to the global character library.');
  }

  function importActiveToStory() {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'global') return;
    var ws = data.copyToStory(ref.id, {});
    if (!ws) return;
    activeFilter = 'story';
    activeRef = makeRef('story', ws.id);
    activeTab = 'profile';
    render();
    toast('Imported as an independent story copy.');
  }

  function duplicateActiveVariant() {
    var ref = parseRef(activeRef);
    var source = getActiveWorksheet();
    if (!source) return;
    var targetScope = ref.scope === 'story' ? 'story' : (source.template || source.scope === 'template' ? 'template' : 'global');
    var ws = data.duplicateAsVariant(ref.id, { sourceScope: ref.scope, scope: targetScope, displayName: source.displayName + ' Variant' });
    if (!ws) return;
    activeFilter = targetScope === 'story' ? 'story' : targetScope === 'template' ? 'templates' : 'global';
    activeRef = makeRef(targetScope === 'story' ? 'story' : 'global', ws.id);
    activeTab = 'profile';
    render();
    toast('Variant created.');
  }

  function removeActiveStoryCharacter() {
    var ref = parseRef(activeRef);
    if (ref.scope !== 'story' || !ref.id || !data.deleteWorksheet) return;
    var ws = getActiveWorksheet();
    var name = ws && ws.displayName || ref.id;
    var evidence = data.buildEvidence ? data.buildEvidence(ref.id) : { knots: [] };
    var hasStoryTags = evidence && evidence.knots && evidence.knots.length > 0;
    var message = hasStoryTags
      ? 'Remove the worksheet for "' + name + '"? This character is still tagged in ' + evidence.knots.length + ' scene(s), so it will remain visible as a story character until those # CHARACTER tags are changed.'
      : 'Remove character worksheet "' + name + '" from this story?';
    if (!window.confirm(message)) return;
    data.deleteWorksheet(ref.id);
    activeRef = null;
    render();
    toast(hasStoryTags ? 'Removed worksheet. Story tags still reference "' + name + '".' : 'Removed character "' + name + '".');
  }

  function deleteActiveGlobal() {
    var ref = parseRef(activeRef);
    var ws = getActiveWorksheet();
    if (ref.scope !== 'global' || !ws) return;
    if (!window.confirm('Delete "' + ws.displayName + '" from the global library? Story copies will remain.')) return;
    data.deleteGlobalCharacter(ref.id);
    activeRef = null;
    render();
    toast('Global character deleted.');
  }

  function triggerAi(actionId) {
    if (!window.aiPanel || !window.aiPanel.triggerAction) {
      toast('Open the AI panel settings before using AI actions.');
      return;
    }
    var ref = parseRef(activeRef);
    var ws = getActiveWorksheet();
    window.characterStudioActiveId = ws ? ws.id : '';
    window.characterStudioActiveScope = ref.scope;
    window.characterStudioActiveGlobalId = ref.scope === 'global' ? ref.id : '';
    if (ws && ref.scope === 'story' && window.editor && window.editor.state && ws.evidence && ws.evidence.knots && ws.evidence.knots[0]) {
      window.aiPanel.triggerAction(actionId, ws.evidence.knots[0]);
    } else {
      window.aiPanel.triggerAction(actionId);
    }
  }

  function openCharacter(idOrName) {
    activeFilter = 'story';
    activeRef = makeRef('story', data.slugify(idOrName));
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
    openCharacter: openCharacter,
    _test: {
      getEnrichmentJobs: function () { return enrichmentJobs; },
      getCharacterPipeline: function () { return characterPipeline; },
      updateAiStatusPill: updateAiStatusPill
    }
  };

  console.log('[TellStory] character-studio.js loaded');
})();
