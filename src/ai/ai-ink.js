/* ============================================================
   TellStory AI — Ink Processing Pipeline
   Extraction, post-processing, compilation, and validation
   of AI-generated Ink code.
   ============================================================ */
(function () {
  'use strict';

  // ── Extract Ink from AI Response ───────────────────────────

  function extractInkCode(text) {
    if (!text) return null;
    // Try fenced code block (with or without "ink" language tag)
    var fenceMatch = text.match(/```(?:ink|INK)?\s*\n?([\s\S]*?)```/);
    if (fenceMatch && fenceMatch[1].trim()) return fenceMatch[1].trim();

    // Fallback: extract everything from first === header onward
    // Include any VAR declarations and top-level diverts before the first header
    var lines = text.split('\n');
    var inkLines = [];
    var inInk = false;
    var preambleLines = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!inInk && (/^\s*VAR\s+/.test(line) || /^\s*->\s*\w+/.test(line))) {
        preambleLines.push(line);
      }
      if (/===\s*\w+\s*===/.test(line)) inInk = true;
      if (inInk) inkLines.push(line);
    }
    if (inkLines.length > 0) {
      var result = preambleLines.length > 0 ? preambleLines.join('\n') + '\n\n' + inkLines.join('\n') : inkLines.join('\n');
      return result.trim();
    }

    // Last resort: check for choice syntax (* [...] ->)
    if (/\*\s*\[.*\]\s*->/.test(text)) return text.trim();

    return null;
  }

  // ── Post-process AI-generated Ink ──────────────────────────

  function ensureStartEntryDivert(source) {
    var firstHeaderMatch = source.match(/^===\s*(\w+)\s*===/m);
    if (!firstHeaderMatch) return source;

    var preamble = source.substring(0, firstHeaderMatch.index);
    var body = source.substring(firstHeaderMatch.index);
    var lines = preamble.split('\n');
    var kept = [];
    var lastVarIdx = -1;

    for (var i = 0; i < lines.length; i++) {
      if (/^\s*->\s*\w+\s*$/.test(lines[i])) continue;
      kept.push(lines[i]);
      if (/^\s*VAR\s+\w+\s*=/.test(lines[i])) lastVarIdx = kept.length - 1;
    }

    while (kept.length > 0 && kept[kept.length - 1].trim() === '') kept.pop();

    var insertIdx = lastVarIdx > -1 ? lastVarIdx + 1 : kept.length;
    while (insertIdx < kept.length && kept[insertIdx].trim() === '') insertIdx++;
    kept.splice(insertIdx, 0, '-> start');

    return kept.join('\n') + '\n\n' + body;
  }

  function postProcessInk(source, opts) {
    opts = opts || {};
    // Normalize smart/curly quotes to straight quotes
    source = source.replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"');
    source = source.replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");
    // Normalize em/en dashes to regular dashes
    source = source.replace(/[\u2013\u2014]/g, '--');

    // Remove any BOM or zero-width characters
    source = source.replace(/[\uFEFF\u200B\u200C\u200D]/g, '');

    // Fix -> end/done to -> END/DONE (case-sensitive in Ink)
    source = source.replace(/->\s*end\b/g, '-> END');
    source = source.replace(/->\s*done\b/g, '-> DONE');

    // Fix missing space before -> in choices: * [Text]-> target => * [Text] -> target
    source = source.replace(/(\])->\s*/g, '$1 -> ');

    // Collapse 3+ consecutive blank lines to 2
    source = source.replace(/\n{4,}/g, '\n\n\n');

    // Move misplaced VAR declarations from inside knots to before the first knot
    var varBlock = [];
    var bodyLines = source.split('\n');
    var insideKnot = false;
    var cleanedLines = [];
    for (var mvi = 0; mvi < bodyLines.length; mvi++) {
      var mvLine = bodyLines[mvi];
      if (/^===\s*\w+\s*===/.test(mvLine)) insideKnot = true;
      if (insideKnot && /^\s*VAR\s+\w+\s*=/.test(mvLine)) {
        varBlock.push(mvLine.trim());
      } else {
        cleanedLines.push(mvLine);
      }
    }
    if (varBlock.length > 0) {
      // Find insertion point (before first === or at top)
      var insertIdx = 0;
      for (var fi = 0; fi < cleanedLines.length; fi++) {
        if (/^===\s*\w+\s*===/.test(cleanedLines[fi])) { insertIdx = fi; break; }
        if (/^\s*VAR\s+|^\s*->/.test(cleanedLines[fi])) insertIdx = fi + 1;
      }
      for (var vbi = 0; vbi < varBlock.length; vbi++) {
        cleanedLines.splice(insertIdx + vbi, 0, varBlock[vbi]);
      }
      source = cleanedLines.join('\n');
    }

    // Auto-declare undeclared variables used in {varName} or conditionals
    // Only for full stories, not fragments (fragments inherit VARs from the story)
    if (opts.isFragment) { /* skip auto-declaration for fragments */ }
    else {
    // This catches the #1 AI error: using variables without declaring them
    var declaredVars = {};
    var varDeclRe = /^\s*VAR\s+(\w+)\s*=/gm;
    var vdm;
    while ((vdm = varDeclRe.exec(source)) !== null) { declaredVars[vdm[1]] = true; }

    // Find variables used in {varName} inline printing and { varName: ... } conditionals
    var usedVars = {};
    var inkKeywords = { 'true': 1, 'false': 1, 'not': 1, 'and': 1, 'or': 1, 'mod': 1,
      'END': 1, 'DONE': 1, 'else': 1, 'CHOICE_COUNT': 1, 'TURNS': 1, 'TURNS_SINCE': 1 };
    // Match { word } or { word: ... } or { word > ... } etc. but NOT {&...|...} or {!...|...} or {~...}
    var varUseRe = /\{\s*([a-zA-Z_]\w*)\s*(?:[><=!:]|[|}\)])/g;
    var vum;
    while ((vum = varUseRe.exec(source)) !== null) {
      var varName = vum[1];
      if (!inkKeywords[varName] && !declaredVars[varName]) {
        usedVars[varName] = true;
      }
    }
    // Also match simple { word } on its own (inline printing)
    var simplePrintRe = /\{\s*([a-zA-Z_]\w*)\s*\}/g;
    while ((vum = simplePrintRe.exec(source)) !== null) {
      var spVar = vum[1];
      if (!inkKeywords[spVar] && !declaredVars[spVar]) {
        usedVars[spVar] = true;
      }
    }
    // Also match ~ word = (mutations of undeclared vars)
    var mutRe = /^\s*~\s+(\w+)\s*=/gm;
    while ((vum = mutRe.exec(source)) !== null) {
      if (!declaredVars[vum[1]]) usedVars[vum[1]] = true;
    }

    var undeclared = Object.keys(usedVars);
    if (undeclared.length > 0) {
      var newDecls = undeclared.map(function (v) {
        // Guess type from usage context
        var stringTest = new RegExp('~\\s+' + v + '\\s*=\\s*"');
        var isString = stringTest.test(source);
        // Variable names containing name/title/text/label are likely strings
        if (!isString && /name|title|text|label|desc|message|greeting/i.test(v)) isString = true;
        return 'VAR ' + v + ' = ' + (isString ? '""' : '0');
      }).join('\n');

      // Insert before first === or at top
      var firstHeader = source.indexOf('===');
      if (firstHeader > -1) {
        source = source.substring(0, firstHeader) + newDecls + '\n\n' + source.substring(firstHeader);
      } else {
        source = newDecls + '\n\n' + source;
      }
    }
    } // end auto-declare block (skipped for fragments)

    // For full stories (not fragments): ensure first knot is named "start" and has -> start before the first knot.
    if (!opts.isFragment) {
      // If no knot named "start" exists, rename the first knot to "start"
      var hasStartKnot = /^===\s*start\s*===/m.test(source);
      if (!hasStartKnot) {
        var firstKnotMatch = source.match(/^===\s*(\w+)\s*===/m);
        if (firstKnotMatch) {
          var oldName = firstKnotMatch[1];
          // Rename the header
          source = source.replace(new RegExp('^(===\\s*)' + oldName + '(\\s*===)', 'm'), '$1start$2');
          // Update any diverts pointing to the old name
          source = source.replace(new RegExp('->\\s*' + oldName + '\\b', 'g'), '-> start');
        }
      }
      source = ensureStartEntryDivert(source);
    }

    // Ensure blank line before each === header (except the first)
    source = source.replace(/([^\n])\n(===\s*\w+\s*===)/g, '$1\n\n$2');

    // Ensure blank line before first choice in a block
    source = source.replace(/([^\n\*\+])\n(\*\s*\[)/g, '$1\n\n$2');
    source = source.replace(/([^\n\*\+])\n(\+\s*\[)/g, '$1\n\n$2');

    var lines = source.split('\n');
    var result = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // Fix: missing spaces in === header=== or ===header ===
      var badHeader = line.match(/^(===)\s*(\w+)\s*(===)\s*$/);
      if (badHeader) {
        line = '=== ' + badHeader[2] + ' ===';
      }

      // Fix: === header === concatenated with content on same line
      var headerMatch = line.match(/^(===\s*\w+\s*===)\s*(.+)$/);
      if (headerMatch) {
        result.push(headerMatch[1]);
        result.push(headerMatch[2]);
        continue;
      }

      // Fix: # TYPE: tag concatenated with prose
      var typeList = (window.TSCore && window.TSCore.ALL_KNOT_TYPES) ? window.TSCore.ALL_KNOT_TYPES.join('|') : '\\w+';
      var knownTypes = new RegExp('^(#\\s*TYPE:\\s*(?:' + typeList + '))\\s*(.+)$', 'i');
      var typeMatch = line.match(knownTypes);
      if (typeMatch) {
        result.push(typeMatch[1]);
        result.push('');
        result.push(typeMatch[2]);
        continue;
      }

      // Fix: # CHARACTER: tag concatenated with prose
      var charMatch = line.match(/^(#\s*CHARACTER:\s*[^\n]+?)\s{2,}(.+)$/);
      if (charMatch) {
        result.push(charMatch[1]);
        result.push(charMatch[2]);
        continue;
      }

      // Remove: hallucinated { echo: "..." } blocks (not valid Ink)
      if (/^\s*\{\s*echo\s*:/.test(line)) continue;

      // Remove: hallucinated { narrator: "..." } blocks
      if (/^\s*\{\s*narrator\s*:/.test(line)) continue;

      // Remove: hallucinated { sfx: "..." } or { sound: "..." } blocks
      if (/^\s*\{\s*(?:sfx|sound|music|ambient)\s*:/.test(line)) continue;

      result.push(line);
    }
    return result.join('\n');
  }

  // ── Build Compiler Scaffolding ─────────────────────────────
  // Shared helper for compileInkFragment and validateAiOutput

  function buildCompilerScaffolding(inkSource) {
    var existingKnots = {};
    var varStubs = '';
    var knotStubs = '';
    var aiDeclaredVars = {};
    var aiKnotNames = {};

    // Collect VARs declared in the AI source
    var varDeclRe = /^\s*VAR\s+(\w+)\s*=/gm;
    var vm;
    while ((vm = varDeclRe.exec(inkSource)) !== null) { aiDeclaredVars[vm[1]] = true; }

    // Collect knot names in the AI source
    var headers = inkSource.match(/^===\s*(\w+)\s*===/gm);
    if (headers) {
      for (var hi = 0; hi < headers.length; hi++) {
        var m = headers[hi].match(/^===\s*(\w+)\s*===/);
        if (m) aiKnotNames[m[1]] = true;
      }
    }

    if (window.editor && window.editor.state && window.editor.state.parsedData) {
      existingKnots = window.editor.state.parsedData.knots || {};
      var storyVars = window.editor.state.parsedData.variables || {};

      for (var sv in storyVars) {
        if (storyVars.hasOwnProperty(sv) && !aiDeclaredVars[sv]) {
          varStubs += 'VAR ' + sv + ' = ' + (storyVars[sv].initial || '0') + '\n';
        }
      }
    }

    for (var sk in existingKnots) {
      if (existingKnots.hasOwnProperty(sk) && !aiKnotNames[sk]) {
        knotStubs += '=== ' + sk + ' ===\n-> END\n';
      }
    }

    var firstKnot = inkSource.match(/^===\s*(\w+)\s*===/m);
    var entryDivert = firstKnot ? '-> ' + firstKnot[1] + '\n' : '';

    return {
      fullSource: varStubs + entryDivert + inkSource + '\n' + knotStubs,
      existingKnots: existingKnots,
      aiKnotNames: aiKnotNames,
      aiDeclaredVars: aiDeclaredVars
    };
  }

  // ── Ink Fragment Compiler ─────────��────────────────────────

  function compileInkFragment(inkSource) {
    var result = { success: true, errors: [] };
    if (!inkSource || !window.inkjs || !window.inkjs.Compiler) return result;

    var compiler;
    try {
      var scaffolding = buildCompilerScaffolding(inkSource);

      var compileErrors = [];
      var opts = new window.inkjs.CompilerOptions(null, [], false, function (msg, type) {
        if (type === 2) {
          var clean = (msg || '').replace(/^ERROR:\s*/i, '').trim();
          if (clean.length > 5) compileErrors.push(clean);
        }
      });
      compiler = new window.inkjs.Compiler(scaffolding.fullSource, opts);
      compiler.Compile();

      if (compileErrors.length > 0) {
        result.success = false;
        result.errors = compileErrors;
      }
    } catch (e) {
      result.success = false;
      if (typeof compiler !== 'undefined' && compiler) {
        var errList = compiler.errors || compiler._errors || [];
        for (var ei = 0; ei < errList.length; ei++) {
          var errStr = String(errList[ei]).replace(/^ERROR:\s*/i, '').trim();
          if (errStr.length > 5) result.errors.push(errStr);
        }
      }
      if (result.errors.length === 0) {
        var msg = (e.message || '').trim();
        if (msg && msg !== 'Compilation failed') result.errors.push(msg);
      }
    }
    return result;
  }

  // ── String Distance (Levenshtein) ──────────────────────────

  function levenshtein(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    var matrix = [];
    for (var i = 0; i <= b.length; i++) matrix[i] = [i];
    for (var j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (var i = 1; i <= b.length; i++) {
      for (var j = 1; j <= a.length; j++) {
        var cost = b.charAt(i - 1) === a.charAt(j - 1) ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[b.length][a.length];
  }

  function findClosestKnot(name, knotNames) {
    var bestDist = Infinity;
    var bestName = null;
    for (var i = 0; i < knotNames.length; i++) {
      var dist = levenshtein(name.toLowerCase(), knotNames[i].toLowerCase());
      if (dist < bestDist && dist <= 3 && dist < name.length * 0.4) {
        bestDist = dist;
        bestName = knotNames[i];
      }
    }
    return bestName;
  }

  // ── Pre-apply Validation ───────────────────────────────────

  function validateAiOutput(inkSource, targetKnotName) {
    var errors = [];
    var warnings = [];
    var lines = inkSource.split('\n');

    // 1. Check mismatched braces per knot
    var braceDepth = 0;
    var currentKnot = targetKnotName || '(unknown)';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var headerMatch = line.match(/^===\s*(\w+)\s*===/);
      if (headerMatch) {
        if (braceDepth !== 0) {
          errors.push('Mismatched braces in "' + currentKnot + '" (depth ' + braceDepth + ' at end)');
        }
        braceDepth = 0;
        currentKnot = headerMatch[1];
        continue;
      }
      if (/^\s*\/\//.test(line) || /^\s*#/.test(line)) continue;
      var cleaned = line.replace(/"[^"]*"/g, '').replace(/'[^']*'/g, '');
      for (var j = 0; j < cleaned.length; j++) {
        if (cleaned[j] === '{') braceDepth++;
        if (cleaned[j] === '}') braceDepth--;
      }
      if (braceDepth < 0) {
        errors.push('Extra closing brace in "' + currentKnot + '" at line ' + (i + 1));
        braceDepth = 0;
      }
    }
    if (braceDepth !== 0) {
      errors.push('Mismatched braces in "' + currentKnot + '" (depth ' + braceDepth + ' at end)');
    }

    // 2. Check for broken diverts
    var scaffolding = buildCompilerScaffolding(inkSource);
    var existingKnots = scaffolding.existingKnots;
    var aiKnotNames = scaffolding.aiKnotNames;
    var allKnownNames = Object.keys(existingKnots).concat(Object.keys(aiKnotNames));

    var divertPattern = /->\s*([\w.]+)/g;
    var match;
    var seenDiverts = {};
    while ((match = divertPattern.exec(inkSource)) !== null) {
      var target = match[1];
      // For knot.stitch diverts, check just the knot part
      var dotIdx = target.indexOf('.');
      if (dotIdx > -1) target = target.substring(0, dotIdx);
      if (target === 'END' || target === 'DONE') continue;
      if (seenDiverts[target]) continue;
      seenDiverts[target] = true;
      if (!existingKnots[target] && !aiKnotNames[target]) {
        var suggestion = findClosestKnot(target, allKnownNames);
        var msg = 'Divert "-> ' + target + '" points to unknown knot';
        if (suggestion) msg += ' (did you mean "' + suggestion + '"?)';
        warnings.push(msg);
      }
    }

    // 3. Check variable declarations and mutations
    var existingVars = {};
    var aiDeclaredVars = scaffolding.aiDeclaredVars;
    if (window.editor && window.editor.state && window.editor.state.parsedData &&
        window.editor.state.parsedData.variables) {
      var vars = window.editor.state.parsedData.variables;
      for (var v in vars) {
        if (vars.hasOwnProperty(v)) existingVars[v] = true;
      }
    }
    var varDeclPattern = /^\s*VAR\s+(\w+)\s*=/gm;
    while ((match = varDeclPattern.exec(inkSource)) !== null) {
      if (existingVars[match[1]]) {
        warnings.push('Duplicate VAR declaration: "' + match[1] + '" already exists');
      }
    }
    var varMutPattern = /^\s*~\s*(\w+)\s*=/gm;
    while ((match = varMutPattern.exec(inkSource)) !== null) {
      var varName = match[1];
      if (!existingVars[varName] && !aiDeclaredVars[varName]) {
        warnings.push('Variable "' + varName + '" is set but never declared with VAR');
      }
    }

    // 4. Try inkjs Compiler (soft warning only)
    if (window.inkjs && window.inkjs.Compiler) {
      try {
        var compileErrors = [];
        var opts = new window.inkjs.CompilerOptions(null, [], false, function (msg, type) {
          if (type === 2) {
            var clean = (msg || '').replace(/^ERROR:\s*/i, '').trim();
            if (clean.length > 5) compileErrors.push(clean);
          }
        });
        var compiler = new window.inkjs.Compiler(scaffolding.fullSource, opts);
        compiler.Compile();
        for (var ci = 0; ci < compileErrors.length; ci++) {
          warnings.push('Ink compile: ' + compileErrors[ci].substring(0, 200));
        }
      } catch (e) {
        var errMsg = (e.message || e.toString()).trim();
        if (errMsg && errMsg.length > 5 && errMsg !== 'Compilation failed') {
          warnings.push('Ink compile: ' + errMsg.substring(0, 200));
        }
      }
    }

    return { errors: errors, warnings: warnings };
  }

  // ── Parse Knots from Source ─────────────────────────────────

  function parseKnotsFromSource(inkSource) {
    var lines = inkSource.split('\n');
    var knots = [];
    var current = null;

    for (var i = 0; i < lines.length; i++) {
      var match = lines[i].match(/^===\s*(\w+)\s*===\s*$/);
      if (match) {
        if (current) knots.push(current);
        current = { name: match[1], lines: [lines[i]] };
      } else if (current) {
        current.lines.push(lines[i]);
      }
    }
    if (current) knots.push(current);

    return knots.map(function (k) {
      return { name: k.name, source: k.lines.join('\n') };
    });
  }

  // ── Full Pipeline ──────────────────────────────────────────

  /**
   * Runs the full Ink processing pipeline on AI response text.
   * Returns { inkCode, processed, compiled, validation } or null if no ink found.
   */
  function processAiOutput(rawText, targetKnotName) {
    var inkCode = extractInkCode(rawText);
    if (!inkCode) return null;

    var processed = postProcessInk(inkCode);
    var compiled = compileInkFragment(processed);
    var validation = validateAiOutput(processed, targetKnotName);

    return {
      inkCode: inkCode,
      processed: processed,
      compiled: compiled,
      validation: validation
    };
  }

  // ── Public API ──────────────���──────────────────────────────

  window.aiInk = {
    extractInkCode: extractInkCode,
    postProcessInk: postProcessInk,
    compileInkFragment: compileInkFragment,
    validateAiOutput: validateAiOutput,
    parseKnotsFromSource: parseKnotsFromSource,
    findClosestKnot: findClosestKnot,
    processAiOutput: processAiOutput
  };

})();
