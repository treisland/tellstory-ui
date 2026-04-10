/**
 * validator.js — Story validator for TellStory UI
 *
 * Analyzes parsed Ink data to find broken paths, dead ends,
 * orphan knots, unreachable content, and variable issues.
 *
 * Usage:
 *   const issues = validateStory(parsedData);
 */

(function () {
  'use strict';

  /**
   * Validate a parsed story and return errors, warnings, and stats.
   * @param {object} parsedData - Output from parseInk()
   * @returns {object} Validation results
   */
  function getDisplayName(knots, name) {
    if (!knots || !knots[name]) return '"' + name + '"';
    var tags = knots[name].tags || [];
    for (var i = 0; i < tags.length; i++) {
      var m = tags[i].match(/^DISPLAY_NAME:\s*(.+)$/i);
      if (m) return '"' + m[1].trim() + '" (' + name + ')';
    }
    return '"' + name + '"';
  }

  function validateStory(parsedData) {
    var knots = parsedData.knots;
    var variables = parsedData.variables;
    var startKnot = parsedData.startKnot;
    var knotNames = Object.keys(knots);

    var errors = [];
    var warnings = [];

    // --- Build adjacency graph ---
    var graph = {}; // knotName -> [targetKnotNames]
    var incomingEdges = {}; // knotName -> [sourceKnotNames]

    knotNames.forEach(function (name) {
      graph[name] = [];
      if (!incomingEdges[name]) incomingEdges[name] = [];
    });

    knotNames.forEach(function (name) {
      var knot = knots[name];
      var targets = knot.diverts || [];
      targets.forEach(function (target) {
        if (target === 'END' || target === 'DONE') return; // special terminal
        if (!graph[name]) graph[name] = [];
        graph[name].push(target);
        if (!incomingEdges[target]) incomingEdges[target] = [];
        incomingEdges[target].push(name);
      });
    });

    // --- 1. Broken diverts / Missing targets ---
    knotNames.forEach(function (name) {
      var knot = knots[name];
      var targets = knot.diverts || [];
      targets.forEach(function (target) {
        if (target === 'END' || target === 'DONE') return;
        if (!knots[target]) {
          errors.push({
            type: 'broken_divert',
            knot: name,
            target: target,
            message: 'Knot "' + name + '" diverts to "' + target + '" which does not exist.',
            friendlyMessage: 'The scene ' + getDisplayName(knots, name) + ' has a path leading to "' + target + '", but no scene with that name exists. Check for typos or create a scene called "' + target + '".',
            severity: 'error'
          });
        }
      });

      // Also check choice targets specifically
      (knot.choices || []).forEach(function (choice) {
        if (choice.target && choice.target !== 'END' && choice.target !== 'DONE' && !knots[choice.target]) {
          errors.push({
            type: 'missing_target',
            knot: name,
            target: choice.target,
            message: 'Choice "' + choice.text + '" in knot "' + name + '" targets "' + choice.target + '" which does not exist (line ' + choice.line + ').',
            friendlyMessage: 'The choice "' + choice.text + '" in scene ' + getDisplayName(knots, name) + ' points to "' + choice.target + '", but that scene doesn\'t exist yet. Create it or pick a different destination.',
            severity: 'error'
          });
        }
      });
    });

    // --- 2. Dead ends ---
    knotNames.forEach(function (name) {
      var knot = knots[name];
      var targets = knot.diverts || [];
      var hasEnd = targets.indexOf('END') !== -1 || targets.indexOf('DONE') !== -1;
      var hasOutgoing = targets.some(function (t) { return t !== 'END' && t !== 'DONE'; });

      if (!hasEnd && !hasOutgoing && knot.choices.length === 0) {
        // No diverts at all and no choices — true dead end
        errors.push({
          type: 'dead_end',
          knot: name,
          message: 'Knot "' + name + '" has no outgoing diverts and does not end with -> END. Players will be trapped.',
          friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' is a dead end \u2014 readers who reach it have nowhere to go. Add a choice, connect it to another scene, or mark it as an ending.',
          severity: 'error'
        });
      }
    });

    // --- 3. Reachability analysis (BFS from start) ---
    var reachable = {};
    var bfsQueue = [startKnot];
    reachable[startKnot] = true;

    while (bfsQueue.length > 0) {
      var current = bfsQueue.shift();
      var neighbors = graph[current] || [];
      neighbors.forEach(function (neighbor) {
        if (!reachable[neighbor] && knots[neighbor]) {
          reachable[neighbor] = true;
          bfsQueue.push(neighbor);
        }
      });
    }

    var reachableCount = Object.keys(reachable).length;
    var unreachableKnots = [];

    knotNames.forEach(function (name) {
      if (!reachable[name]) {
        unreachableKnots.push(name);
      }
    });

    // --- 4. Orphan knots (nothing diverts to them, except start) ---
    // Game data types (message, social, event, document, evidence) are data-only
    // knots read by plugins — they are intentionally unconnected.
    var DATA_KNOT_TYPES = { message: 1, social: 1, event: 1, document: 1, evidence: 1 };

    function isDataKnot(knotName) {
      var k = knots[knotName];
      if (!k) return false;
      if (DATA_KNOT_TYPES[k.type]) return true;
      // Also check tags for explicit # TYPE: tag
      var tags = k.tags || [];
      for (var t = 0; t < tags.length; t++) {
        var m = tags[t].match(/^TYPE:\s*(\w+)/i);
        if (m && DATA_KNOT_TYPES[m[1].toLowerCase()]) return true;
      }
      return false;
    }

    knotNames.forEach(function (name) {
      if (name === startKnot) return;
      if (name === 'DONE') return;
      if (isDataKnot(name)) return;
      var incoming = incomingEdges[name] || [];
      if (incoming.length === 0) {
        warnings.push({
          type: 'orphan',
          knot: name,
          message: 'Knot "' + name + '" is never diverted to by any other knot. It may be unreachable content.',
          friendlyMessage: 'No other scene leads to ' + getDisplayName(knots, name) + '. Readers can never reach it unless you connect it from another scene.',
          severity: 'warning'
        });
      }
    });

    // --- 5. Variable issues ---
    var allVarsSet = {};   // variable -> [knot names that set it]
    var allVarsRead = {};  // variable -> [knot names that read it]

    knotNames.forEach(function (name) {
      var knot = knots[name];
      (knot.variablesSet || []).forEach(function (v) {
        if (!allVarsSet[v]) allVarsSet[v] = [];
        allVarsSet[v].push(name);
      });
      (knot.variablesRead || []).forEach(function (v) {
        if (!allVarsRead[v]) allVarsRead[v] = [];
        allVarsRead[v].push(name);
      });
    });

    // Variables set but never read
    Object.keys(allVarsSet).forEach(function (v) {
      if (!allVarsRead[v] && !variables[v]) {
        // Only warn if it's not a top-level declared variable (those might be read by the engine)
        warnings.push({
          type: 'variable_unused',
          variable: v,
          message: 'Variable "' + v + '" is set in knot(s) [' + allVarsSet[v].join(', ') + '] but never read in any condition.',
          friendlyMessage: 'The variable "' + v + '" is changed but never checked anywhere. You can safely remove it, or add a condition that uses it.',
          severity: 'warning'
        });
      }
    });

    // Variables read but never set (and not declared at top level)
    Object.keys(allVarsRead).forEach(function (v) {
      if (!allVarsSet[v] && !variables[v]) {
        warnings.push({
          type: 'variable_undeclared',
          variable: v,
          message: 'Variable "' + v + '" is read in condition(s) in knot(s) [' + allVarsRead[v].join(', ') + '] but is never declared or set.',
          friendlyMessage: 'The variable "' + v + '" is checked in conditions but was never created. Add it in the Variables panel or declare it at the top of your story.',
          severity: 'warning'
        });
      }
    });

    // --- 6. Choice exhaustion (all non-sticky choices in a knot that is in a cycle) ---
    var cycleKnots = detectCycleKnots(graph, knotNames);

    knotNames.forEach(function (name) {
      if (!cycleKnots[name]) return;
      var knot = knots[name];
      if (knot.choices.length === 0) return;

      var allNonSticky = knot.choices.every(function (c) { return !c.sticky; });
      if (allNonSticky) {
        warnings.push({
          type: 'choice_exhaustion',
          knot: name,
          message: 'Knot "' + name + '" has only non-sticky choices (*) and is part of a cycle. Revisiting this knot will cause "ran out of content" errors.',
          friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' uses one-time choices (*) and can be revisited. After all choices are used, readers will get stuck. Use sticky choices (+) instead.',
          severity: 'warning'
        });
      }
    });

    // --- 7. Day continuity ---
    var daysSeen = {};
    knotNames.forEach(function (name) {
      var knot = knots[name];
      (knot.tags || []).forEach(function (tag) {
        var dayMatch = tag.match(/^DAY:\s*(\d+)$/);
        if (dayMatch) {
          daysSeen[parseInt(dayMatch[1], 10)] = true;
        }
      });
    });

    // Only check day continuity if the story uses DAY tags at all
    var dayNums = Object.keys(daysSeen).map(Number);
    if (dayNums.length > 0) {
      var maxDay = Math.max.apply(null, dayNums);
      for (var d = 1; d <= maxDay; d++) {
        if (!daysSeen[d]) {
          warnings.push({
            type: 'missing_day',
            day: d,
            message: 'No knot has a "# DAY: ' + d + '" tag. Day ' + d + ' may be missing from the story.',
            friendlyMessage: 'Your story has scenes for other days but nothing happens on Day ' + d + '. Add a scene with a "DAY: ' + d + '" tag or check your day numbering.',
            severity: 'warning'
          });
        }
      }
    }

    // --- 8. Ending reachability ---
    var endingCount = 0;
    knotNames.forEach(function (name) {
      var knot = knots[name];
      if (knot.type === 'ending') {
        endingCount++;
        if (!reachable[name]) {
          warnings.push({
            type: 'unreachable_ending',
            knot: name,
            message: 'Ending knot "' + name + '" is not reachable from "' + startKnot + '". Players can never reach this ending.',
            friendlyMessage: 'The ending ' + getDisplayName(knots, name) + ' can\'t be reached from the start of your story. Make sure there\'s a path of choices that leads to it.',
            severity: 'warning'
          });
        }
      }
    });

    // --- 9. Unreachable knots (not already reported as orphans) ---
    unreachableKnots.forEach(function (name) {
      if (name === 'DONE') return;
      if (isDataKnot(name)) return;
      // Check if already reported as orphan to avoid noise
      var alreadyOrphan = warnings.some(function (w) {
        return w.type === 'orphan' && w.knot === name;
      });
      if (!alreadyOrphan) {
        warnings.push({
          type: 'unreachable',
          knot: name,
          message: 'Knot "' + name + '" is not reachable from "' + startKnot + '" via any path.',
          friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' is cut off from the rest of your story. No chain of choices from the start can reach it.',
          severity: 'warning'
        });
      }
    });

    // --- 10. Type-specific validation ---
    knotNames.forEach(function (name) {
      var knot = knots[name];

      // Decision nodes should have 2+ choices
      if (knot.type === 'decision') {
        var choiceCount = (knot.choices || []).length;
        if (choiceCount < 2) {
          warnings.push({
            type: 'decision_no_branch',
            knot: name,
            message: 'Decision knot "' + name + '" has fewer than 2 outgoing paths. Decision knots should branch.',
            friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' is marked as a Decision but has fewer than 2 choices. Decision scenes should give readers options to choose from.',
            severity: 'warning'
          });
        }
      }

      // Gate nodes should read variables
      if (knot.type === 'gate') {
        if ((knot.variablesRead || []).length === 0) {
          warnings.push({
            type: 'gate_no_vars',
            knot: name,
            message: 'Gate knot "' + name + '" does not read any variables. Gate knots should check conditions.',
            friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' is marked as a Gate but doesn\'t check any conditions. Gates should use variables to control which path readers take.',
            severity: 'warning'
          });
        }
      }

      // Merge nodes should have 2+ incoming edges
      if (knot.type === 'merge') {
        var incoming = (incomingEdges[name] || []).length;
        if (incoming < 2) {
          warnings.push({
            type: 'merge_single_source',
            knot: name,
            message: 'Merge knot "' + name + '" has fewer than 2 incoming paths.',
            friendlyMessage: 'Scene ' + getDisplayName(knots, name) + ' is a Path Join but only one scene leads to it. Path Joins bring multiple branches back together \u2014 connect more scenes to it.',
            severity: 'warning'
          });
        }
      }

    });

    // --- 11. Tag validation ---
    var knownPrefixes = (typeof window !== 'undefined' && window.KNOWN_TAG_PREFIXES) || [];
    if (knownPrefixes.length > 0) {
      knotNames.forEach(function (name) {
        var knot = knots[name];
        (knot.tags || []).forEach(function (tag) {
          var colonIdx = tag.indexOf(':');
          var prefix = colonIdx > 0 ? tag.substring(0, colonIdx).trim().toUpperCase() : tag.trim().toUpperCase();
          if (prefix && knownPrefixes.indexOf(prefix) === -1) {
            var dn = getDisplayName(knots, name);
            warnings.push({
              type: 'unknown_tag',
              knot: name,
              tag: tag,
              message: 'Tag "' + tag + '" on knot "' + name + '" uses an unrecognized prefix "' + prefix + '".',
              friendlyMessage: 'The tag "' + tag + '" on scene ' + dn + ' uses an unknown prefix. Check for typos. Known prefixes: ' + knownPrefixes.slice(0, 8).join(', ') + '...',
              severity: 'warning'
            });
          }
        });
      });
    }

    // --- 12. Deprecated tag aliases ---
    var DEPRECATED_TAGS = {
      'INVESTIGATION': 'EXPLORATION',
      'TRIGGER': 'GATE',
      'GROUP': 'CHAPTER'
    };
    knotNames.forEach(function (name) {
      var knot = knots[name];
      (knot.tags || []).forEach(function (tag) {
        var colonIdx = tag.indexOf(':');
        var prefix = colonIdx > 0 ? tag.substring(0, colonIdx).trim().toUpperCase() : tag.trim().toUpperCase();
        if (DEPRECATED_TAGS[prefix]) {
          var dn = getDisplayName(knots, name);
          warnings.push({
            type: 'deprecated_tag',
            knot: name,
            tag: tag,
            message: prefix + ' is deprecated on "' + name + '". Use ' + DEPRECATED_TAGS[prefix] + ' instead.',
            friendlyMessage: 'The tag ' + prefix + ' on scene ' + dn + ' is deprecated. Use ' + DEPRECATED_TAGS[prefix] + ' instead.',
            severity: 'warning'
          });
        }
      });
    });

    // --- 13. Unknown TYPE: values ---
    var typeRegistry = (typeof window !== 'undefined' && window.TSCore && window.TSCore.KNOT_TYPE_REGISTRY) || {};
    knotNames.forEach(function (name) {
      var knot = knots[name];
      (knot.tags || []).forEach(function (tag) {
        var typeMatch = tag.match(/^TYPE:\s*(\w+)$/i);
        if (typeMatch) {
          var typeVal = typeMatch[1].toLowerCase();
          if (!typeRegistry[typeVal]) {
            var dn = getDisplayName(knots, name);
            warnings.push({
              type: 'unknown_type',
              knot: name,
              tag: tag,
              message: 'Unknown type "' + typeVal + '" on "' + name + '". Valid types: ' + Object.keys(typeRegistry).join(', ') + '.',
              friendlyMessage: 'Scene ' + dn + ' uses unknown type "' + typeVal + '". It may not display correctly.',
              severity: 'warning'
            });
          }
        }
      });
    });

    // --- Compute max depth (longest shortest path from start via BFS) ---
    var maxDepth = computeMaxDepth(graph, startKnot, knots);

    // --- Total paths to endings ---
    var totalPaths = countPathsToEndings(graph, startKnot, knots, knotNames);

    // --- Average choices per knot ---
    var choiceSum = 0;
    var knotsWithChoices = 0;
    knotNames.forEach(function (name) {
      if (knots[name].choices.length > 0) {
        choiceSum += knots[name].choices.length;
        knotsWithChoices++;
      }
    });
    var avgChoices = knotsWithChoices > 0 ? Math.round((choiceSum / knotsWithChoices) * 10) / 10 : 0;

    return {
      errors: errors,
      warnings: warnings,
      stats: {
        reachableKnots: reachableCount,
        unreachableKnots: unreachableKnots.length,
        totalPaths: totalPaths,
        endingCount: endingCount,
        averageChoicesPerKnot: avgChoices,
        maxDepth: maxDepth
      }
    };
  }

  /**
   * Detect which knots are part of cycles using DFS back-edge detection.
   * Returns an object where keys are knot names that participate in a cycle.
   */
  function detectCycleKnots(graph, knotNames) {
    var WHITE = 0, GRAY = 1, BLACK = 2;
    var color = {};
    var inCycle = {};

    knotNames.forEach(function (name) { color[name] = WHITE; });

    function dfs(node, stack) {
      color[node] = GRAY;
      stack.push(node);

      var neighbors = graph[node] || [];
      for (var i = 0; i < neighbors.length; i++) {
        var neighbor = neighbors[i];
        if (color[neighbor] === undefined) continue; // nonexistent knot
        if (color[neighbor] === GRAY) {
          // Back edge found — mark all nodes in the cycle
          var cycleStart = stack.indexOf(neighbor);
          if (cycleStart !== -1) {
            for (var j = cycleStart; j < stack.length; j++) {
              inCycle[stack[j]] = true;
            }
          }
        } else if (color[neighbor] === WHITE) {
          dfs(neighbor, stack);
        }
      }

      stack.pop();
      color[node] = BLACK;
    }

    knotNames.forEach(function (name) {
      if (color[name] === WHITE) {
        dfs(name, []);
      }
    });

    return inCycle;
  }

  /**
   * Compute the maximum depth (longest shortest path) from start via BFS.
   */
  function computeMaxDepth(graph, startKnot, knots) {
    var depth = {};
    depth[startKnot] = 0;
    var queue = [startKnot];
    var maxD = 0;

    while (queue.length > 0) {
      var current = queue.shift();
      var neighbors = graph[current] || [];
      neighbors.forEach(function (neighbor) {
        if (depth[neighbor] === undefined && knots[neighbor]) {
          depth[neighbor] = depth[current] + 1;
          if (depth[neighbor] > maxD) maxD = depth[neighbor];
          queue.push(neighbor);
        }
      });
    }

    return maxD;
  }

  /**
   * Count approximate number of distinct paths to ending knots.
   * Uses DFS with visited tracking; caps exploration to avoid combinatorial explosion.
   */
  function countPathsToEndings(graph, startKnot, knots, knotNames) {
    var endingKnots = {};
    knotNames.forEach(function (name) {
      if (knots[name].type === 'ending') {
        endingKnots[name] = true;
      }
      // Also count knots that divert to END or DONE
      if ((knots[name].diverts || []).indexOf('END') !== -1 ||
          (knots[name].diverts || []).indexOf('DONE') !== -1) {
        endingKnots[name] = true;
      }
    });

    var pathCount = 0;
    var MAX_PATHS = 10000; // safety cap

    function dfs(node, visited) {
      if (pathCount >= MAX_PATHS) return;
      if (endingKnots[node]) {
        pathCount++;
        // Don't return — the node might also lead elsewhere
      }

      var neighbors = graph[node] || [];
      for (var i = 0; i < neighbors.length; i++) {
        if (pathCount >= MAX_PATHS) return;
        var neighbor = neighbors[i];
        if (!visited[neighbor] && knots[neighbor]) {
          visited[neighbor] = true;
          dfs(neighbor, visited);
          visited[neighbor] = false;
        }
      }
    }

    var visited = {};
    visited[startKnot] = true;
    dfs(startKnot, visited);

    return pathCount;
  }

  // Expose globally
  if (typeof window !== 'undefined') {
    window.validateStory = validateStory;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { validateStory: validateStory };
  }
})();
