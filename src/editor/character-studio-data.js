/* ============================================================
   TellStory Character Studio — Living Worksheet Data
   Evidence extraction, worksheet storage, prompt/context helpers.
   Exposes: window.characterStudioData
   ============================================================ */
(function () {
  'use strict';

  var WORKSHEET_VERSION = 1;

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
    return ensureStore().characters;
  }

  function getWorksheet(idOrName) {
    var id = slugify(idOrName);
    return getWorksheets()[id] || null;
  }

  function putWorksheet(worksheet) {
    if (!worksheet) return null;
    var id = worksheet.id || slugify(worksheet.displayName || worksheet.name);
    worksheet.id = id;
    worksheet.updatedAt = new Date().toISOString();
    getWorksheets()[id] = worksheet;
    saveStore();
    if (window.TSCore) window.TSCore.emit('character:worksheet-updated', { id: id, worksheet: worksheet });
    return worksheet;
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

  function createWorksheet(characterIdOrName) {
    var evidence = buildEvidence(characterIdOrName);
    var id = evidence.id || slugify(characterIdOrName);
    var name = evidence.displayName || titleCase(id);
    var visualAnchor = name + ', interactive fiction character';
    var voiceSummary = evidence.dialogueSamples.length
      ? 'Voice inferred from ' + evidence.dialogueSamples.length + ' sample line(s); refine and lock the details that matter.'
      : 'Voice not established yet; add dialogue samples or generate suggestions with AI.';
    var roleGuess = evidence.taggedKnots.length ? ['supporting character'] : [];

    return {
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
    if (!worksheet.prompts.canonical.locked) worksheet.prompts.canonical.value = generatePrompt(worksheet, 'canonical');
    if (!worksheet.prompts.portrait.locked) worksheet.prompts.portrait.value = generatePrompt(worksheet, 'portrait');
    if (!worksheet.prompts.fullBody.locked) worksheet.prompts.fullBody.value = generatePrompt(worksheet, 'fullBody');
    if (!worksheet.prompts.expressionSheet.locked) worksheet.prompts.expressionSheet.value = generatePrompt(worksheet, 'expressionSheet');
    if (!worksheet.prompts.negative.locked) worksheet.prompts.negative.value = generateNegativePrompt(worksheet);
    return putWorksheet(worksheet);
  }

  function readinessScore(worksheet) {
    if (!worksheet) return 0;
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
      (worksheet.assets && worksheet.assets.neededAssets && worksheet.assets.neededAssets.length)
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
    slugify: slugify,
    discoverCharacters: discoverCharacters,
    buildEvidence: buildEvidence,
    createWorksheet: createWorksheet,
    refreshWorksheet: refreshWorksheet,
    getWorksheets: getWorksheets,
    getWorksheet: getWorksheet,
    putWorksheet: putWorksheet,
    setField: setField,
    lockField: lockField,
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
