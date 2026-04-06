/**
 * parser.js — Ink story file parser for TellStory UI
 *
 * Parses .ink source text into a structured data model with knots,
 * variables, choices, diverts, conditionals, and metadata.
 *
 * Usage:
 *   const data = parseInk(inkSourceString);
 */

(function () {
  'use strict';

  /**
   * Parse an Ink source string into structured data.
   * @param {string} inkSource - The raw .ink file content
   * @returns {object} Parsed story data
   */
  function parseInk(inkSource) {
    var lines = inkSource.split('\n');
    var knots = {};
    var variables = {};
    var startKnot = 'start';
    var totalWords = 0;
    var totalChoices = 0;

    // --- Pass 1: Extract top-level variables and find the start divert ---
    var knotStartLines = []; // Array of { name, lineIndex }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      // Variable declarations: VAR name = value
      var varMatch = trimmed.match(/^VAR\s+(\w+)\s*=\s*(.+)$/);
      if (varMatch) {
        var varName = varMatch[1];
        var rawVal = varMatch[2].trim();
        variables[varName] = {
          initial: rawVal,
          type: inferVarType(rawVal),
          line: i + 1
        };
        continue;
      }

      // Top-level start divert: -> knot_name
      var startMatch = trimmed.match(/^->\s*(\w+)\s*$/);
      if (startMatch && Object.keys(knots).length === 0 && knotStartLines.length === 0) {
        startKnot = startMatch[1];
      }

      // Knot definitions: === name ===
      var knotMatch = trimmed.match(/^===\s*(\w+)\s*===\s*$/);
      if (knotMatch) {
        knotStartLines.push({ name: knotMatch[1], lineIndex: i });
      }
    }

    // --- Pass 2: Segment lines into knots and parse each ---
    for (var k = 0; k < knotStartLines.length; k++) {
      var knotInfo = knotStartLines[k];
      var startLine = knotInfo.lineIndex;
      var endLine = (k + 1 < knotStartLines.length) ? knotStartLines[k + 1].lineIndex : lines.length;

      var knotLines = lines.slice(startLine + 1, endLine); // exclude the === line itself
      var rawSource = lines.slice(startLine, endLine).join('\n');

      var parsed = parseKnotBody(knotLines, startLine + 1, knotInfo.name);
      parsed.name = knotInfo.name;
      parsed.line = startLine + 1; // 1-based
      parsed.rawSource = rawSource;
      knots[knotInfo.name] = parsed;
      totalChoices += parsed.choices.length;
      totalWords += countWords(rawSource);
    }

    // --- Pass 3: Extract character prefixes from CHARACTER: tags, then classify ---
    var storyCharacters = [];
    Object.keys(knots).forEach(function (kn) {
      (knots[kn].tags || []).forEach(function (tag) {
        var charMatch = tag.match(/^CHARACTER:\s*(.+)/i);
        if (charMatch) {
          var key = charMatch[1].trim().toLowerCase().split(/\s+/)[0];
          if (key && storyCharacters.indexOf(key) === -1) storyCharacters.push(key);
        }
      });
    });
    Object.keys(knots).forEach(function (kn) {
      knots[kn].type = classifyKnot(kn, knots[kn].tags, knots[kn], storyCharacters);
    });

    // ── Pass 4: Build chapter membership map ──────────────
    var _chapterMap = {};    // knotName → chapterKnotName
    var _chapterOrder = [];  // chapter knot names in source order
    var _chapterMeta = {};   // chapterName → { location, background, music, mood, day }

    // Collect chapter knots in source line order
    var allKnotNames = Object.keys(knots);
    var chapterKnots = allKnotNames.filter(function (kn) { return knots[kn].type === 'chapter'; });
    chapterKnots.sort(function (a, b) { return (knots[a].line || 0) - (knots[b].line || 0); });
    _chapterOrder = chapterKnots;

    // Cache chapter metadata
    var getMeta = window.TSCore ? window.TSCore.getKnotMeta : function () { return null; };
    chapterKnots.forEach(function (chName) {
      var chKnot = knots[chName];
      _chapterMeta[chName] = {
        title: getMeta(chKnot, 'CHAPTER') || getMeta(chKnot, 'DISPLAY_NAME') || chName,
        location: getMeta(chKnot, 'LOCATION') || null,
        background: getMeta(chKnot, 'BACKGROUND') || null,
        music: getMeta(chKnot, 'MUSIC') || null,
        mood: getMeta(chKnot, 'MOOD') || null,
        day: getMeta(chKnot, 'DAY') || null
      };
    });

    // BFS from each chapter to assign membership (first-reach wins)
    var assigned = {};
    chapterKnots.forEach(function (chName) {
      var queue = [chName];
      assigned[chName] = true;
      _chapterMap[chName] = chName;
      while (queue.length > 0) {
        var current = queue.shift();
        var kn = knots[current];
        if (!kn) continue;
        // Follow choices and diverts
        var targets = [];
        (kn.choices || []).forEach(function (c) { if (c.target) targets.push(c.target); });
        (kn.diverts || []).forEach(function (d) { targets.push(d); });
        for (var ti = 0; ti < targets.length; ti++) {
          var t = targets[ti];
          if (!assigned[t] && knots[t] && knots[t].type !== 'chapter') {
            assigned[t] = true;
            _chapterMap[t] = chName;
            queue.push(t);
          }
        }
      }
    });

    // Backwards compat: if no chapter knots but GROUP tags exist, build from GROUP
    if (chapterKnots.length === 0) {
      var groupMap = {};
      allKnotNames.forEach(function (kn) {
        var groupTag = getMeta(knots[kn], 'GROUP') || getMeta(knots[kn], 'CHAPTER');
        if (groupTag) {
          _chapterMap[kn] = groupTag;
          if (!groupMap[groupTag]) {
            groupMap[groupTag] = true;
            _chapterOrder.push(groupTag);
            _chapterMeta[groupTag] = { title: groupTag, location: null, background: null, music: null, mood: null, day: null };
          }
        }
      });
    }

    return {
      knots: knots,
      variables: variables,
      startKnot: startKnot,
      _chapterMap: _chapterMap,
      _chapterOrder: _chapterOrder,
      _chapterMeta: _chapterMeta,
      metadata: {
        totalKnots: Object.keys(knots).length,
        totalChoices: totalChoices,
        totalVariables: Object.keys(variables).length,
        totalWords: totalWords
      }
    };
  }

  /**
   * Parse the body lines of a single knot.
   */
  function parseKnotBody(bodyLines, knotStartLine, knotName) {
    var tags = [];
    var content = [];
    var choices = [];
    var diverts = [];
    var variablesSet = [];
    var variablesRead = [];
    var conditionals = [];

    // Sets to avoid duplicates
    var divertSet = {};
    var setVarSet = {};
    var readVarSet = {};

    function addDivert(target) {
      if (target && !divertSet[target]) {
        divertSet[target] = true;
        diverts.push(target);
      }
    }

    function addSetVar(v) {
      if (v && !setVarSet[v]) {
        setVarSet[v] = true;
        variablesSet.push(v);
      }
    }

    function addReadVar(v) {
      if (v && !readVarSet[v]) {
        readVarSet[v] = true;
        variablesRead.push(v);
      }
    }

    for (var i = 0; i < bodyLines.length; i++) {
      var raw = bodyLines[i];
      var trimmed = raw.trim();
      var lineNum = knotStartLine + i + 1; // 1-based, offset from knot header

      // Skip empty lines and comments
      if (trimmed === '' || trimmed.match(/^\/\//)) {
        content.push(raw);
        continue;
      }

      // Stop if we hit the next knot (shouldn't happen with our segmenting, but safety)
      if (trimmed.match(/^===\s*\w+\s*===\s*$/)) {
        break;
      }

      content.push(raw);

      // Tags: # TAG_TEXT
      var tagMatch = trimmed.match(/^#\s+(.+)$/);
      if (tagMatch) {
        tags.push(tagMatch[1].trim());
        continue;
      }

      // Variable assignment: ~ var = expression
      var assignMatch = trimmed.match(/^~\s+(\w+)\s*=\s*(.+)$/);
      if (assignMatch) {
        addSetVar(assignMatch[1]);
        // The expression may read other variables
        extractVarsFromExpression(assignMatch[2]).forEach(addReadVar);
        continue;
      }

      // Choices: * or +
      var choiceMatch = trimmed.match(/^(\*|\+)\s+(.*)$/);
      if (choiceMatch) {
        var choiceSticky = choiceMatch[1] === '+';
        var choiceRest = choiceMatch[2];
        var choice = parseChoice(choiceRest, lineNum, choiceSticky);

        // Look ahead for inline content and diverts after the choice line
        // (indented lines following a choice that end with -> target)
        if (!choice.target) {
          for (var j = i + 1; j < bodyLines.length; j++) {
            var nextTrimmed = bodyLines[j].trim();
            if (nextTrimmed === '' || nextTrimmed.match(/^\/\//)) continue;
            // If next meaningful line is indented and has a divert
            if (bodyLines[j].match(/^\s{2,}/) || bodyLines[j].match(/^\t/)) {
              var inlineDivert = nextTrimmed.match(/->\s*([\w.]+)\s*$/);
              if (inlineDivert) {
                var idt = inlineDivert[1];
                var idtDot = idt.indexOf('.');
                choice.target = idtDot > -1 ? idt.substring(0, idtDot) : idt;
                break;
              }
              // Check for variable assignments inside choice content
              var inlineAssign = nextTrimmed.match(/^~\s+(\w+)\s*=\s*(.+)$/);
              if (inlineAssign) {
                addSetVar(inlineAssign[1]);
                extractVarsFromExpression(inlineAssign[2]).forEach(addReadVar);
              }
            } else {
              break; // no longer indented
            }
          }
        }

        if (choice.target) {
          addDivert(choice.target);
        }
        if (choice.condition) {
          extractVarsFromCondition(choice.condition).forEach(addReadVar);
        }

        choices.push(choice);
        continue;
      }

      // Inline diverts (standalone): -> target or -> knot.stitch
      var inlineDivertMatch = trimmed.match(/^->\s*([\w.]+)\s*$/);
      if (inlineDivertMatch) {
        // For knot.stitch diverts, extract just the knot name for graph edges
        var divertTarget = inlineDivertMatch[1];
        var dotIdx = divertTarget.indexOf('.');
        addDivert(dotIdx > -1 ? divertTarget.substring(0, dotIdx) : divertTarget);
        continue;
      }

      // Diverts embedded in text: ... -> target
      var embeddedDiverts = trimmed.match(/->\s*([\w.]+)/g);
      if (embeddedDiverts) {
        embeddedDiverts.forEach(function (d) {
          var m = d.match(/->\s*([\w.]+)/);
          if (m) {
            var dt = m[1];
            var di = dt.indexOf('.');
            addDivert(di > -1 ? dt.substring(0, di) : dt);
          }
        });
      }

      // Conditionals: {var: text}, {not var: text}, {var > val: text}, {var == val: text}
      extractConditionalsFromLine(trimmed, lineNum, conditionals, addReadVar);
    }

    return {
      tags: tags,
      content: content,
      choices: choices,
      diverts: diverts,
      variablesSet: variablesSet,
      variablesRead: variablesRead,
      conditionals: conditionals
    };
  }

  /**
   * Parse a single choice line after the * or + marker.
   * Patterns:
   *   [text] -> target
   *   {condition} [text] -> target
   *   [text]   (no divert, look ahead)
   *   {condition} [text]
   */
  function parseChoice(rest, lineNum, sticky) {
    var condition = null;
    var text = '';
    var target = null;

    // Strip condition: {condition} before the [text]
    var condMatch = rest.match(/^\{(.+?)\}\s*(.*)/);
    if (condMatch) {
      condition = condMatch[1].trim();
      rest = condMatch[2];
    }

    // Extract choice text: [text]
    var textMatch = rest.match(/\[([^\]]*)\]/);
    if (textMatch) {
      text = textMatch[1].trim();
      rest = rest.substring(rest.indexOf(']') + 1).trim();
    } else {
      // No brackets — the whole thing is the text
      text = rest.trim();
    }

    // Extract divert target: -> target or -> knot.stitch
    var divertMatch = rest.match(/->\s*([\w.]+)/);
    if (divertMatch) {
      var dt = divertMatch[1];
      var dotIdx = dt.indexOf('.');
      target = dotIdx > -1 ? dt.substring(0, dotIdx) : dt;
    }

    return {
      text: text,
      target: target,
      condition: condition || null,
      line: lineNum,
      sticky: sticky || false
    };
  }

  /**
   * Extract variable names from an expression (right side of ~).
   * Looks for word tokens that are not numeric literals or operators.
   */
  function extractVarsFromExpression(expr) {
    var vars = [];
    // Match word tokens
    var tokens = expr.match(/\b[a-zA-Z_]\w*\b/g);
    if (tokens) {
      var keywords = { 'true': 1, 'false': 1, 'not': 1, 'and': 1, 'or': 1, 'mod': 1 };
      tokens.forEach(function (t) {
        if (!keywords[t]) {
          vars.push(t);
        }
      });
    }
    return vars;
  }

  /**
   * Extract variable names from a choice condition string.
   */
  function extractVarsFromCondition(cond) {
    return extractVarsFromExpression(cond);
  }

  /**
   * Extract conditionals from a line of text.
   * Handles {var: ...}, {not var: ...}, {var > val: ...}, {var >= val: ...},
   * {var == val: ...}, {var < val: ...}, {var && cond: ...}
   */
  function extractConditionalsFromLine(line, lineNum, conditionals, addReadVar) {
    // Match all { ... } blocks (non-greedy, handles multiple per line)
    var re = /\{([^}]+)\}/g;
    var match;
    while ((match = re.exec(line)) !== null) {
      var inner = match[1].trim();

      // Skip if it looks like a pure expression (no colon = not a conditional display)
      // But we still want to capture conditions in choice guards etc.
      // Conditionals with a colon are display conditionals: {var: text}
      // Conditionals without a colon can be inline expressions

      var colonIdx = inner.indexOf(':');
      if (colonIdx === -1) {
        // No colon — might be standalone variable reference like {credibility}
        // Not a conditional block, skip
        continue;
      }

      var condPart = inner.substring(0, colonIdx).trim();

      // {not var: text}
      var notMatch = condPart.match(/^not\s+(\w+)$/);
      if (notMatch) {
        conditionals.push({
          variable: notMatch[1],
          operator: 'not',
          value: null,
          line: lineNum
        });
        addReadVar(notMatch[1]);
        continue;
      }

      // Compound conditions: {var >= val and var2 >= val2: text} or with &&
      // Must check this BEFORE simple comparisons to avoid partial matches.
      var compoundMatch = condPart.match(/^(.+?)\s*(?:&&|\band\b)\s*(.+)$/);
      if (compoundMatch) {
        // Parse each sub-condition and add them individually
        var subParts = [compoundMatch[1].trim(), compoundMatch[2].trim()];
        subParts.forEach(function (sub) {
          var subComp = sub.match(/^(\w+)\s*(>=|<=|==|!=|>|<)\s*(.+)$/);
          if (subComp) {
            conditionals.push({
              variable: subComp[1],
              operator: subComp[2],
              value: subComp[3].trim(),
              line: lineNum
            });
            addReadVar(subComp[1]);
            extractVarsFromExpression(subComp[3]).forEach(addReadVar);
          } else {
            // Simple truthy sub-condition
            var subTruthy = sub.match(/^(\w+)$/);
            if (subTruthy) {
              conditionals.push({
                variable: subTruthy[1],
                operator: 'truthy',
                value: null,
                line: lineNum
              });
              addReadVar(subTruthy[1]);
            }
          }
        });
        continue;
      }

      // {var > val: text}, {var >= val: text}, {var < val: text}, {var == val: text}, {var != val: text}
      var compMatch = condPart.match(/^(\w+)\s*(>=|<=|==|!=|>|<)\s*(.+)$/);
      if (compMatch) {
        conditionals.push({
          variable: compMatch[1],
          operator: compMatch[2],
          value: compMatch[3].trim(),
          line: lineNum
        });
        addReadVar(compMatch[1]);
        // The value side might also contain variables
        extractVarsFromExpression(compMatch[3]).forEach(addReadVar);
        continue;
      }

      // Simple truthy: {var: text}
      var truthyMatch = condPart.match(/^(\w+)$/);
      if (truthyMatch) {
        conditionals.push({
          variable: truthyMatch[1],
          operator: 'truthy',
          value: null,
          line: lineNum
        });
        addReadVar(truthyMatch[1]);
        continue;
      }
    }
  }

  /**
   * Classify a knot by tags, name patterns, and knot data.
   * @param {string} name - Knot name
   * @param {string[]} tags - Knot tags
   * @param {object} knotData - Parsed knot data (choices, variables, conditionals)
   * @param {string[]} storyCharacters - Character keys extracted from CHARACTER: tags
   */
  function classifyKnot(name, tags, knotData, storyCharacters) {
    var allTypes = (window.TSCore && window.TSCore.ALL_KNOT_TYPES) || [];

    // 1. Explicit TYPE override tag: # TYPE: typename (accepts any word for custom types)
    for (var i = 0; i < tags.length; i++) {
      var typeMatch = tags[i].match(/^TYPE:\s*(\w+)$/i);
      if (typeMatch) {
        return typeMatch[1].toLowerCase();
      }
    }

    // 2. Chapter detection: # CHAPTER: tag or name pattern
    for (var ch = 0; ch < tags.length; ch++) {
      if (tags[ch].toUpperCase().indexOf('CHAPTER:') === 0) return 'chapter';
    }
    if (name.match(/^chapter_/) || name.match(/^ch\d+/)) return 'chapter';

    // 3. Semantic tag detection
    for (var t = 0; t < tags.length; t++) {
      var tag = tags[t];
      if (tag.match(/^ENDING:/)) return 'ending';
      if (tag === 'DECISION') return 'decision';
      if (tag === 'SUBPLOT') return 'subplot';
      if (tag === 'FLASHBACK') return 'flashback';
      if (tag === 'INTRO') return 'intro';
      if (tag === 'EXPLORATION' || tag === 'INVESTIGATION') return 'exploration';
      if (tag === 'COMBAT') return 'combat';
      if (tag === 'TRANSITION') return 'transition';
      if (tag === 'TRIGGER' || tag === 'GATE') return 'gate';
      if (tag === 'MERGE') return 'merge';
      if (tag.match(/^CHARACTER:/)) return 'character';
      if (tag === 'FACT_CHECK' || tag === 'FACT_CHECK_DONE') return 'utility';
    }

    // 3. Name-based: ending
    if (name.match(/^ending_/)) return 'ending';

    // 4. Name-based: decision
    if (name.match(/_decision/) || name.match(/_choice/)) return 'decision';

    // 5. Name-based: exploration (replaces investigation)
    if (name.match(/_investigation/) || name.match(/_explore/) || name.match(/_search/) || name.match(/_verify/) || name.match(/_evidence/)) return 'exploration';

    // 6. Name-based: combat
    if (name.match(/_combat/) || name.match(/_fight/) || name.match(/_battle/)) return 'combat';

    // 7. Name-based: subplot
    if (name.match(/_subplot/) || name.match(/_side_/)) return 'subplot';

    // 8. Name-based: intro
    if (name.match(/^intro/) || name.match(/^prologue/)) return 'intro';

    // 9. Name-based: flashback
    if (name.match(/_flashback/) || name.match(/_memory/) || name.match(/_dream/)) return 'flashback';

    // 10. Name-based: character (dynamic from story's CHARACTER: tags)
    for (var c = 0; c < storyCharacters.length; c++) {
      if (name.indexOf(storyCharacters[c] + '_') === 0) return 'character';
    }

    // 11. Name-based: transition (must precede merge since _end_continue ends with _continue)
    if (name.match(/_end_continue/)) return 'transition';

    // 12. Name-based: merge
    if (name.match(/_continue$/)) return 'merge';

    // 13. Name-based: hub
    if (name.match(/hub/) || name.match(/_desk/)) return 'hub';

    // 14. Data-based: gate (reads variables + has 2+ conditionals)
    if (knotData && (knotData.variablesRead || []).length > 0 && (knotData.conditionals || []).length >= 2) {
      return 'gate';
    }

    // 15. Default
    return 'plot';
  }

  /**
   * Infer the type of a variable from its initial value string.
   */
  function inferVarType(val) {
    if (val === 'true' || val === 'false') return 'bool';
    if (val.match(/^-?\d+(\.\d+)?$/)) return 'number';
    return 'string';
  }

  /**
   * Count words in a string (rough estimate).
   */
  function countWords(text) {
    // Strip Ink syntax markers for a cleaner word count
    var cleaned = text
      .replace(/^\/\/.*$/gm, '')       // comments
      .replace(/^#.*$/gm, '')          // tags
      .replace(/^~.*$/gm, '')          // assignments
      .replace(/^===.*===$/gm, '')     // knot headers
      .replace(/->\s*\w+/g, '')        // diverts
      .replace(/[*+]\s*\{[^}]*\}\s*/g, '') // choice conditions
      .replace(/[*+]\s*\[/g, '')       // choice markers
      .replace(/[\[\]{}]/g, '');        // brackets
    var words = cleaned.match(/\b\w+\b/g);
    return words ? words.length : 0;
  }

  // Expose globally
  if (typeof window !== 'undefined') {
    window.parseInk = parseInk;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseInk: parseInk };
  }
})();
