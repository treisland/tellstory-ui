/* ============================================================
   TellStory AI — Prompt Templates & Command Registry
   Single source of truth for ALL prompts sent to the AI.
   Adding a new command = adding one config object to COMMANDS.
   ============================================================ */
(function () {
  'use strict';

  // ── Ink Syntax Reference ────────────────────────────────���─

  var INK_REFERENCE = [
    'You are an expert AI assistant for TellStory, an interactive fiction editor using Ink (by Inkle).',
    'Your code MUST compile without errors. Follow this reference exactly.',
    '',
    '## Ink Syntax',
    '',
    '### Knots (scenes)',
    '=== knot_name === marks a scene. Names must be snake_case.',
    '= stitch_name marks a sub-section within a knot.',
    '',
    '### Variables (CRITICAL \u2014 #1 error source)',
    'VAR name = value \u2014 declare at FILE TOP, before any === knot. Supports: 0, true, false, "string".',
    '~ name = value \u2014 mutate INSIDE a knot body only. Never at file top.',
    '~ name++ and ~ name-- for increment/decrement.',
    '{variable_name} prints a variable inline.',
    'EVERY variable must be declared with VAR before use. Undeclared variables cause compilation failure.',
    '',
    '### Choices',
    '* [Choice text] -> target \u2014 one-time choice (disappears after selection).',
    '+ [Choice text] -> target \u2014 sticky choice (stays on revisit).',
    '** [Nested] \u2014 second-level choice (inside a * or + block).',
    '* {condition} [Guarded choice] -> target \u2014 only shown when condition is true.',
    '',
    'IMPORTANT: If a knot can be revisited (via loop, hub, or sticky choices), ALL its choices MUST use + (sticky).',
    'If all choices are * (one-time) in a revisitable knot, the reader gets stuck after exhausting them.',
    '',
    '### Diverts',
    '-> knot_name \u2014 jump to another knot.',
    '-> END \u2014 end the story (uppercase required).',
    '-> DONE \u2014 end current flow (uppercase required).',
    '',
    '### Conditionals (CRITICAL \u2014 #2 error source)',
    '',
    'Inline (single line, SHORT text only):',
    '  { condition: text shown when true }',
    '  { condition: true text | false text }',
    '',
    'Multiline block (for ANYTHING complex):',
    '  { condition:',
    '      Text when true.',
    '      ~ variable = new_value',
    '    - else:',
    '      Text when false.',
    '  }',
    '',
    'NEVER put ~ mutations inside { } on a single line. This is INVALID:',
    '  { condition: ~ var = 1 }      // WRONG \u2014 compiler error',
    'Instead use a multiline block:',
    '  { condition:',
    '      ~ var = 1',
    '  }',
    '',
    'NEVER nest { } inside { } on the same line:',
    '  { a: { b: text } }           // WRONG \u2014 compiler error',
    '',
    '### Gather Points',
    '- (label) \u2014 collects flow after choices. Can be diverted to within the same knot.',
    '- without a label just merges flow.',
    '',
    '### Sequences',
    '{first|second|third} \u2014 cycles through (shows next each visit).',
    '{&one|two|three} \u2014 loops back to start.',
    '{!once|twice|default} \u2014 once-only sequence.',
    '',
    '### Other',
    '# tag \u2014 metadata tag on a line.',
    '// comment \u2014 not shown to player.',
    '<> \u2014 glue (joins text across lines without line break).',
    '',
    '## TellStory Conventions',
    '',
    '### Entry Point',
    'Every story MUST have a knot named "start" as its entry point.',
    'After any VAR declarations, the file must include -> start before the first === header.',
    'The start knot should use # TYPE: intro.',
    '',
    '# TYPE: plot | decision | character | hub | ending | gate | exploration | combat | intro | subplot | flashback | utility | transition | merge | chapter',
    '# CHARACTER: Name \u2014 tag a knot with a speaking character for portrait display.',
    '# CHAPTER: Title \u2014 marks a knot as a chapter container. Child knots inherit its metadata.',
    '# LOCATION: Place \u2014 sets location (cascades from chapter to child knots).',
    '# DAY: Label \u2014 sets time period (e.g. "Day 1", "Night").',
    '# MOOD: mood \u2014 sets scene mood (e.g. "tense", "peaceful", "dark").',
    '# MUSIC: track \u2014 sets background music reference.',
    'Knot names use snake_case. Every non-ending knot needs at least one exit (choice or divert).',
    'Ending knots use # TYPE: ending and end with -> END on its own line.',
    'Chapter knots group scenes and cascade LOCATION, DAY, MOOD, MUSIC to children.',
    '',
    '## Examples of CORRECT Ink',
    '',
    '```ink',
    '=== tavern ===',
    '# TYPE: decision',
    '# CHARACTER: Bard',
    '',
    '"Care for a song, traveler?" the bard asks.',
    '',
    '* [Approach the bard] -> talk_to_bard',
    '* [Investigate the figure] -> hooded_figure',
    '* [Order a drink] -> observe_tavern',
    '```',
    '',
    '```ink',
    '=== gate_check ===',
    '# TYPE: gate',
    '',
    '{ has_key:',
    '    The door opens with a click.',
    '    -> treasure_room',
    '  - else:',
    '    The door is locked. You need a key.',
    '    -> hallway',
    '}',
    '```',
    '',
    '```ink',
    '=== shop ===',
    '# TYPE: hub',
    '',
    '"Welcome!" the shopkeeper says.',
    '',
    '+ {money >= 5} [Buy potion ($5)]',
    '  ~ money = money - 5',
    '  ~ has_potion = true',
    '  "Excellent choice!"',
    '  -> shop',
    '+ [Leave] -> town_square',
    '```',
    '',
    '## CRITICAL RULES \u2014 Your code MUST follow these',
    '',
    '1. ALL variables must be declared with VAR at file top before any knot.',
    '2. Never use ~ at file top or VAR inside a knot.',
    '3. Never put ~ inside single-line { } conditionals.',
    '4. Use + (sticky) choices in any knot that can be revisited.',
    '5. -> END and -> DONE must be uppercase.',
    '6. Use straight quotes " and \' only. Never curly/smart quotes.',
    '7. Always leave a blank line between tags and prose.',
    '8. Every choice must have a valid divert target that exists.',
    '9. Never put content after a -> divert on the same line.',
    '10. Wrap all Ink output in ```ink code blocks.',
    '11. The first knot MUST be named "start". After any VAR declarations, include -> start before the first === header.'
  ].join('\n');

  // ── Tone Presets ───────────────────────────────────────────

  var TONE_PRESETS = {
    noir: 'Write in a hard-boiled noir style. Use clipped sentences, world-weary narration, atmospheric descriptions of shadow and light, moral ambiguity, and a cynical but compelling voice.',
    whimsical: 'Write in a whimsical, lighthearted style. Use playful language, gentle humor, colorful imagery, and a warm, inviting tone. The world should feel magical and wonder-filled.',
    horror: 'Write in a horror style. Build dread through atmosphere, not gore. Use unsettling details, unreliable perceptions, creeping tension, and moments of genuine terror. Leave things to the imagination.',
    literary: 'Write in a literary fiction style. Focus on nuanced character interiority, precise imagery, layered metaphor, and prose that rewards re-reading. Prioritize emotional truth over plot mechanics.',
    gothic: 'Write in a gothic style. Emphasize brooding atmosphere, decaying grandeur, dark secrets, psychological intensity, and the tension between beauty and horror.',
    minimalist: 'Write in a minimalist style. Use short, declarative sentences. Let subtext do the heavy lifting. Every word must earn its place. Omit needless description.',
    pulp: 'Write in a pulpy adventure style. Use vivid action, bold characters, snappy dialogue, cliffhangers, and a breakneck pace. Prioritize excitement over subtlety.',
    fairy_tale: 'Write in a fairy tale style. Use "once upon a time" conventions, archetypal characters, moral lessons, magical transformations, and a storytelling voice that speaks directly to the reader.'
  };

  // ── Character Dialogue Samples ─────────────────────────────

  function getCharacterDialogueSamples(characterName) {
    var editor = window.editor;
    if (!editor || !editor.state || !editor.state.parsedData || !characterName) return '';
    var knots = editor.state.parsedData.knots;
    var samples = [];

    for (var kn in knots) {
      var knot = knots[kn];
      var tags = knot.tags || [];
      var hasCharTag = false;
      for (var t = 0; t < tags.length; t++) {
        if (tags[t].toUpperCase().indexOf('CHARACTER:') === 0) {
          var charVal = tags[t].substring(10).trim();
          if (charVal.toLowerCase() === characterName.toLowerCase()) {
            hasCharTag = true;
            break;
          }
        }
      }
      if (!hasCharTag) continue;

      var content = Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || '');
      var dialogueLines = content.match(/"[^"]{5,}"/g);
      if (dialogueLines && dialogueLines.length > 0) {
        samples.push('From ' + kn + ': ' + dialogueLines.slice(0, 3).join(' | '));
      }
      if (samples.length >= 3) break;
    }

    return samples.length > 0
      ? 'Existing dialogue samples for ' + characterName + ':\n' + samples.join('\n')
      : '';
  }

  // ── External Prompt Helpers ─────────────────────────────────

  var _loader = null;

  function getLoader() {
    if (!_loader && window.aiPromptLoader) _loader = window.aiPromptLoader;
    return _loader;
  }

  /**
   * Try to build a prompt from an external template file.
   * Returns the rendered string, or null if template not loaded.
   */
  function tryExternalPrompt(commandId, vars, variant) {
    var loader = getLoader();
    if (!loader || !loader.isLoaded()) return null;
    var tmpl = loader.getTemplate(commandId, variant);
    if (!tmpl) return null;
    return loader.renderTemplate(tmpl, vars);
  }

  // ── System Prompt Builder ──────────────────────────────────

  function buildSystemPrompt(settings) {
    // Check for externally-loaded ink reference and tones
    var loader = getLoader();
    var inkRef = (loader && loader.getInkReference()) || INK_REFERENCE;
    var tones = (loader && loader.getTones()) || TONE_PRESETS;

    // Base prompt ALWAYS included — Ink syntax rules are non-negotiable
    var prompt = inkRef;

    // User's custom system prompt is ADDITIONAL context, not a replacement
    if (settings && settings.systemPrompt) {
      prompt += '\n\n--- Custom Instructions ---\n' + settings.systemPrompt;
    }

    if (settings && settings.tonePreset && tones[settings.tonePreset]) {
      prompt += '\n\n--- Writing Style ---\n' + tones[settings.tonePreset];
    }
    if (settings && settings.customSystemPrompt) {
      prompt += '\n\n--- Additional Instructions ---\n' + settings.customSystemPrompt;
    }
    return prompt;
  }

  // ── Structural Context Helpers ─────────────────────────────

  function appendStructuralContext(prompt, ctx) {
    // Append entry point so AI knows which knot is the story's starting point
    if (ctx.startKnot) {
      prompt += '\n\nEntry point: ' + ctx.startKnot;
    }
    // Append knot names so AI knows valid divert targets
    if (ctx.allKnotNames && ctx.allKnotNames.length > 0) {
      prompt += '\nExisting scenes in story: ' + ctx.allKnotNames.join(', ') + '.';
      prompt += '\nOnly divert to these existing scenes, END, DONE, or new scenes you define in your response.';
    }
    // Append compact VAR list so AI knows existing variables
    if (ctx.compactVarList) {
      prompt += '\nDeclared variables: ' + ctx.compactVarList + '.';
      prompt += '\nDo NOT re-declare these with VAR. Use ~ to modify them.';
    }
    return prompt;
  }

  function getProductionContext(ctx) {
    if (window.aiProductionContext && window.aiProductionContext.buildMarkdown) {
      return window.aiProductionContext.buildMarkdown(ctx);
    }
    return '--- TellStory Production Diagnostics ---\nProduction diagnostics are unavailable in this session.';
  }

  // ── Command Registry ──────────────────────────────────────
  // Each command defines: label, icon, slug (for /commands),
  // mode, requirements, outputMode, and a buildPrompt function.
  //
  // buildPrompt receives a ctx object assembled by the orchestrator:
  //   ctx.knotName, ctx.knotSource, ctx.knotCtx,
  //   ctx.storyOverview, ctx.validationContext, ctx.variableContext,
  //   ctx.allKnotNames, ctx.allKnots, ctx.issueMessage,
  //   ctx.wordCountTarget, ctx.outline, ctx.wizardState,
  //   ctx.refinePreviousInk, ctx.refinement,
  //   ctx.compileErrors, ctx.inkCode,
  //   ctx.danglingTargets, ctx.typeHint,
  //   ctx.varDecls, ctx.knotSummary,
  //   ctx.lastContinuityResult

  // ── Command Categories ─────────────────────────────────────
  var COMMAND_CATEGORIES = {
    create:    { label: 'Create',    order: 1 },
    write:     { label: 'Write',     order: 2 },
    edit:      { label: 'Edit',      order: 3 },
    structure: { label: 'Structure', order: 4 },
    production:{ label: 'Production',order: 5 }
  };

  var COMMANDS = {
    generate_story: {
      label: 'Generate Story',
      icon: '\u2728',
      slug: '/generate',
      category: 'create',
      mode: 'action',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('generate_story', ctx);
        if (ext) return ext;
        return 'Generate a complete interactive fiction story in Ink format based on a premise I will describe. The first knot MUST be named "start" with # TYPE: intro. After any VAR declarations, include -> start before the first === header. Include multiple knots with choices, at least 2 endings, and proper Ink syntax with TYPE tags.';
      },
      suggestWhen: function (state) {
        return state.knotCount === 0 ? 1.0 : 0.1;
      }
    },

    expand_scene: {
      label: 'Expand Scene',
      icon: '\uD83D\uDD0D',
      slug: '/expand',
      category: 'write',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var variant = ctx.selectedText ? 'selection' : null;
        var ext = tryExternalPrompt('expand_scene', ctx, variant);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt;
        if (ctx.selectedText) {
          prompt = 'Expand the selected text from scene "' + ctx.knotName + '" with richer detail, sensory descriptions, and atmosphere.\n\n' +
            'Selected text:\n```\n' + ctx.selectedText + '\n```\n\n' +
            'Full scene for context:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
            'Rules:\n' +
            '- Return the COMPLETE scene with the selected portion expanded.\n' +
            '- Keep ALL existing choices, diverts, tags, and variables exactly as they are.\n' +
            '- Only expand the selected text \u2014 leave everything else exactly as-is.\n' +
            '- Return the complete knot in a ```ink code block.';
        } else {
          prompt = 'Expand the scene "' + ctx.knotName + '" with richer detail, sensory descriptions, and atmosphere.\n\n' +
            'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
            'Rules:\n' +
            '- Keep ALL existing choices, diverts, tags, and variables exactly as they are.\n' +
            '- Add prose BEFORE the choices \u2014 do not change the choices themselves.\n' +
            '- Maintain the same === header and # TYPE tag.\n' +
            '- Return the complete expanded knot in a ```ink code block.';
        }
        if (ctx.wordCountTarget) {
          prompt += '\n- Target approximately ' + ctx.wordCountTarget + ' words of prose.';
        }
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        if (state.wordCount < 20) return 0.8;
        if (state.wordCount < 50) return 0.4;
        return 0;
      }
    },

    add_choices: {
      label: 'Add Choices',
      icon: '\u2194\uFE0F',
      slug: '/choices',
      category: 'create',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('add_choices', ctx);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Add 2-3 meaningful choices to scene "' + ctx.knotName + '". Each new choice must lead to a new knot.\n\n' +
          'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          'Example output format:\n```ink\n=== ' + ctx.knotName + ' ===\n# TYPE: decision\n[existing prose preserved]\n* [Existing choice] -> existing_target\n* [New choice one] -> new_scene_a\n* [New choice two] -> new_scene_b\n\n=== new_scene_a ===\n# TYPE: plot\n[2-3 lines of prose]\n* [Choice] -> next\n\n=== new_scene_b ===\n# TYPE: plot\n[2-3 lines of prose]\n* [Choice] -> next\n```\n\n' +
          'Rules:\n' +
          '- Preserve ALL existing prose, choices, and tags in "' + ctx.knotName + '".\n' +
          '- Add new choices AFTER existing ones.\n' +
          '- Each new target knot must have a # TYPE tag, prose, and at least one exit.\n' +
          '- Use snake_case for new knot names.';
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        if (!state.hasExit) return 0.9;
        if (state.choiceCount < 2) return 0.5;
        return 0;
      }
    },

    write_dialogue: {
      label: 'Write Dialogue',
      icon: '\uD83D\uDCAC',
      slug: '/dialogue',
      category: 'write',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        // Gather character dialogue samples for template or inline use
        var charSamplesText = '';
        if (ctx.knotCtx) {
          var knot = ctx.allKnots && ctx.allKnots[ctx.knotName];
          if (knot) {
            var tags = knot.tags || [];
            var charSamples = [];
            for (var t = 0; t < tags.length; t++) {
              if (tags[t].toUpperCase().indexOf('CHARACTER:') === 0) {
                var charName = tags[t].substring(10).trim();
                var samples = getCharacterDialogueSamples(charName);
                if (samples) charSamples.push(samples);
              }
            }
            if (charSamples.length > 0) charSamplesText = charSamples.join('\n\n');
          }
        }

        var vars = { knotName: ctx.knotName, knotSource: ctx.knotSource, characterSamples: charSamplesText };
        var ext = tryExternalPrompt('write_dialogue', vars);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Write a dialogue scene for "' + ctx.knotName + '" between the characters present.\n\n' +
          'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          'Example dialogue in Ink:\n```ink\n=== talk_to_guard ===\n# TYPE: character\n# CHARACTER: Guard\n\n"Halt! State your business," the guard demands.\n\n* ["I\'m here to see the mayor."] -> mayor_visit\n* ["Just passing through."] -> pass_through\n* { has_letter } ["I have a letter for the captain."] -> deliver_letter\n```\n\n' +
          'Rules:\n' +
          '- Use quoted text for spoken dialogue.\n' +
          '- Choices should represent different dialogue responses.\n' +
          '- Include # CHARACTER tags for speakers.\n' +
          '- Each choice should lead to a meaningful different outcome.';

        if (charSamplesText) {
          prompt += '\n\n' + charSamplesText +
            '\n\nMaintain each character\'s established voice and speech patterns.';
        }
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.choiceCount > 0 ? 0.3 : 0;
      }
    },

    improve: {
      label: 'Improve',
      icon: '\u2B06\uFE0F',
      slug: '/improve',
      category: 'edit',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var variant = ctx.selectedText ? 'selection' : null;
        var ext = tryExternalPrompt('improve', ctx, variant);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt;
        if (ctx.selectedText) {
          prompt = 'Improve ONLY the selected text from scene "' + ctx.knotName + '". Enhance descriptions and tighten prose.\n\n' +
            'Selected text:\n```\n' + ctx.selectedText + '\n```\n\n' +
            'Full scene for context:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
            'Rules:\n' +
            '- Return the COMPLETE scene with the selected portion improved.\n' +
            '- Keep ALL structure: choices, diverts, variables, tags.\n' +
            '- Only improve the selected text \u2014 leave everything else exactly as-is.\n' +
            '- Return the complete knot in a ```ink code block.';
        } else {
          prompt = 'Improve the writing quality of scene "' + ctx.knotName + '". Enhance descriptions and tighten prose.\n\n' +
            'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
            'Rules:\n' +
            '- Keep the SAME structure: same choices, same diverts, same variables, same tags.\n' +
            '- Only improve the PROSE \u2014 better word choices, clearer imagery, tighter sentences.\n' +
            '- Do NOT add or remove choices, diverts, or knots.\n' +
            '- Return the complete improved knot in a ```ink code block.';
        }
        if (ctx.wordCountTarget) {
          prompt += '\n- Target approximately ' + ctx.wordCountTarget + ' words of prose.';
        }
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.wordCount > 30 ? 0.3 : 0;
      }
    },

    continue_story: {
      label: 'Continue',
      icon: '\u27A1\uFE0F',
      slug: '/continue',
      category: 'write',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('continue_story', ctx);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Continue the story from scene "' + ctx.knotName + '".\n\n' +
          'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          'EXAMPLE \u2014 if the current scene is:\n```ink\n=== the_cave ===\n# TYPE: plot\nYou step into the dark cave. Water drips from the ceiling.\n```\n\n' +
          'Then your response should be:\n```ink\n=== the_cave ===\n# TYPE: plot\nYou step into the dark cave. Water drips from the ceiling.\n\n* [Go deeper] -> cave_depths\n* [Turn back] -> cave_exit\n\n' +
          '=== cave_depths ===\n# TYPE: exploration\nThe passage narrows as you push forward. Strange glowing mushrooms line the walls, casting an eerie blue light across the damp stone. You hear something moving ahead in the darkness \u2014 a low, rhythmic scraping sound that echoes off the walls.\n\n* [Investigate the sound] -> cave_exit\n* [Hide behind a rock] -> cave_exit\n\n' +
          '=== cave_exit ===\n# TYPE: plot\nYou emerge from the cave into blinding daylight. The forest stretches before you, alive with birdsong. Whatever was in that cave, you left it behind \u2014 but the memory of those glowing walls lingers.\n\n-> END\n```\n\n' +
          'NOW DO THE SAME FOR "' + ctx.knotName + '". Return a single ```ink code block with exactly 3 knots:\n\n' +
          '1. "' + ctx.knotName + '" \u2014 the SAME knot with its ORIGINAL prose preserved, plus new choices added at the end.\n' +
          '2. A middle scene \u2014 3-4 lines of prose, 2 choices pointing to the third knot or an existing scene.\n' +
          '3. A final scene \u2014 3-4 lines of prose, ending with -> END.\n\n' +
          'RULES:\n' +
          '- Preserve the EXACT original prose in "' + ctx.knotName + '". Do NOT rewrite it.\n' +
          '- Do NOT create a "start" knot. "' + ctx.knotName + '" is the entry point.\n' +
          '- Every -> target must point to a === knot === you define or END. No exceptions.\n' +
          '- Exactly 3 knots total.';
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.hasExit ? 0.4 : 0;
      }
    },

    summarize: {
      label: 'Summarize',
      icon: '\uD83D\uDCCB',
      slug: '/summarize',
      category: 'structure',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'text',
      maxRetries: 0,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('summarize', ctx);
        if (ext) return ext;
        return 'Summarize scene "' + ctx.knotName + '" and explain how it connects to the broader story.\n\nCurrent content:\n```ink\n' + ctx.knotSource + '\n```';
      },
      suggestWhen: function () { return 0.1; }
    },

    fix_issues: {
      label: 'Fix Errors',
      icon: '\uD83D\uDD27',
      slug: '/fix',
      category: 'edit',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var existingKnotsList = ctx.allKnotNames.length > 0 ? ctx.allKnotNames.join(', ') : '';
        var vars = { knotName: ctx.knotName, knotSource: ctx.knotSource, validationContext: ctx.validationContext || 'No specific issues detected.', existingKnotsList: existingKnotsList };
        var ext = tryExternalPrompt('fix_issues', vars);
        if (ext) return ext;

        var issues = ctx.validationContext || 'No specific issues detected.';
        return 'Fix the validation issues in scene "' + ctx.knotName + '".\n\n' +
          'Issues:\n' + issues + '\n\n' +
          'Current source:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          (ctx.allKnotNames.length > 0 ? 'Existing knots in story: ' + ctx.allKnotNames.join(', ') + '\n\n' : '') +
          'Example fix for "broken divert to nonexistent knot":\n' +
          'Before: * [Go to market] -> market_square  (market_square doesn\'t exist)\n' +
          'Fix A: Change to existing knot: * [Go to market] -> town_center\n' +
          'Fix B: Create it:\n```ink\n=== market_square ===\n# TYPE: hub\nThe market is bustling.\n* [Return] -> town_center\n```\n\n' +
          'Rules:\n' +
          '1. Return ONLY ```ink code \u2014 no explanation.\n' +
          '2. Make MINIMUM changes to fix the listed issues.\n' +
          '3. Preserve all existing prose, choices, tags, and variables.\n' +
          '4. For missing targets, prefer redirecting to an existing knot.\n' +
          '5. If creating a new knot, keep it minimal.';
      },
      suggestWhen: function (state) {
        return state.knotErrors > 0 ? 1.0 : 0;
      }
    },

    check_continuity: {
      label: 'Check Continuity',
      icon: '\uD83D\uDD0E',
      slug: '/continuity',
      category: 'structure',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      maxRetries: 0,
      buildPrompt: function (ctx) {
        var vars = { storyGraphMap: ctx.storyGraphMap || '', variableContext: ctx.variableContext || '' };
        var ext = tryExternalPrompt('check_continuity', vars);
        if (ext) return ext;

        // Use the story graph map — compact and precise
        var graphMap = ctx.storyGraphMap || '';

        return 'Analyze this story graph for STRUCTURAL issues.\n\n' +
          'STORY GRAPH (each line: knot_name [type] \u2192 targets):\n' +
          graphMap + '\n\n' +
          (ctx.variableContext ? 'Variables:\n' + ctx.variableContext + '\n\n' : '') +
          'RULES \u2014 Read the graph above carefully. The \u2192 arrows show ALL connections.\n\n' +
          'Report ONLY these issues (if any exist):\n' +
          '1. UNREACHABLE: A knot that NO other knot points to (check every \u2192 arrow in the graph \u2014 if any knot targets it, it IS reachable)\n' +
          '2. DEAD END: A non-ending knot with zero \u2192 targets (no arrows leaving it). Knots WITH targets are NOT dead ends.\n' +
          '3. BROKEN DIVERT: A \u2192 target that does not appear as a knot name in the graph\n\n' +
          'CRITICAL: Before reporting a knot as "unreachable", search EVERY line of the graph for its name after a \u2192 arrow. If ANY line targets it, do NOT report it.\n' +
          'CRITICAL: Before reporting a knot as a "dead end", check if it has \u2192 targets. If it does, it is NOT a dead end.\n\n' +
          'If no issues exist, respond: "No continuity issues found."\n' +
          'If issues exist: one bullet per issue \u2014 "- [knot_name]: description"\n' +
          'No code blocks, no fixes, no headers. Under 5 lines total.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 3 ? 0.3 : 0;
      }
    },

    fix_continuity: {
      label: 'Fix Continuity',
      icon: '\u2699\uFE0F',
      slug: '/fix-continuity',
      category: 'structure',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        if (!ctx.lastContinuityResult) return null;

        // Get full source for only the knots mentioned in the issues
        var mentionedSources = [];
        var allKnots = ctx.allKnots || {};
        var names = ctx.allKnotNames || [];
        for (var i = 0; i < names.length; i++) {
          if (ctx.lastContinuityResult.indexOf(names[i]) !== -1) {
            var knot = allKnots[names[i]];
            if (knot && knot.rawSource) mentionedSources.push(knot.rawSource);
          }
        }

        // Build full story structure
        var allKnotsList = names.map(function (n) {
          var k = allKnots[n];
          if (!k) return n;
          var targets = (k.choices || []).map(function (c) { return c.target; }).filter(Boolean);
          var divs = (k.diverts || []).filter(function (d) { return d !== 'END'; });
          var exits = targets.concat(divs);
          return n + ' [' + (k.type || '?') + ']' + (exits.length > 0 ? ' -> ' + exits.join(', ') : '') +
            ((k.diverts || []).indexOf('END') > -1 ? ' -> END' : '');
        }).join('\n');

        var vars = { lastContinuityResult: ctx.lastContinuityResult, allKnotsList: allKnotsList, mentionedSources: mentionedSources.join('\n\n') };
        var ext = tryExternalPrompt('fix_continuity', vars);
        if (ext) return ext;

        return 'Fix ONLY the specific continuity issues listed below. Do not change anything else.\n\n' +
          'ISSUES TO FIX:\n' + ctx.lastContinuityResult + '\n\n' +
          'FULL STORY STRUCTURE (do not modify knots not listed in issues):\n' + allKnotsList + '\n\n' +
          (mentionedSources.length > 0
            ? 'CURRENT SOURCE for affected knots:\n```ink\n' + mentionedSources.join('\n\n') + '\n```\n\n'
            : '') +
          'STRICT RULES:\n' +
          '1. Output corrected Ink code ONLY for knots explicitly named in the issues list.\n' +
          '2. Do NOT output knots that are not broken \u2014 they must remain exactly as they are.\n' +
          '3. Do NOT remove any existing endings (knots with -> END). Endings are intentional.\n' +
          '4. Do NOT remove any existing choices or diverts unless the issue specifically requires it.\n' +
          '5. Every non-ending knot MUST have at least one exit (choice or divert). Do NOT create dead ends.\n' +
          '6. If a fix requires adding a new target knot, include its full definition.\n' +
          '7. Preserve all existing content, prose, tags, and variables in affected knots.\n' +
          '8. Only make the MINIMUM change needed to resolve each listed issue.\n' +
          '9. Wrap output in ```ink code blocks.';
      },
      suggestWhen: function (state) {
        return state.hasContinuityResult ? 0.5 : 0;
      }
    },

    // ── Story production assistant commands ─────────────────

    production_review: {
      label: 'Production Review',
      icon: '\uD83C\uDFAC',
      slug: '/production-review',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.3,
      buildPrompt: function (ctx) {
        return 'Act as a story production lead reviewing a TellStory project for a simple game or visual novel export.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Return a concise production review with these exact sections:\n' +
          '1. Story Health\n' +
          '2. Choice Quality\n' +
          '3. Continuity Risks\n' +
          '4. Visual Staging\n' +
          '5. Asset Gaps\n' +
          '6. Export Readiness\n' +
          '7. Recommended Next Steps\n\n' +
          'Be practical and specific. Do not rewrite Ink. Prioritize fixes that help this become playable.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 3 ? 0.35 : 0.15;
      }
    },

    scene_doctor: {
      label: 'Scene Doctor',
      icon: '\uD83E\uDE7A',
      slug: '/scene-doctor',
      category: 'production',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.35,
      buildPrompt: function (ctx) {
        return 'Review the selected TellStory scene as a playable visual-novel/game beat.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Focus only on the selected scene. Cover pacing, player clarity, choice intent, required visuals/audio, missing metadata, and what should be staged in Designer. Give short actionable bullets. Do not output Ink unless you are showing a tiny example line.';
      },
      suggestWhen: function (state) {
        return state.hasKnot ? 0.28 : 0;
      }
    },

    character_generate_worksheet: {
      label: 'Character Worksheet',
      icon: '\uD83D\uDCDD',
      slug: '/character-worksheet',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.35,
      buildPrompt: function (ctx) {
        return 'Act as a casting director and story editor. Build or improve a living character worksheet for the active TellStory character.\n\n' +
          (ctx.activeCharacterWorksheet || ctx.characterWorksheetContext || 'No saved worksheet exists yet.') + '\n\n' +
          'Story evidence:\n' + getProductionContext(ctx) + '\n\n' +
          'Return concise sections: Identity, Roles, Wants/Fears, Voice Rules, Visual Identity, Secrets/Reveals, Continuity Rules, Asset Needs, and Image Prompt Anchors. Separate confirmed story evidence from suggested additions. Do not output Ink.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 1 ? 0.18 : 0;
      }
    },

    character_wizard_brief: {
      label: 'Character Wizard Brief',
      icon: '\u2728',
      slug: '/character-wizard',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.45,
      buildPrompt: function (ctx) {
        return 'Act as a character development partner for an interactive fiction writer. Expand the active Character Studio wizard idea into a practical living worksheet draft.\n\n' +
          (ctx.activeCharacterWorksheet || 'No worksheet has been saved yet. Use the visible wizard fields and current project tone if available.') + '\n\n' +
          'Return concise sections: Core Spark, Story Function, Narrative Role, Gameplay Role, Want/Fear, Voice Rules, Visual Anchor, Reuse Notes, Asset Checklist, Portrait Prompt, Full-Body Prompt, Expression Sheet Prompt, and Negative Prompt. Keep canon clearly separate from optional suggestions.';
      },
      suggestWhen: function () {
        return 0;
      }
    },

    character_template_expand: {
      label: 'Expand Character Template',
      icon: '\uD83E\uDDE9',
      slug: '/character-template',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.4,
      buildPrompt: function (ctx) {
        return 'Turn the active Character Studio template into a reusable archetype that writers can adapt across stories.\n\n' +
          (ctx.activeCharacterWorksheet || 'No active template context is available.') + '\n\n' +
          'Return: Template Promise, Best Genres, Role Variations, Changeable Details, Locked Identity Cues, Relationship Hooks, Voice Knobs, Visual Knobs, Reuse Warnings, and three variant seeds. Do not write story prose.';
      },
      suggestWhen: function () {
        return 0;
      }
    },

    character_variant: {
      label: 'Character Variant',
      icon: '\uD83D\uDD01',
      slug: '/character-variant',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.42,
      buildPrompt: function (ctx) {
        return 'Create useful variants of the active Character Studio character while preserving the strongest reusable identity cues.\n\n' +
          (ctx.activeCharacterWorksheet || 'No active character worksheet is available.') + '\n\n' +
          'Return three variants. For each include: Variant Name, Changed Premise, Preserved Core, Role Shift, Voice Shift, Visual Shift, Prompt Additions, Negative Prompt Additions, and what kind of story this variant fits best.';
      },
      suggestWhen: function () {
        return 0;
      }
    },

    character_voice: {
      label: 'Character Voice',
      icon: '\uD83D\uDDE3',
      slug: '/character-voice',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.3,
      buildPrompt: function (ctx) {
        return 'Extract practical voice rules for the active character. Use worksheet context and story evidence.\n\n' +
          (ctx.activeCharacterWorksheet || ctx.characterWorksheetContext || '') + '\n\n' +
          'Return: Voice Summary, Speech Patterns, Words/Phrases They Use, Things They Avoid Saying, 5 Sample Lines, 3 Anti-Examples, and Continuity Notes. Do not rewrite the whole story.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 1 ? 0.12 : 0;
      }
    },

    character_visual_prompt: {
      label: 'Character Visual Prompt',
      icon: '\uD83C\uDFA8',
      slug: '/character-visual',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.35,
      buildPrompt: function (ctx) {
        return 'Create production-ready external image generation prompts for the active character.\n\n' +
          (ctx.activeCharacterWorksheet || ctx.characterWorksheetContext || '') + '\n\n' +
          'Return these exact sections: Canonical Identity Prompt, Visual Novel Portrait Prompt, Full-Body Sprite Prompt, Expression Sheet Prompt, Negative Prompt, and Locked Visual Details. Keep identity separate from art style where possible.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 1 ? 0.12 : 0;
      }
    },

    character_consistency: {
      label: 'Character Consistency',
      icon: '\uD83E\uDDED',
      slug: '/character-consistency',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.25,
      buildPrompt: function (ctx) {
        return 'Review the active character for worksheet/story consistency.\n\n' +
          (ctx.activeCharacterWorksheet || ctx.characterWorksheetContext || '') + '\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Return: Confirmed Strengths, Contradictions, Missing Canon, Spoiler/Reveals Risks, Role Gaps, Asset/Prompt Gaps, and Suggested Worksheet Updates. Do not silently change canon.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 3 ? 0.12 : 0;
      }
    },

    choice_review: {
      label: 'Choice Review',
      icon: '\uD83D\uDD00',
      slug: '/choice-review',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.25,
      buildPrompt: function (ctx) {
        return 'Audit this TellStory project for player choice quality.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Look for thin choices, fake choices, choice overload, missing exits, unclear consequences, repeated labels, and places where a game/visual novel would benefit from better branching. Return prioritized bullets with scene names when available.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 3 ? 0.25 : 0;
      }
    },

    continuity_guard: {
      label: 'Continuity Check',
      icon: '\uD83E\uDDED',
      slug: '/continuity-check',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.2,
      buildPrompt: function (ctx) {
        return 'Review this TellStory project for narrative and production continuity.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Check structure, metadata inheritance, character/location/mood consistency, scene-to-scene flow, and visual/audio continuity. Separate hard blockers from polish issues. Do not provide broad writing advice unless it connects to continuity.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 4 ? 0.22 : 0;
      }
    },

    asset_gap_review: {
      label: 'Asset Gaps',
      icon: '\uD83D\uDDBC',
      slug: '/asset-gaps',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.25,
      buildPrompt: function (ctx) {
        return 'Review this TellStory project for visual, audio, and AssetLibrary gaps.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Suggest what backgrounds, characters, props, music, and sound effects should be searched for or created. Call out missing scene metadata that would improve AssetLibrary search. Mention linked, remote-only, missing, or pending-sync assets when present.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 2 ? 0.2 : 0;
      }
    },

    export_readiness_ai: {
      label: 'Export Readiness',
      icon: '\uD83D\uDE80',
      slug: '/export-readiness',
      category: 'production',
      mode: 'action',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'text',
      pipelineKind: 'production',
      maxRetries: 0,
      temperature: 0.2,
      buildPrompt: function (ctx) {
        return 'Assess this TellStory project for export readiness as a playable visual novel/game prototype.\n\n' +
          getProductionContext(ctx) + '\n\n' +
          'Return: Blockers, Warnings, Nice-to-have polish, and a 5-step release checklist. Include linked AssetLibrary risks and missing Designer scenes if present. Keep it practical for someone about to export and test.';
      },
      suggestWhen: function (state) {
        return state.knotCount >= 3 ? 0.18 : 0;
      }
    },

    // ── Fix commands (from inspector/output panel) ──────────

    fix_issue: {
      label: 'Fix Issue',
      icon: '\uD83D\uDD27',
      slug: null, // not user-invocable via slash
      mode: 'fix',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var existingKnotsList = ctx.allKnotNames.length > 0 ? ctx.allKnotNames.join(', ') : '';
        var vars = { knotName: ctx.knotName, knotSource: ctx.knotSource, issueMessage: ctx.issueMessage, existingKnotsList: existingKnotsList };
        var ext = tryExternalPrompt('fix_issue', vars);
        if (ext) return ext;

        return 'Fix ONLY this one issue in scene "' + ctx.knotName + '".\n\n' +
          'ISSUE: ' + ctx.issueMessage + '\n\n' +
          'CURRENT SOURCE:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          (ctx.allKnotNames.length > 0 ? 'EXISTING KNOTS IN STORY: ' + ctx.allKnotNames.join(', ') + '\n\n' : '') +
          'EXAMPLE \u2014 Fixing a broken divert:\n' +
          'Issue: Choice points to "tavern" but that scene doesn\'t exist.\n' +
          'Before:\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> tavern\n* [Go home] -> home\n```\n' +
          'After (option A \u2014 fix the divert to an existing knot):\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> town_square\n* [Go home] -> home\n```\n' +
          'After (option B \u2014 create the missing knot):\n```ink\n=== market ===\n# TYPE: plot\nYou browse the stalls.\n* [Visit the tavern] -> tavern\n* [Go home] -> home\n\n=== tavern ===\n# TYPE: hub\nThe tavern is warm and inviting.\n* [Return to market] -> market\n```\n\n' +
          'RULES:\n' +
          '1. Return ONLY the corrected ```ink code block \u2014 no explanations before or after.\n' +
          '2. Include ONLY "' + ctx.knotName + '" unless you must create a missing target knot.\n' +
          '3. Make the MINIMUM change. Keep all existing prose, choices, tags, and variables.\n' +
          '4. Do NOT rewrite, rearrange, add, or remove content beyond the fix.\n' +
          '5. If the issue is a missing target, prefer using an existing knot from the list above.\n' +
          '6. If you must create a new knot, make it minimal (TYPE tag + 1-2 lines + choices back).';
      }
    },

    fix_compile: {
      label: 'Fix Compile Error',
      icon: '\uD83D\uDD27',
      slug: null,
      mode: 'fix',
      requiresKnot: false,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var vars = { issueMessage: ctx.issueMessage, varDecls: ctx.varDecls || '', knotSummary: ctx.knotSummary || '' };
        var ext = tryExternalPrompt('fix_compile', vars);
        if (ext) return ext;

        return 'Fix this Ink compilation error in my story.\n\n' +
          'ERROR: ' + ctx.issueMessage + '\n\n' +
          (ctx.varDecls ? 'DECLARED VARIABLES:\n```\n' + ctx.varDecls + '```\n\n' : '') +
          'STORY KNOTS (summarized):\n```ink\n' + ctx.knotSummary + '```\n\n' +
          'RULES:\n' +
          '1. Identify what causes the compilation error and provide the fix.\n' +
          '2. If a variable is used but never declared, provide the VAR declaration.\n' +
          '3. If a syntax error, show the corrected line(s).\n' +
          '4. Return the fix as ```ink code blocks I can apply.\n' +
          '5. Explain briefly what was wrong and what the fix does.';
      }
    },

    // ── Refine command ──────────────────────────────────────

    refine: {
      label: 'Refine',
      icon: '\u270F\uFE0F',
      slug: null,
      mode: 'refine',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('refine', ctx);
        if (ext) return ext;
        return 'I previously generated this Ink code:\n```ink\n' + ctx.refinePreviousInk +
          '\n```\n\nPlease refine it: ' + ctx.refinement +
          '\n\nReturn the complete updated version as a single ```ink code block.';
      }
    },

    // ── Co-write command ─��──────────────────────────────────

    cowrite: {
      label: 'Co-Write',
      icon: '\u270D',
      slug: '/cowrite',
      category: 'write',
      mode: 'cowrite',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var existingNote = '';
        if (ctx.allKnotNames && ctx.allKnotNames.length > 0) {
          existingNote = '\nExisting scenes: ' + ctx.allKnotNames.join(', ') + '.';
        }
        if (ctx.compactVarList) {
          existingNote += '\nDeclared variables: ' + ctx.compactVarList + '.';
        }

        var isDangling = ctx.danglingTargets && ctx.danglingTargets.length > 0;
        var vars = {
          knotName: ctx.knotName, knotSource: ctx.knotSource,
          existingNote: existingNote, typeHint: ctx.typeHint || '',
          danglingTargets: isDangling ? ctx.danglingTargets.join(', ') : ''
        };
        var ext = tryExternalPrompt('cowrite', vars, isDangling ? 'dangling' : null);
        if (ext) return ext;

        if (isDangling) {
          // Write missing scenes for existing dangling choices
          return 'The scene "' + ctx.knotName + '" has choices pointing to scene(s) that don\'t exist yet: ' +
            ctx.danglingTargets.join(', ') + '.\n\n' +
            'Current scene:\n```ink\n' + ctx.knotSource + '\n```\n' +
            existingNote + '\n\n' +
            'Write ALL missing scenes: ' + ctx.danglingTargets.join(', ') + '.\n\n' +
            'CRITICAL RULES \u2014 read carefully:\n' +
            '- Each knot MUST use the exact name from the list above. Do NOT invent new knot names.\n' +
            '- Include # TYPE tag and prose.\n' +
            '- Every scene MUST end with -> END on its own line. Nothing after it.\n' +
            '- Do NOT add choices (* or +) to these scenes. No choices at all. Just prose and -> END.\n' +
            '- Do NOT create diverts to scenes that don\'t exist. Every -> target must be END.\n' +
            '- Do NOT modify or re-output "' + ctx.knotName + '". Only output the missing scenes.' + (ctx.typeHint || '') + '\n' +
            '- Match the tone and style of the existing story.\n' +
            '- Return ONLY the ```ink code block.';
        }

        // No dangling targets — write a new continuation scene
        return 'Continue the story from scene "' + ctx.knotName + '". Write ONE new scene.\n\n' +
          'Current scene:\n```ink\n' + ctx.knotSource + '\n```\n' +
          existingNote + '\n\n' +
          'IMPORTANT: Return TWO things in a single ```ink code block:\n' +
          '1. The UPDATED version of "' + ctx.knotName + '" with a new choice or divert added that connects to your new scene.\n' +
          '2. Exactly ONE new scene with narrative prose.\n\n' +
          'CRITICAL RULES \u2014 read carefully:\n' +
          '- Keep ALL existing content in "' + ctx.knotName + '" \u2014 only add the new choice/divert.\n' +
          '- The new scene needs === header, # TYPE tag, and narrative prose.\n' +
          '- The new scene MUST end with -> END on its own line. Nothing after it.\n' +
          '- Do NOT add choices (* or +) to the new scene. No choices at all. Just prose and -> END.\n' +
          '- Do NOT create diverts to scenes that don\'t exist. Every -> target must either be an existing scene or END.\n' +
          '- Only output TWO knots total: the updated "' + ctx.knotName + '" and ONE new knot.\n' +
          '- Use snake_case name that describes the scene.' + (ctx.typeHint || '') + '\n' +
          '- Match the tone and style of the existing story.\n' +
          '- Return ONLY the ```ink code block.';
      }
    },

    // ── Create Ending command ────────────────────────────────

    create_ending: {
      label: 'Create Ending',
      icon: '\uD83C\uDFC1',
      slug: '/ending',
      category: 'create',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('create_ending', ctx);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Create an ending scene that concludes the story branch from "' + ctx.knotName + '".\n\n' +
          'Current scene:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          'Return TWO things in a single ```ink code block:\n' +
          '1. The UPDATED version of "' + ctx.knotName + '" with a new choice or divert leading to the ending.\n' +
          '2. A NEW ending scene.\n\n' +
          'Rules:\n' +
          '- Keep ALL existing content in "' + ctx.knotName + '" \u2014 only add the new choice/divert.\n' +
          '- The ending knot needs === header, # TYPE: ending tag, and a satisfying conclusion.\n' +
          '- The ending MUST end with -> END on its own line.\n' +
          '- No choices in the ending \u2014 it is a terminal scene.\n' +
          '- Use a descriptive snake_case name like ending_victory, ending_escape, ending_betrayal.\n' +
          '- Match the tone and style of the existing story.';
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.knotCount >= 3 ? 0.3 : 0;
      }
    },

    proofread: {
      label: 'Proofread',
      icon: '\uD83D\uDD0D',
      slug: '/proofread',
      category: 'edit',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 1,
      temperature: 0.2,
      buildPrompt: function (ctx) {
        var ext = tryExternalPrompt('proofread', ctx);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Proofread scene "' + ctx.knotName + '". Fix grammar, spelling, punctuation, and awkward phrasing.\n\n' +
          'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n' +
          'Rules:\n' +
          '- ONLY fix errors and awkward wording. Do NOT rewrite or enhance the prose.\n' +
          '- Preserve the author\'s voice, style, and vocabulary choices.\n' +
          '- Keep ALL structure exactly the same: choices, diverts, variables, tags, knot headers.\n' +
          '- Do NOT add, remove, or reorder anything.\n' +
          '- If the writing is already clean, return it unchanged.\n' +
          '- Return the complete proofread knot in a ```ink code block.';
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.wordCount > 20 ? 0.2 : 0;
      }
    },

    add_character: {
      label: 'Add Character',
      icon: '\uD83D\uDC64',
      slug: '/character',
      category: 'create',
      mode: 'action',
      requiresKnot: true,
      requiresStory: true,
      outputMode: 'ink',
      maxRetries: 2,
      buildPrompt: function (ctx) {
        // Gather existing characters for context
        var existingChars = [];
        for (var i = 0; i < ctx.allKnotNames.length; i++) {
          var knot = ctx.allKnots[ctx.allKnotNames[i]];
          if (!knot) continue;
          var tags = knot.tags || [];
          for (var t = 0; t < tags.length; t++) {
            if (tags[t].toUpperCase().indexOf('CHARACTER:') === 0) {
              var name = tags[t].substring(10).trim();
              if (existingChars.indexOf(name) === -1) existingChars.push(name);
            }
          }
        }

        var vars = { knotName: ctx.knotName, knotSource: ctx.knotSource, existingCharacters: existingChars.join(', ') };
        var ext = tryExternalPrompt('add_character', vars);
        if (ext) return appendStructuralContext(ext, ctx);

        var prompt = 'Introduce a new character into scene "' + ctx.knotName + '".\n\n' +
          'Current content:\n```ink\n' + ctx.knotSource + '\n```\n\n';

        if (existingChars.length > 0) {
          prompt += 'Existing characters in this story: ' + existingChars.join(', ') + '.\n' +
            'The new character should be DIFFERENT from these.\n\n';
        }

        prompt += 'Rules:\n' +
          '- Add a # CHARACTER: NewName tag to the knot.\n' +
          '- Write the character\'s entrance naturally into the existing scene.\n' +
          '- Include dialogue that establishes their personality and role.\n' +
          '- Add at least one new choice related to interacting with this character.\n' +
          '- Keep ALL existing content, choices, and diverts \u2014 weave the character in.\n' +
          '- If the scene already has choices, add the new choice alongside them.\n' +
          '- Give the character a distinct voice and clear purpose in the scene.\n' +
          '- Return the complete updated knot in a ```ink code block.';
        return appendStructuralContext(prompt, ctx);
      },
      suggestWhen: function (state) {
        if (!state.hasKnot) return 0;
        return state.wordCount > 15 ? 0.2 : 0;
      }
    },

    // ── Wizard commands ─────────────────────────────────────

    wizard_outline: {
      label: 'Generate Outline',
      icon: '\uD83D\uDCDD',
      slug: null,
      mode: 'wizard',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'text',
      maxRetries: 0,
      buildPrompt: function (ctx) {
        var ws = ctx.wizardState;
        if (!ws || !ws.premise) return null;

        var lengthRange = ws.length === 'short' ? '5-8' : ws.length === 'long' ? '20-30' : '10-15';
        var vars = {
          premise: ws.premise,
          genres: (ws.genres && ws.genres.length > 0) ? ws.genres.join(', ') : '',
          tones: (ws.tones && ws.tones.length > 0) ? ws.tones.join(', ') : '',
          length: ws.length, lengthRange: lengthRange,
          branching: ws.branching, endings: ws.endings,
          characters: ws.characters || ''
        };
        var ext = tryExternalPrompt('wizard_outline', vars);
        if (ext) return ext;

        var parts = [
          'Generate a story outline for an interactive fiction (Ink format) story.',
          '',
          'Premise: ' + ws.premise
        ];
        if (ws.genres && ws.genres.length > 0) parts.push('Genre: ' + ws.genres.join(', '));
        if (ws.tones && ws.tones.length > 0) parts.push('Tone: ' + ws.tones.join(', '));
        var lengthRange = ws.length === 'short' ? '5-8' : ws.length === 'long' ? '20-30' : '10-15';
        parts.push('Length: ' + ws.length + ' (' + lengthRange + ' scenes)');
        parts.push('Branching: ' + ws.branching);
        parts.push('Endings: ' + ws.endings);
        if (ws.characters) parts.push('Characters:\n' + ws.characters);

        parts.push('');
        parts.push('Output the outline in this format, one knot per block:');
        parts.push('');
        parts.push('=== knot_name ===');
        parts.push('Type: plot/decision/character/hub/ending/gate/exploration/combat/intro/subplot/flashback/transition/chapter');
        parts.push('Description: Brief description of what happens in this scene.');
        parts.push('Connects to: other_knot_1, other_knot_2');
        parts.push('');
        parts.push('Rules:');
        parts.push('- The first knot MUST be named "start".');
        parts.push('- Use snake_case for all knot names (e.g., dark_alley, meet_stranger).');
        parts.push('- Every "Connects to:" must list knots that are defined elsewhere in the outline.');
        parts.push('- Include exactly ' + ws.endings + ' ending knot(s) with Type: ending.');
        parts.push('- Every non-ending knot must connect to at least one other knot.');
        parts.push('- Do NOT include Ink code, just the outline format above.');

        return parts.join('\n');
      }
    },

    wizard_generate: {
      label: 'Generate from Outline',
      icon: '\u2728',
      slug: null,
      mode: 'wizard',
      requiresKnot: false,
      requiresStory: false,
      outputMode: 'ink',
      maxRetries: 1,
      buildPrompt: function (ctx) {
        if (!ctx.outline) return null;

        var ext = tryExternalPrompt('wizard_generate', { outline: ctx.outline });
        if (ext) return ext;

        var parts = [
          'Generate a complete interactive fiction story in Ink format based on this outline.',
          '',
          'Outline:',
          ctx.outline,
          '',
          'Here is an example of CORRECT Ink syntax. Study the formatting carefully:',
          '',
          '-> start',
          '',
          '=== start ===',
          '# TYPE: decision',
          '',
          'The tavern is dimly lit. A bard plays in the corner while a hooded figure watches from the shadows.',
          '',
          '# CHARACTER: Bard',
          '"Care for a song, traveler?" the bard asks with a grin.',
          '',
          '* [Approach the bard] -> talk_to_bard',
          '* [Investigate the hooded figure] -> hooded_figure',
          '* [Order a drink and observe] -> observe_tavern',
          '',
          '=== ending_victory ===',
          '# TYPE: ending',
          '',
          'The crowd erupts in cheers. You have won.',
          '',
          '-> END',
          '',
          'CRITICAL FORMATTING RULES \u2014 violating ANY of these will break the story:',
          '',
          '1. Each === knot_name === MUST be on its own line with NOTHING else on that line.',
          '2. The line after the header MUST be: # TYPE: typename (and nothing else on that line).',
          '3. Always put a BLANK LINE after the # TYPE: tag before starting prose.',
          '4. NEVER concatenate text onto the same line as a # TYPE: tag or === header.',
          '5. Each # tag (TYPE, CHARACTER) must be on its OWN line \u2014 never combined with prose.',
          '6. Choices use EXACTLY this syntax: * [Choice text] -> target_knot',
          '7. Every scene with choices MUST have at least 2 choices using * [...] -> syntax.',
          '8. Every choice MUST divert to a knot that exists in the outline.',
          '9. Ending scenes MUST end with -> END on its own line (not a choice).',
          '10. Scenes without choices MUST end with -> next_knot on its own line.',
          '11. NEVER leave a scene without either choices or a divert at the end.',
          '12. Do NOT embed -> knot_name inside prose. Diverts go on their own line.',
          '13. Declare tracking variables at the very top with VAR name = value.',
          '14. Full stories MUST include -> start before the first === header, after any VAR declarations.',
          '',
          'Output ONLY the raw Ink source code. No markdown fences, no explanations, no commentary.'
        ];
        return parts.join('\n');
      }
    },

    // ── Internal commands (not user-facing) ─────────────────

    extract_lore: {
      label: 'Extract Lore',
      icon: '',
      slug: null,
      mode: 'internal',
      requiresKnot: false,
      requiresStory: true,
      temperature: 0.3,
      outputMode: 'text',
      maxRetries: 0,
      buildPrompt: function (ctx) {
        // Gather sample content from representative knots (intro, mid, ending)
        var samples = [];
        var intro = '', mid = '', ending = '';
        for (var i = 0; i < ctx.allKnotNames.length; i++) {
          var name = ctx.allKnotNames[i];
          var knot = ctx.allKnots[name];
          if (!knot) continue;
          var type = knot.type || 'plot';
          var src = (knot.rawSource || '').substring(0, 500);
          if (type === 'intro' && !intro) intro = src;
          else if (type === 'ending' && !ending) ending = src;
          else if (!mid && type !== 'intro' && type !== 'ending') mid = src;
        }
        if (intro) samples.push('--- Intro knot ---\n' + intro);
        if (mid) samples.push('--- Mid-story knot ---\n' + mid);
        if (ending) samples.push('--- Ending knot ---\n' + ending);

        var vars = {
          storyOverview: ctx.storyOverview || 'No overview available',
          storyGraphMap: ctx.storyGraphMap || 'No structure available',
          sampleContent: samples.join('\n\n') || 'No content available'
        };
        var ext = tryExternalPrompt('extract_lore', vars);
        if (ext) return ext;

        return 'Analyze this interactive fiction story and extract structured lore.\n\n' +
          'STORY OVERVIEW:\n' + (ctx.storyOverview || 'No overview available') + '\n\n' +
          'STORY STRUCTURE:\n' + (ctx.storyGraphMap || 'No structure available') + '\n\n' +
          'SAMPLE CONTENT:\n' + (samples.join('\n\n') || 'No content available') + '\n\n' +
          'Return your analysis in EXACTLY this format with these section headers. ' +
          'Each section should be 1-3 concise lines. Do not add extra sections.\n\n' +
          'CHARACTERS:\n(List each character with a brief description of their role and traits)\n\n' +
          'SETTING:\n(Describe the world, time period, key locations, and atmosphere)\n\n' +
          'TONE:\n(Describe the writing style, mood, and genre)\n\n' +
          'PLOT_POINTS:\n(Summarize the main story beats and narrative arc)\n\n' +
          'CONVENTIONS:\n(Note the POV, tense, structural patterns, and any Ink-specific conventions)\n\n' +
          'NOTES:\n(Any other observations about themes, motifs, or important details)';
      }
    },

    auto_fix: {
      label: 'Auto Fix',
      icon: '',
      slug: null,
      mode: 'internal',
      requiresKnot: false,
      requiresStory: false,
      temperature: 0.2,
      outputMode: 'ink',
      maxRetries: 0,
      buildPrompt: function (ctx) {
        var errorList = (ctx.compileErrors || []).map(function (e) { return '- ' + e; }).join('\n');
        var vars = { compileErrors: errorList, inkCode: ctx.inkCode || '' };
        var ext = tryExternalPrompt('auto_fix', vars);
        if (ext) return ext;

        return 'Your Ink code has compilation errors. Fix them.\n\n' +
          'ERRORS:\n' + errorList + '\n\n' +
          'YOUR CODE:\n```ink\n' + ctx.inkCode + '\n```\n\n' +
          'Return ONLY the corrected ```ink code block. No explanations.';
      }
    }
  };

  // ── Follow-up Suggestions ─────────────────────────────────
  // After a command completes, suggest logical next commands
  var FOLLOW_UPS = {
    generate_story:    ['expand_scene', 'add_choices', 'check_continuity'],
    expand_scene:      ['improve', 'add_choices', 'proofread'],
    add_choices:       ['continue_story', 'write_dialogue', 'check_continuity'],
    write_dialogue:    ['improve', 'expand_scene', 'continue_story'],
    improve:           ['proofread', 'add_choices', 'continue_story'],
    continue_story:    ['expand_scene', 'add_choices', 'check_continuity'],
    fix_issues:        ['improve', 'check_continuity'],
    check_continuity:  ['fix_continuity', 'fix_issues'],
    fix_continuity:    ['check_continuity', 'improve'],
    cowrite:           ['expand_scene', 'improve', 'add_choices'],
    create_ending:     ['improve', 'check_continuity'],
    proofread:         ['expand_scene', 'continue_story'],
    summarize:         ['expand_scene', 'improve', 'check_continuity'],
    add_character:     ['write_dialogue', 'expand_scene'],
    wizard_generate:   ['expand_scene', 'add_choices', 'check_continuity'],
    production_review: ['scene_doctor', 'asset_gap_review', 'export_readiness_ai'],
    scene_doctor:      ['choice_review', 'asset_gap_review', 'production_review'],
    choice_review:     ['continuity_guard', 'production_review'],
    continuity_guard:  ['asset_gap_review', 'export_readiness_ai'],
    asset_gap_review:  ['export_readiness_ai', 'production_review'],
    export_readiness_ai: ['asset_gap_review', 'production_review']
  };

  function getFollowUps(commandId) {
    return FOLLOW_UPS[commandId] || [];
  }

  // ── Resolve Prompt ────────────────────────────────────────

  function resolvePrompt(commandId, ctx) {
    var command = COMMANDS[commandId];
    if (!command) return null;

    // Check requirements
    if (command.requiresKnot && !ctx.knotName) return null;

    return command.buildPrompt(ctx);
  }

  // ── Query Commands ────────────────────────────────────────

  function getCommand(commandId) {
    return COMMANDS[commandId] || null;
  }

  function getAllCommands() {
    return COMMANDS;
  }

  // ── Suggest Commands ──────────────────────────────────────

  function suggestCommands(editorState) {
    if (!editorState) return ['generate_story'];

    var state = {
      knotCount: editorState.knotCount || 0,
      hasKnot: !!editorState.selectedKnot,
      wordCount: editorState.wordCount || 0,
      choiceCount: editorState.choiceCount || 0,
      hasExit: editorState.hasExit || false,
      knotErrors: editorState.knotErrors || 0,
      hasContinuityResult: editorState.hasContinuityResult || false
    };

    if (state.knotCount === 0) return ['generate_story'];
    if (!state.hasKnot) return ['production_review', 'check_continuity', 'asset_gap_review'];

    var scores = {};
    for (var id in COMMANDS) {
      if (!COMMANDS.hasOwnProperty(id)) continue;
      var cmd = COMMANDS[id];
      if (!cmd.slug) continue; // skip non-user-facing commands
      if (typeof cmd.suggestWhen === 'function') {
        var score = cmd.suggestWhen(state);
        if (score > 0) scores[id] = score;
      }
    }

    // Boost continue_story when no endings exist
    if (state.knotCount > 2 && !state.hasEnding) {
      scores['continue_story'] = Math.max(scores['continue_story'] || 0, 0.7);
    }

    var sorted = Object.keys(scores).sort(function (a, b) { return scores[b] - scores[a]; });
    return sorted.slice(0, 3);
  }

  // ── Legacy getDynamicActions ───────────────────────────────

  function getDynamicActions() {
    var editor = window.editor;
    if (!editor || !editor.state) return ['generate_story'];

    var st = editor.state;
    var hasStory = st.parsedData && st.parsedData.knots && Object.keys(st.parsedData.knots).length > 0;

    if (!hasStory) return ['generate_story'];

    var actions = [];
    var knot = st.selectedKnot && st.parsedData.knots[st.selectedKnot];

    if (knot) {
      var choiceCount = (knot.choices || []).length;
      var hasDivertEnd = (knot.diverts || []).indexOf('END') > -1;
      var wordCount = (knot.rawSource || '').split(/\s+/).length;

      if (choiceCount === 0 && !hasDivertEnd) actions.push('add_choices');
      if (wordCount < 30) actions.push('expand_scene');
      actions.push('write_dialogue');
      actions.push('improve');
      actions.push('continue_story');
      actions.push('summarize');

      if (st.validationResults) {
        var hasKnotIssues = (st.validationResults.errors || []).some(function (e) { return e.knot === st.selectedKnot; }) ||
          (st.validationResults.warnings || []).some(function (w) { return w.knot === st.selectedKnot; });
        if (hasKnotIssues) actions.push('fix_issues');
      }
    }

    var knotCount = Object.keys(st.parsedData.knots).length;
    if (knotCount >= 3) {
      actions.push('check_continuity');
    }

    actions.push('generate_story');
    return actions;
  }

  // ── Public API ─────────────────────────────────────────────

  window.aiPrompts = {
    COMMANDS: COMMANDS,
    COMMAND_CATEGORIES: COMMAND_CATEGORIES,
    INK_REFERENCE: INK_REFERENCE,
    TONE_PRESETS: TONE_PRESETS,
    buildSystemPrompt: buildSystemPrompt,
    resolvePrompt: resolvePrompt,
    getCommand: getCommand,
    getAllCommands: getAllCommands,
    suggestCommands: suggestCommands,
    getFollowUps: getFollowUps,
    getDynamicActions: getDynamicActions,
    getCharacterDialogueSamples: getCharacterDialogueSamples
  };

})();
