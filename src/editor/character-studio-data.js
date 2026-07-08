/* ============================================================
   TellStory Character Studio — Living Worksheet Data
   Evidence extraction, worksheet storage, prompt/context helpers.
   Exposes: window.characterStudioData
   ============================================================ */
(function () {
  'use strict';

  var WORKSHEET_VERSION = 1;
  var GLOBAL_LIBRARY_KEY = 'tellstory_global_character_library_v1';
  var IMAGE_GROUPS = ['profile', 'emotion', 'action', 'outfit', 'reference'];
  var DEFAULT_MOODS = ['default', 'neutral', 'happy', 'sad', 'angry', 'scared', 'surprised', 'thinking'];

  var ROLE_OPTIONS = {
    narrative: ['protagonist', 'antagonist', 'deuteragonist', 'mentor', 'love interest', 'rival', 'foil', 'confidant', 'trickster', 'narrator'],
    gameplay: ['player character', 'companion', 'quest giver', 'vendor', 'gatekeeper', 'boss', 'tutorial guide', 'clue provider'],
    mystery: ['suspect', 'witness', 'victim', 'red herring', 'culprit', 'informant'],
    relationship: ['friend', 'enemy', 'family', 'ex', 'partner', 'patron', 'dependent'],
    arc: ['false ally', 'hidden antagonist', 'redeemed rival', 'corrupted mentor', 'becomes ally', 'falls from grace']
  };

  function slugify(value) {
    return String(value || 'character')
      .trim()
      .toLowerCase()
      .replace(/['"]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'character';
  }

  function titleCase(value) {
    return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase(); });
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj || {}));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function uniqueId(base, existsFn) {
    var root = slugify(base);
    var id = root;
    var i = 2;
    while (existsFn(id)) {
      id = root + '_' + i;
      i++;
    }
    return id;
  }

  function getSceneFile() {
    if (window.designerData && window.designerData.getSceneFile) return window.designerData.getSceneFile();
    if (window.TSCore && window.TSCore.state) {
      if (!window.TSCore.state.sceneData) window.TSCore.state.sceneData = { version: 1, assets: {}, scenes: {} };
      return window.TSCore.state.sceneData;
    }
    return { version: 1, assets: {}, scenes: {} };
  }

  function ensureStore() {
    var sf = getSceneFile();
    if (!sf.characterWorksheets) {
      sf.characterWorksheets = { version: WORKSHEET_VERSION, characters: {} };
    }
    if (!sf.characterWorksheets.characters) sf.characterWorksheets.characters = {};
    if (!sf.characterWorksheets.version) sf.characterWorksheets.version = WORKSHEET_VERSION;
    return sf.characterWorksheets;
  }

  function saveStore() {
    if (window.designerData && window.designerData.save) window.designerData.save();
  }

  function getWorksheets() {
    var chars = ensureStore().characters;
    Object.keys(chars).forEach(function (id) { migrateWorksheet(chars[id]); });
    return chars;
  }

  function getWorksheet(idOrName) {
    var id = slugify(idOrName);
    var ws = getWorksheets()[id] || null;
    return ws ? migrateWorksheet(ws) : null;
  }

  function putWorksheet(worksheet) {
    if (!worksheet) return null;
    worksheet = migrateWorksheet(worksheet);
    var id = worksheet.id || slugify(worksheet.displayName || worksheet.name);
    worksheet.id = id;
    worksheet.scope = 'story';
    worksheet.template = false;
    if (!worksheet.source) worksheet.source = 'manual';
    worksheet.updatedAt = nowIso();
    getWorksheets()[id] = worksheet;
    saveStore();
    if (window.TSCore) window.TSCore.emit('character:worksheet-updated', { id: id, worksheet: worksheet });
    return worksheet;
  }

  function deleteWorksheet(idOrName) {
    var id = slugify(idOrName);
    var store = ensureStore();
    if (!store.characters[id]) return false;
    delete store.characters[id];
    saveStore();
    if (window.TSCore) window.TSCore.emit('character:worksheet-updated', { id: id, removed: true });
    return true;
  }

  function getGlobalStore() {
    try {
      var raw = localStorage.getItem(GLOBAL_LIBRARY_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.characters) return parsed;
      }
    } catch (e) {
      console.warn('[Character Studio] global library load failed:', e.message);
    }
    return { version: WORKSHEET_VERSION, characters: {} };
  }

  function saveGlobalStore(store) {
    try {
      localStorage.setItem(GLOBAL_LIBRARY_KEY, JSON.stringify(store || { version: WORKSHEET_VERSION, characters: {} }));
    } catch (e) {
      console.warn('[Character Studio] global library save failed:', e.message);
    }
    if (window.TSCore) window.TSCore.emit('character:global-library-updated', {});
  }

  function getGlobalCharacters() {
    var chars = getGlobalStore().characters || {};
    Object.keys(chars).forEach(function (id) { migrateWorksheet(chars[id]); });
    return chars;
  }

  function getGlobalCharacter(idOrName) {
    var id = slugify(idOrName);
    var ws = getGlobalCharacters()[id] || null;
    return ws ? migrateWorksheet(ws) : null;
  }

  function putGlobalCharacter(character) {
    if (!character) return null;
    character = migrateWorksheet(character);
    var store = getGlobalStore();
    var id = character.id || slugify(character.displayName || character.name);
    character.id = id;
    character.scope = character.template ? 'template' : 'global';
    character.source = character.source || 'manual';
    character.updatedAt = nowIso();
    store.characters[id] = character;
    saveGlobalStore(store);
    return character;
  }

  function deleteGlobalCharacter(idOrName) {
    var store = getGlobalStore();
    var id = slugify(idOrName);
    if (!store.characters[id]) return false;
    delete store.characters[id];
    saveGlobalStore(store);
    return true;
  }

  function field(value, source, confidence, status) {
    return {
      value: value || '',
      source: source || 'ai_suggestion',
      confidence: confidence || 'medium',
      status: status || 'draft',
      locked: false
    };
  }

  function listField(values, source, confidence, status) {
    return {
      value: values || [],
      source: source || 'ai_suggestion',
      confidence: confidence || 'medium',
      status: status || 'draft',
      locked: false
    };
  }

  function emptyImageGroups() {
    var groups = {};
    for (var i = 0; i < IMAGE_GROUPS.length; i++) groups[IMAGE_GROUPS[i]] = [];
    return groups;
  }

  function normalizeImageGroup(group) {
    group = slugify(group || 'reference');
    if (IMAGE_GROUPS.indexOf(group) !== -1) return group;
    return group || 'reference';
  }

  function imageEntryId(assetRef) {
    return 'img_' + slugify(assetRef || 'asset') + '_' + Date.now().toString(36);
  }

  function allImageEntries(worksheet) {
    worksheet = migrateWorksheet(worksheet || {});
    var groups = worksheet.assets.imageGroups || {};
    var out = [];
    Object.keys(groups).forEach(function (group) {
      (groups[group] || []).forEach(function (entry) {
        if (!entry.group) entry.group = group;
        out.push(entry);
      });
    });
    return out;
  }

  function syncLinkedAssets(worksheet) {
    worksheet.assets = worksheet.assets || {};
    worksheet.assets.imageGroups = worksheet.assets.imageGroups || emptyImageGroups();
    var map = {};
    (worksheet.assets.linkedAssetIds || []).forEach(function (id) { if (id) map[id] = true; });
    Object.keys(worksheet.assets.imageGroups).forEach(function (group) {
      (worksheet.assets.imageGroups[group] || []).forEach(function (entry) {
        if (!entry || !entry.assetRef) return;
        map[String(entry.assetRef).replace(/^#asset:/, '')] = true;
      });
    });
    worksheet.assets.linkedAssetIds = Object.keys(map);
    return worksheet;
  }

  function migrateWorksheet(worksheet) {
    if (!worksheet) return worksheet;
    worksheet.assets = worksheet.assets || {};
    worksheet.assets.linkedAssetIds = worksheet.assets.linkedAssetIds || [];
    worksheet.assets.neededAssets = worksheet.assets.neededAssets || [];
    worksheet.assets.imageGroups = worksheet.assets.imageGroups || emptyImageGroups();
    for (var i = 0; i < IMAGE_GROUPS.length; i++) {
      if (!worksheet.assets.imageGroups[IMAGE_GROUPS[i]]) worksheet.assets.imageGroups[IMAGE_GROUPS[i]] = [];
    }
    Object.keys(worksheet.assets.imageGroups).forEach(function (group) {
      var normalized = normalizeImageGroup(group);
      if (normalized !== group) {
        worksheet.assets.imageGroups[normalized] = (worksheet.assets.imageGroups[normalized] || []).concat(worksheet.assets.imageGroups[group] || []);
        delete worksheet.assets.imageGroups[group];
      }
    });
    Object.keys(worksheet.assets.imageGroups).forEach(function (group) {
      worksheet.assets.imageGroups[group] = (worksheet.assets.imageGroups[group] || []).map(function (entry) {
        entry = entry || {};
        entry.group = normalizeImageGroup(entry.group || group);
        entry.id = entry.id || imageEntryId(entry.assetRef || entry.label || group);
        entry.assetRef = entry.assetRef || '';
        entry.label = entry.label || entry.mood || entry.group || 'Character image';
        entry.mood = entry.mood ? slugify(entry.mood) : '';
        entry.tags = Array.isArray(entry.tags) ? entry.tags : [];
        entry.prompt = entry.prompt || '';
        entry.negativePrompt = entry.negativePrompt || '';
        entry.createdAt = entry.createdAt || nowIso();
        entry.isDefault = !!entry.isDefault;
        return entry;
      }).filter(function (entry) { return !!entry.assetRef; });
    });
    return syncLinkedAssets(worksheet);
  }

  function getParsedData() {
    var editor = window.editor;
    if (editor && editor.state && editor.state.parsedData) return editor.state.parsedData;
    if (window.TSCore && window.TSCore.state) return window.TSCore.state.parsedData;
    return null;
  }

  function discoverCharacters() {
    var parsed = getParsedData();
    var result = {};
    if (!parsed || !parsed.knots) return [];
    var knots = parsed.knots;
    var names = Object.keys(knots);

    function ensure(name) {
      var displayName = String(name || '').trim();
      if (!displayName) return null;
      var id = slugify(displayName);
      if (!result[id]) result[id] = { id: id, displayName: displayName, taggedKnots: [], mentionedKnots: [], sceneCount: 0 };
      return result[id];
    }

    for (var i = 0; i < names.length; i++) {
      var knotName = names[i];
      var knot = knots[knotName] || {};
      var tags = knot.tags || [];
      for (var t = 0; t < tags.length; t++) {
        var match = tags[t].match(/^CHARACTER:\s*(.+)$/i);
        if (match) {
          var ch = ensure(match[1]);
          if (ch && ch.taggedKnots.indexOf(knotName) === -1) ch.taggedKnots.push(knotName);
        }
      }
    }

    var ids = Object.keys(result);
    for (var k = 0; k < names.length; k++) {
      var kn = names[k];
      var content = ((knots[kn].rawSource || '') + '\n' + ((knots[kn].content || []).join ? knots[kn].content.join('\n') : knots[kn].content || '')).toLowerCase();
      for (var c = 0; c < ids.length; c++) {
        var entry = result[ids[c]];
        if (content.indexOf(entry.displayName.toLowerCase()) !== -1 && entry.mentionedKnots.indexOf(kn) === -1) {
          entry.mentionedKnots.push(kn);
        }
      }
    }

    return Object.keys(result).map(function (id) {
      var ch = result[id];
      var seen = {};
      ch.knots = ch.taggedKnots.concat(ch.mentionedKnots).filter(function (kn) {
        if (seen[kn]) return false;
        seen[kn] = true;
        return true;
      });
      ch.sceneCount = ch.knots.length;
      return ch;
    }).sort(function (a, b) { return a.displayName.localeCompare(b.displayName); });
  }

  function extractDialogueLines(characterName, text) {
    var lines = String(text || '').split('\n');
    var samples = [];
    var escaped = String(characterName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var speakerRe = new RegExp('^\\s*(?:' + escaped + '|"' + escaped + '")\\s*[:\\-]\\s*(.+)$', 'i');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      var m = line.match(speakerRe);
      if (m && m[1]) samples.push(m[1].replace(/^["']|["']$/g, ''));
      else {
        var quoted = line.match(/"([^"]{8,})"/);
        if (quoted && samples.length < 4) samples.push(quoted[1]);
      }
      if (samples.length >= 8) break;
    }
    return samples;
  }

  function buildEvidence(characterIdOrName) {
    var parsed = getParsedData();
    var discovered = discoverCharacters();
    var id = slugify(characterIdOrName);
    var ch = null;
    for (var i = 0; i < discovered.length; i++) {
      if (discovered[i].id === id || slugify(discovered[i].displayName) === id) { ch = discovered[i]; break; }
    }
    var displayName = ch ? ch.displayName : titleCase(id);
    var evidence = {
      id: id,
      displayName: displayName,
      taggedKnots: ch ? ch.taggedKnots : [],
      mentionedKnots: ch ? ch.mentionedKnots : [],
      knots: ch ? ch.knots : [],
      dialogueSamples: [],
      locations: [],
      moods: [],
      sourceLines: []
    };
    if (!parsed || !parsed.knots || !ch) return evidence;

    var locs = {};
    var moods = {};
    for (var k = 0; k < ch.knots.length; k++) {
      var knotName = ch.knots[k];
      var knot = parsed.knots[knotName];
      if (!knot) continue;
      var raw = knot.rawSource || '';
      evidence.dialogueSamples = evidence.dialogueSamples.concat(extractDialogueLines(displayName, raw));
      var tags = knot.tags || [];
      for (var t = 0; t < tags.length; t++) {
        var lm = tags[t].match(/^LOCATION:\s*(.+)$/i);
        var mm = tags[t].match(/^MOOD:\s*(.+)$/i);
        if (lm) locs[lm[1].trim()] = true;
        if (mm) moods[mm[1].trim()] = true;
      }
      evidence.sourceLines.push(knotName + ': ' + raw.split('\n').slice(0, 5).join(' / '));
    }
    evidence.dialogueSamples = evidence.dialogueSamples.slice(0, 8);
    evidence.locations = Object.keys(locs);
    evidence.moods = Object.keys(moods);
    return evidence;
  }

  function applyWorksheetMetadata(worksheet, opts) {
    opts = opts || {};
    worksheet.scope = opts.scope || worksheet.scope || 'story';
    worksheet.template = !!(opts.template || worksheet.template);
    if (worksheet.template) worksheet.scope = 'template';
    worksheet.source = opts.source || worksheet.source || 'story';
    worksheet.seriesName = opts.seriesName || worksheet.seriesName || '';
    worksheet.reuseNotes = opts.reuseNotes || worksheet.reuseNotes || '';
    worksheet.copiedFromGlobalId = opts.copiedFromGlobalId || worksheet.copiedFromGlobalId || '';
    worksheet.copiedFromName = opts.copiedFromName || worksheet.copiedFromName || '';
    worksheet.copiedAt = opts.copiedAt || worksheet.copiedAt || '';
    return worksheet;
  }

  function createWorksheet(characterIdOrName, opts) {
    opts = opts || {};
    var evidence = buildEvidence(characterIdOrName);
    var id = evidence.id || slugify(characterIdOrName);
    var name = evidence.displayName || titleCase(id);
    var visualAnchor = name + ', interactive fiction character';
    var voiceSummary = evidence.dialogueSamples.length
      ? 'Voice inferred from ' + evidence.dialogueSamples.length + ' sample line(s); refine and lock the details that matter.'
      : 'Voice not established yet; add dialogue samples or generate suggestions with AI.';
    var roleGuess = evidence.taggedKnots.length ? ['supporting character'] : [];

    var worksheet = {
      version: WORKSHEET_VERSION,
      id: id,
      displayName: name,
      aliases: [],
      pronouns: field('', 'manual', 'low', 'draft'),
      roles: {
        narrative: listField(roleGuess, 'ai_suggestion', evidence.taggedKnots.length ? 'medium' : 'low', 'draft'),
        gameplay: listField([], 'manual', 'low', 'draft'),
        relationship: listField([], 'manual', 'low', 'draft'),
        mystery: listField([], 'manual', 'low', 'draft'),
        arc: listField([], 'manual', 'low', 'draft')
      },
      identity: {
        ageRange: field('', 'manual', 'low', 'draft'),
        occupation: field('', 'manual', 'low', 'draft'),
        publicFace: field('', 'manual', 'low', 'draft'),
        authorTruth: field('', 'manual', 'low', 'draft'),
        revealPlan: field('', 'manual', 'low', 'draft')
      },
      personality: {
        coreTraits: listField([], 'manual', 'low', 'draft'),
        wants: field('', 'manual', 'low', 'draft'),
        fears: field('', 'manual', 'low', 'draft'),
        secrets: listField([], 'manual', 'low', 'draft'),
        emotionalTells: listField([], 'manual', 'low', 'draft')
      },
      voice: {
        summary: field(voiceSummary, evidence.dialogueSamples.length ? 'story' : 'manual', evidence.dialogueSamples.length ? 'medium' : 'low', 'draft'),
        speechPatterns: listField([], 'manual', 'low', 'draft'),
        avoidsSaying: listField([], 'manual', 'low', 'draft'),
        sampleLines: listField(evidence.dialogueSamples.slice(0, 5), 'story', evidence.dialogueSamples.length ? 'medium' : 'low', 'draft'),
        antiExamples: listField([], 'manual', 'low', 'draft')
      },
      visual: {
        visualAnchor: field(visualAnchor, 'ai_suggestion', 'low', 'draft'),
        face: field('', 'manual', 'low', 'draft'),
        hair: field('', 'manual', 'low', 'draft'),
        wardrobe: field('', 'manual', 'low', 'draft'),
        silhouette: field('', 'manual', 'low', 'draft'),
        palette: listField([], 'manual', 'low', 'draft'),
        props: listField([], 'manual', 'low', 'draft'),
        mustInclude: listField([], 'manual', 'low', 'draft'),
        neverInclude: listField([], 'manual', 'low', 'draft')
      },
      relationships: {},
      continuityRules: listField([], 'manual', 'low', 'draft'),
      prompts: {
        canonical: field('', 'manual', 'low', 'draft'),
        portrait: field('', 'manual', 'low', 'draft'),
        fullBody: field('', 'manual', 'low', 'draft'),
        expressionSheet: field('', 'manual', 'low', 'draft'),
        negative: field('', 'manual', 'low', 'draft')
      },
      assets: {
        linkedAssetIds: [],
        neededAssets: ['neutral portrait', 'expression set', 'full-body sprite']
      },
      evidence: evidence,
      lockedFields: [],
      fieldSources: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    return applyWorksheetMetadata(worksheet, opts);
  }

  function firstNonEmpty() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i]) return arguments[i];
    }
    return '';
  }

  function rolePreset(input) {
    var purpose = String((input && input.purpose) || '').toLowerCase();
    if (purpose.indexOf('antagonist') !== -1) return ['antagonist'];
    if (purpose.indexOf('love') !== -1) return ['love interest'];
    if (purpose.indexOf('mentor') !== -1) return ['mentor'];
    if (purpose.indexOf('suspect') !== -1) return ['suspect'];
    if (purpose.indexOf('protagonist') !== -1 || purpose.indexOf('main') !== -1) return ['protagonist'];
    if (purpose.indexOf('template') !== -1) return ['archetype'];
    return purpose ? [purpose] : ['supporting character'];
  }

  function createWizardWorksheet(input) {
    input = input || {};
    var displayName = input.displayName || input.name || titleCase(slugify(input.spark || input.purpose || 'New Character'));
    var scope = input.scope || 'story';
    var isTemplate = scope === 'template' || !!input.template;
    var id = uniqueId(displayName, function (candidate) {
      if (scope === 'story') return !!getWorksheets()[candidate];
      return !!getGlobalCharacters()[candidate];
    });
    var worksheet = createWorksheet(displayName, {
      scope: isTemplate ? 'template' : scope,
      template: isTemplate,
      source: 'wizard',
      seriesName: input.seriesName || '',
      reuseNotes: input.reuseNotes || ''
    });
    worksheet.id = id;
    worksheet.displayName = displayName;
    worksheet.evidence = {
      id: id,
      displayName: displayName,
      taggedKnots: [],
      mentionedKnots: [],
      knots: [],
      dialogueSamples: [],
      locations: [],
      moods: [],
      sourceLines: input.spark ? ['Wizard spark: ' + input.spark] : []
    };

    worksheet.roles.narrative.value = rolePreset(input);
    worksheet.roles.narrative.source = 'manual';
    worksheet.roles.narrative.confidence = 'high';
    worksheet.identity.publicFace.value = input.spark || '';
    worksheet.identity.publicFace.source = 'manual';
    worksheet.identity.publicFace.confidence = input.spark ? 'high' : 'low';
    worksheet.identity.occupation.value = input.occupation || '';
    worksheet.personality.wants.value = input.want || ('Create pressure in a ' + (input.genre || 'story') + ' scene.');
    worksheet.personality.fears.value = input.fear || '';
    worksheet.voice.summary.value = input.voice || (input.depth === 'voice' || input.depth === 'voice-first' ? 'Voice-first character; define speech rhythm and anti-examples before drafting scenes.' : 'Voice starter created by Character Wizard; refine with sample dialogue.');
    worksheet.voice.summary.source = 'manual';
    worksheet.visual.visualAnchor.value = firstNonEmpty(input.visual, input.spark, displayName + ', ' + (input.genre || 'interactive fiction') + ' character');
    worksheet.visual.visualAnchor.source = 'manual';
    worksheet.visual.mustInclude.value = input.mustInclude ? input.mustInclude.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
    worksheet.visual.neverInclude.value = input.neverInclude ? input.neverInclude.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
    worksheet.assets.neededAssets = input.depth === 'quick'
      ? ['neutral portrait']
      : ['neutral portrait', 'expression set', 'full-body sprite'];
    if (input.depth === 'visual' || input.depth === 'visual-first') worksheet.assets.neededAssets.push('character turnaround');
    if (input.depth === 'gameplay' || input.depth === 'gameplay-first') worksheet.assets.neededAssets.push('role-specific UI/icon');
    worksheet.continuityRules.value = input.lockedDetail ? [input.lockedDetail] : [];
    worksheet = updatePromptFields(worksheet);
    return worksheet;
  }

  function refreshWorksheet(idOrName) {
    var existing = getWorksheet(idOrName);
    var worksheet = existing ? clone(existing) : createWorksheet(idOrName);
    worksheet.evidence = buildEvidence(worksheet.id || idOrName);
    if (!worksheet.voice.sampleLines.locked && worksheet.evidence.dialogueSamples.length) {
      worksheet.voice.sampleLines.value = worksheet.evidence.dialogueSamples.slice(0, 5);
      worksheet.voice.sampleLines.source = 'story';
      worksheet.voice.sampleLines.confidence = 'medium';
    }
    return putWorksheet(worksheet);
  }

  function updatePromptFields(worksheet) {
    if (!worksheet.prompts.canonical.locked) worksheet.prompts.canonical.value = generatePrompt(worksheet, 'canonical');
    if (!worksheet.prompts.portrait.locked) worksheet.prompts.portrait.value = generatePrompt(worksheet, 'portrait');
    if (!worksheet.prompts.fullBody.locked) worksheet.prompts.fullBody.value = generatePrompt(worksheet, 'fullBody');
    if (!worksheet.prompts.expressionSheet.locked) worksheet.prompts.expressionSheet.value = generatePrompt(worksheet, 'expressionSheet');
    if (!worksheet.prompts.negative.locked) worksheet.prompts.negative.value = generateNegativePrompt(worksheet);
    return worksheet;
  }

  function fieldPath(worksheet, path) {
    var parts = String(path || '').split('.');
    var cur = worksheet;
    for (var i = 0; i < parts.length; i++) {
      if (!cur) return null;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function setField(worksheet, path, value, source) {
    var target = fieldPath(worksheet, path);
    if (!target || target.locked) return false;
    target.value = value;
    target.source = source || 'manual';
    target.status = target.status === 'locked' ? 'locked' : 'canon';
    target.confidence = source === 'manual' ? 'high' : (target.confidence || 'medium');
    return true;
  }

  function lockField(worksheet, path, locked) {
    var target = fieldPath(worksheet, path);
    if (!target) return false;
    target.locked = locked !== false;
    target.status = target.locked ? 'locked' : 'canon';
    worksheet.lockedFields = worksheet.lockedFields || [];
    var idx = worksheet.lockedFields.indexOf(path);
    if (target.locked && idx === -1) worksheet.lockedFields.push(path);
    if (!target.locked && idx !== -1) worksheet.lockedFields.splice(idx, 1);
    return true;
  }

  function listValue(f) {
    if (!f) return [];
    if (Array.isArray(f.value)) return f.value.filter(Boolean);
    if (typeof f.value === 'string') return f.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    return [];
  }

  function textValue(f) {
    return f && f.value ? String(f.value) : '';
  }

  function generatePrompt(worksheet, kind) {
    worksheet = worksheet || {};
    var visual = worksheet.visual || {};
    var identity = worksheet.identity || {};
    var parts = [
      worksheet.displayName,
      textValue(identity.ageRange),
      textValue(identity.occupation),
      textValue(visual.visualAnchor),
      textValue(visual.face),
      textValue(visual.hair),
      textValue(visual.wardrobe),
      textValue(visual.silhouette)
    ].concat(listValue(visual.palette).map(function (p) { return p + ' palette'; }))
      .concat(listValue(visual.props))
      .concat(listValue(visual.mustInclude));
    var base = parts.filter(Boolean).join(', ');
    if (!base) base = (worksheet.displayName || 'character') + ', distinctive interactive fiction character design';
    var style = 'clean character concept art, readable silhouette, consistent face, production-ready visual reference';
    if (kind === 'portrait') style = 'shoulders-up character portrait, expressive face, visual novel key art, ' + style;
    if (kind === 'fullBody') style = 'full-body character sprite, neutral pose, transparent background, ' + style;
    if (kind === 'expressionSheet') style = 'six-expression sheet: neutral, suspicious, angry, afraid, grieving, rare smile; same face and outfit, ' + style;
    return base + ', ' + style;
  }

  function generateNegativePrompt(worksheet) {
    var visual = worksheet && worksheet.visual ? worksheet.visual : {};
    var rules = listValue(visual.neverInclude);
    if (!rules.length) rules = ['inconsistent face', 'wrong age', 'unreadable silhouette', 'extra limbs', 'distorted hands', 'blurry face'];
    return rules.join(', ');
  }

  function updateGeneratedPrompts(idOrName) {
    var worksheet = getWorksheet(idOrName) || createWorksheet(idOrName);
    updatePromptFields(worksheet);
    return putWorksheet(worksheet);
  }

  function ensureStoryWorksheets(opts) {
    opts = opts || {};
    var chars = discoverCharacters();
    var out = [];
    for (var i = 0; i < chars.length; i++) {
      var ws = getWorksheet(chars[i].id);
      if (ws && opts.refresh !== false) ws = refreshWorksheet(chars[i].id);
      if (!ws) ws = putWorksheet(createWorksheet(chars[i].displayName));
      out.push(ws);
    }
    return out;
  }

  function addCharacterImage(idOrName, image, opts) {
    opts = opts || {};
    var worksheet = getWorksheet(idOrName) || createWorksheet(idOrName);
    worksheet = migrateWorksheet(worksheet);
    var group = normalizeImageGroup(opts.group || image.group || 'profile');
    if (!worksheet.assets.imageGroups[group]) worksheet.assets.imageGroups[group] = [];
    var assetRef = image.assetRef || (image.id ? '#asset:' + image.id : '');
    if (!assetRef) return null;
    var entry = {
      id: image.id && String(image.id).indexOf('img_') === 0 ? image.id : imageEntryId(assetRef),
      assetRef: assetRef,
      group: group,
      label: opts.label || image.label || image.name || image.displayName || group + ' image',
      mood: opts.mood ? slugify(opts.mood) : (image.mood ? slugify(image.mood) : ''),
      tags: opts.tags || image.tags || [],
      prompt: opts.prompt || image.prompt || '',
      negativePrompt: opts.negativePrompt || image.negativePrompt || '',
      isDefault: !!(opts.isDefault || image.isDefault),
      createdAt: nowIso()
    };
    if (entry.isDefault) clearDefaultImage(worksheet, entry.group);
    worksheet.assets.imageGroups[group].push(entry);
    syncLinkedAssets(worksheet);
    return putWorksheet(worksheet);
  }

  function updateCharacterImage(idOrName, imageId, patch) {
    var worksheet = getWorksheet(idOrName);
    if (!worksheet) return null;
    worksheet = migrateWorksheet(worksheet);
    patch = patch || {};
    var entries = allImageEntries(worksheet);
    var found = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === imageId) { found = entries[i]; break; }
    }
    if (!found) return null;
    var oldGroup = found.group;
    if (patch.group && normalizeImageGroup(patch.group) !== oldGroup) {
      var nextGroup = normalizeImageGroup(patch.group);
      worksheet.assets.imageGroups[oldGroup] = (worksheet.assets.imageGroups[oldGroup] || []).filter(function (entry) { return entry.id !== imageId; });
      found.group = nextGroup;
      if (!worksheet.assets.imageGroups[nextGroup]) worksheet.assets.imageGroups[nextGroup] = [];
      worksheet.assets.imageGroups[nextGroup].push(found);
    }
    if (patch.label !== undefined) found.label = patch.label;
    if (patch.mood !== undefined) found.mood = patch.mood ? slugify(patch.mood) : '';
    if (patch.tags !== undefined) found.tags = Array.isArray(patch.tags) ? patch.tags : String(patch.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (patch.prompt !== undefined) found.prompt = patch.prompt;
    if (patch.negativePrompt !== undefined) found.negativePrompt = patch.negativePrompt;
    if (patch.isDefault !== undefined) {
      if (patch.isDefault) clearDefaultImage(worksheet, found.group);
      found.isDefault = !!patch.isDefault;
    }
    syncLinkedAssets(worksheet);
    return putWorksheet(worksheet);
  }

  function clearDefaultImage(worksheet, group) {
    worksheet = migrateWorksheet(worksheet || {});
    var groups = worksheet.assets.imageGroups || {};
    Object.keys(groups).forEach(function (g) {
      (groups[g] || []).forEach(function (entry) {
        if (!group || g === group || group === 'all') entry.isDefault = false;
      });
    });
  }

  function unlinkCharacterImage(idOrName, imageId) {
    var worksheet = getWorksheet(idOrName);
    if (!worksheet) return null;
    worksheet = migrateWorksheet(worksheet);
    Object.keys(worksheet.assets.imageGroups).forEach(function (group) {
      worksheet.assets.imageGroups[group] = (worksheet.assets.imageGroups[group] || []).filter(function (entry) { return entry.id !== imageId; });
    });
    syncLinkedAssets(worksheet);
    return putWorksheet(worksheet);
  }

  function resolveCharacterImage(characterKey, mood) {
    var worksheet = getWorksheet(characterKey);
    if (!worksheet) return null;
    var entries = allImageEntries(worksheet);
    var targetMood = mood ? slugify(mood) : 'default';
    var exact = null;
    var neutral = null;
    var defaultEntry = null;
    var profile = null;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (targetMood && e.mood === targetMood) exact = exact || e;
      if ((e.mood === 'neutral' || e.mood === 'default') && (e.group === 'emotion' || e.group === 'profile')) neutral = neutral || e;
      if (e.isDefault) defaultEntry = defaultEntry || e;
      if (e.group === 'profile') profile = profile || e;
    }
    return exact || defaultEntry || neutral || profile || entries[0] || null;
  }

  function getCharacterImageMoods(characterKey) {
    var worksheet = getWorksheet(characterKey);
    if (!worksheet) return [];
    var moods = {};
    allImageEntries(worksheet).forEach(function (entry) { if (entry.mood) moods[entry.mood] = true; });
    return Object.keys(moods);
  }

  function canMergeField(target) {
    if (!target) return false;
    if (target.locked) return false;
    var current = target.value;
    var hasValue = Array.isArray(current) ? current.filter(Boolean).length > 0 : !!String(current || '').trim();
    if (!hasValue) return true;
    if (target.source === 'ai_suggestion') return true;
    if (target.confidence === 'low' && target.status === 'draft') return true;
    return !(target.source === 'manual' && target.confidence === 'high');
  }

  function mergeFieldValue(target, rawValue, confidence) {
    if (!target || rawValue === undefined || rawValue === null || !canMergeField(target)) return false;
    var value = rawValue && rawValue.value !== undefined ? rawValue.value : rawValue;
    if (Array.isArray(target.value)) {
      if (typeof value === 'string') value = value.split(',').map(function (part) { return part.trim(); }).filter(Boolean);
      if (!Array.isArray(value) || !value.length) return false;
      target.value = value;
    } else {
      if (Array.isArray(value)) value = value.join(', ');
      value = String(value || '').trim();
      if (!value) return false;
      target.value = value;
    }
    target.source = 'ai_suggestion';
    target.confidence = confidence || (rawValue && rawValue.confidence) || 'medium';
    target.status = 'draft';
    return true;
  }

  function mergeSectionFields(section, suggestion, confidence, changed) {
    if (!section || !suggestion) return changed;
    var keys = Object.keys(suggestion);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (section[key] && section[key].value !== undefined) {
        if (mergeFieldValue(section[key], suggestion[key], confidence)) changed.count++;
      } else if (section[key] && typeof section[key] === 'object' && suggestion[key] && typeof suggestion[key] === 'object') {
        mergeSectionFields(section[key], suggestion[key], confidence, changed);
      }
    }
    return changed;
  }

  function mergeList(target, values) {
    if (!target || !values) return false;
    if (typeof values === 'string') values = values.split(',').map(function (part) { return part.trim(); }).filter(Boolean);
    if (!Array.isArray(values) || !values.length) return false;
    var changed = false;
    for (var i = 0; i < values.length; i++) {
      if (target.indexOf(values[i]) === -1) { target.push(values[i]); changed = true; }
    }
    return changed;
  }

  function mergeWorksheetSuggestion(idOrName, suggestion, opts) {
    opts = opts || {};
    suggestion = suggestion || {};
    var worksheet = getWorksheet(idOrName) || createWorksheet(suggestion.displayName || suggestion.name || idOrName);
    var changed = { count: 0 };
    var confidence = opts.confidence || suggestion.confidence || 'medium';

    if (mergeFieldValue(worksheet.pronouns, suggestion.pronouns, confidence)) changed.count++;
    mergeSectionFields(worksheet.roles, suggestion.roles, confidence, changed);
    mergeSectionFields(worksheet.identity, suggestion.identity, confidence, changed);
    mergeSectionFields(worksheet.personality, suggestion.personality, confidence, changed);
    mergeSectionFields(worksheet.voice, suggestion.voice, confidence, changed);
    mergeSectionFields(worksheet.visual, suggestion.visual, confidence, changed);
    mergeSectionFields(worksheet.prompts, suggestion.prompts, confidence, changed);
    if (mergeFieldValue(worksheet.continuityRules, suggestion.continuityRules || suggestion.continuity, confidence)) changed.count++;

    if (suggestion.assets && suggestion.assets.neededAssets) {
      if (!worksheet.assets) worksheet.assets = { linkedAssetIds: [], neededAssets: [] };
      if (!worksheet.assets.neededAssets) worksheet.assets.neededAssets = [];
      if (mergeList(worksheet.assets.neededAssets, suggestion.assets.neededAssets)) changed.count++;
    }
    if (suggestion.evidenceNotes) {
      worksheet.evidence = worksheet.evidence || buildEvidence(worksheet.id);
      worksheet.evidence.sourceLines = worksheet.evidence.sourceLines || [];
      var note = 'AI worksheet suggestion: ' + suggestion.evidenceNotes;
      if (worksheet.evidence.sourceLines.indexOf(note) === -1) worksheet.evidence.sourceLines.push(note);
    }
    updatePromptFields(worksheet);
    worksheet.source = worksheet.source || 'story';
    worksheet.updatedAt = new Date().toISOString();
    worksheet = putWorksheet(worksheet);
    return { worksheet: worksheet, changed: changed.count };
  }

  function copyToStory(globalId, options) {
    options = options || {};
    var source = getGlobalCharacter(globalId);
    if (!source) return null;
    var copy = clone(source);
    var newName = options.displayName || source.displayName;
    copy.id = uniqueId(newName, function (candidate) { return !!getWorksheets()[candidate]; });
    copy.displayName = newName;
    copy.scope = 'story';
    copy.template = false;
    copy.source = source.template ? 'template_copy' : 'global_copy';
    copy.copiedFromGlobalId = source.id;
    copy.copiedFromName = source.displayName;
    copy.copiedAt = new Date().toISOString();
    copy.evidence = {
      id: copy.id,
      displayName: copy.displayName,
      taggedKnots: [],
      mentionedKnots: [],
      knots: [],
      dialogueSamples: [],
      locations: [],
      moods: [],
      sourceLines: ['Copied from ' + (source.template ? 'template' : 'global character') + ': ' + source.displayName]
    };
    return putWorksheet(copy);
  }

  function copyStoryToGlobal(storyId, options) {
    options = options || {};
    var source = getWorksheet(storyId);
    if (!source) return null;
    var copy = clone(source);
    copy.id = uniqueId(options.displayName || source.displayName, function (candidate) { return !!getGlobalCharacters()[candidate]; });
    copy.displayName = options.displayName || source.displayName;
    copy.scope = options.template ? 'template' : 'global';
    copy.template = !!options.template;
    copy.source = 'story_copy';
    copy.copiedFromGlobalId = '';
    copy.copiedFromName = source.displayName;
    copy.copiedAt = new Date().toISOString();
    copy.seriesName = options.seriesName || copy.seriesName || '';
    copy.reuseNotes = options.reuseNotes || copy.reuseNotes || '';
    return putGlobalCharacter(copy);
  }

  function duplicateAsVariant(idOrName, options) {
    options = options || {};
    var source = options.sourceScope === 'global' ? getGlobalCharacter(idOrName) : getWorksheet(idOrName);
    if (!source && options.sourceScope !== 'global') source = getGlobalCharacter(idOrName);
    if (!source) return null;
    var targetScope = options.scope || source.scope || 'story';
    var variant = clone(source);
    var variantName = options.displayName || (source.displayName + ' Variant');
    var existsFn = targetScope === 'story'
      ? function (candidate) { return !!getWorksheets()[candidate]; }
      : function (candidate) { return !!getGlobalCharacters()[candidate]; };
    variant.id = uniqueId(variantName, existsFn);
    variant.displayName = variantName;
    variant.source = 'variant';
    variant.scope = targetScope === 'template' ? 'template' : targetScope;
    variant.template = targetScope === 'template';
    variant.copiedFromGlobalId = source.id;
    variant.copiedFromName = source.displayName;
    variant.copiedAt = new Date().toISOString();
    if (variant.scope === 'story') return putWorksheet(variant);
    return putGlobalCharacter(variant);
  }

  function readinessScore(worksheet) {
    if (!worksheet) return 0;
    worksheet = migrateWorksheet(worksheet);
    var images = allImageEntries(worksheet);
    var moods = getCharacterImageMoods(worksheet.id);
    var checks = [
      textValue(worksheet.identity.ageRange),
      textValue(worksheet.identity.occupation),
      listValue(worksheet.roles.narrative).length,
      textValue(worksheet.personality.wants),
      textValue(worksheet.voice.summary),
      listValue(worksheet.voice.sampleLines).length,
      textValue(worksheet.visual.visualAnchor),
      listValue(worksheet.visual.mustInclude).length,
      textValue(worksheet.prompts.portrait),
      (worksheet.assets && worksheet.assets.neededAssets && worksheet.assets.neededAssets.length),
      resolveCharacterImage(worksheet.id, 'default'),
      moods.length >= 2,
      images.some(function (img) { return img.group === 'action' || img.group === 'reference'; })
    ];
    var hit = checks.filter(Boolean).length;
    return Math.round((hit / checks.length) * 100);
  }

  function summarizeWorksheet(worksheet) {
    if (!worksheet) return '';
    var roles = []
      .concat(listValue(worksheet.roles && worksheet.roles.narrative))
      .concat(listValue(worksheet.roles && worksheet.roles.gameplay))
      .filter(Boolean);
    var locked = worksheet.lockedFields || [];
    return [
      'Character: ' + worksheet.displayName,
      worksheet.scope ? 'Scope: ' + worksheet.scope + (worksheet.copiedFromName ? ' (copied from ' + worksheet.copiedFromName + ')' : '') : '',
      roles.length ? 'Roles: ' + roles.join(', ') : '',
      textValue(worksheet.voice && worksheet.voice.summary) ? 'Voice: ' + textValue(worksheet.voice.summary) : '',
      textValue(worksheet.visual && worksheet.visual.visualAnchor) ? 'Visual: ' + textValue(worksheet.visual.visualAnchor) : '',
      listValue(worksheet.continuityRules).length ? 'Continuity: ' + listValue(worksheet.continuityRules).join('; ') : '',
      locked.length ? 'Locked fields: ' + locked.join(', ') : ''
    ].filter(Boolean).join('\n');
  }

  function getSceneCharacterNames(knotName) {
    var parsed = getParsedData();
    if (!parsed || !parsed.knots || !knotName || !parsed.knots[knotName]) return [];
    var tags = parsed.knots[knotName].tags || [];
    var names = [];
    for (var i = 0; i < tags.length; i++) {
      var m = tags[i].match(/^CHARACTER:\s*(.+)$/i);
      if (m && names.indexOf(m[1].trim()) === -1) names.push(m[1].trim());
    }
    return names;
  }

  function buildContextForScene(knotName) {
    var names = getSceneCharacterNames(knotName);
    var parts = [];
    for (var i = 0; i < names.length; i++) {
      var ws = getWorksheet(names[i]);
      if (ws) parts.push(summarizeWorksheet(ws));
    }
    return parts.join('\n\n');
  }

  function buildAllContext(limit) {
    var worksheets = getWorksheets();
    var ids = Object.keys(worksheets);
    var parts = [];
    var max = limit || 8;
    for (var i = 0; i < ids.length && i < max; i++) {
      parts.push(summarizeWorksheet(worksheets[ids[i]]));
    }
    return parts.join('\n\n');
  }

  window.characterStudioData = {
    ROLE_OPTIONS: ROLE_OPTIONS,
    IMAGE_GROUPS: IMAGE_GROUPS,
    DEFAULT_MOODS: DEFAULT_MOODS,
    slugify: slugify,
    discoverCharacters: discoverCharacters,
    buildEvidence: buildEvidence,
    createWorksheet: createWorksheet,
    createWizardWorksheet: createWizardWorksheet,
    refreshWorksheet: refreshWorksheet,
    getWorksheets: getWorksheets,
    getWorksheet: getWorksheet,
    putWorksheet: putWorksheet,
    deleteWorksheet: deleteWorksheet,
    ensureStoryWorksheets: ensureStoryWorksheets,
    migrateWorksheet: migrateWorksheet,
    addCharacterImage: addCharacterImage,
    updateCharacterImage: updateCharacterImage,
    unlinkCharacterImage: unlinkCharacterImage,
    allImageEntries: allImageEntries,
    resolveCharacterImage: resolveCharacterImage,
    getCharacterImageMoods: getCharacterImageMoods,
    mergeWorksheetSuggestion: mergeWorksheetSuggestion,
    getGlobalCharacters: getGlobalCharacters,
    getGlobalCharacter: getGlobalCharacter,
    putGlobalCharacter: putGlobalCharacter,
    deleteGlobalCharacter: deleteGlobalCharacter,
    copyToStory: copyToStory,
    copyStoryToGlobal: copyStoryToGlobal,
    duplicateAsVariant: duplicateAsVariant,
    setField: setField,
    lockField: lockField,
    updatePromptFields: updatePromptFields,
    updateGeneratedPrompts: updateGeneratedPrompts,
    generatePrompt: generatePrompt,
    generateNegativePrompt: generateNegativePrompt,
    readinessScore: readinessScore,
    summarizeWorksheet: summarizeWorksheet,
    buildContextForScene: buildContextForScene,
    buildAllContext: buildAllContext,
    listValue: listValue,
    textValue: textValue
  };

  console.log('[TellStory] character-studio-data.js loaded');
})();
