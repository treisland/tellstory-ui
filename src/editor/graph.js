/* ============================================================
   graph.js — Cytoscape.js graph renderer for TellStory UI
   Exposes: window.storyGraph
   ============================================================ */
console.log('[TellStory] graph.js v3 loaded');

(function () {
  'use strict';

  // Default colors — derived from registry if available, with fallback
  var TYPE_COLORS_DEFAULT = {};
  if (window.TSCore && window.TSCore.KNOT_TYPE_REGISTRY) {
    Object.keys(window.TSCore.KNOT_TYPE_REGISTRY).forEach(function (k) {
      TYPE_COLORS_DEFAULT[k] = window.TSCore.KNOT_TYPE_REGISTRY[k].defaultColor;
    });
  } else {
    // Fallback if core.js not loaded
    TYPE_COLORS_DEFAULT = {
      plot: '#4A90D9', subplot: '#9B59B6', character: '#00BCD4', flashback: '#7B68EE',
      decision: '#FFD700', gate: '#FF5252', ending: '#E74C3C', hub: '#50C878',
      utility: '#95A5A6', transition: '#78909C', merge: '#FF7043',
      exploration: '#26A69A', combat: '#FFB300', intro: '#F5A623'
    };
  }

  // Read type colors from CSS variables (theme-aware)
  function getTypeColors() {
    var style = getComputedStyle(document.documentElement);
    var colors = {};
    Object.keys(TYPE_COLORS_DEFAULT).forEach(function (t) {
      var val = style.getPropertyValue('--type-' + t).trim();
      colors[t] = val || TYPE_COLORS_DEFAULT[t];
    });
    return colors;
  }

  var TYPE_COLORS = getTypeColors();

  var TYPE_SHAPES = {};
  if (window.TSCore && window.TSCore.KNOT_TYPE_REGISTRY) {
    Object.keys(window.TSCore.KNOT_TYPE_REGISTRY).forEach(function (k) {
      TYPE_SHAPES[k] = window.TSCore.KNOT_TYPE_REGISTRY[k].shape;
    });
  } else {
    TYPE_SHAPES = {
      plot: 'roundrectangle', subplot: 'roundrectangle', character: 'roundrectangle', flashback: 'roundrectangle',
      decision: 'diamond', gate: 'diamond', ending: 'hexagon', hub: 'octagon',
      utility: 'rectangle', transition: 'rectangle', merge: 'rectangle',
      exploration: 'ellipse', combat: 'ellipse', intro: 'barrel'
    };
  }

  // Graph font size — adjustable via setFontSize()
  var GRAPH_FONT_SIZE_KEY = 'tellstory_graph_font_size';
  var graphFontSize = 8;
  try {
    var savedGFS = localStorage.getItem(GRAPH_FONT_SIZE_KEY);
    if (savedGFS) graphFontSize = parseInt(savedGFS, 10) || 8;
  } catch (e) { /* ignore */ }

  // Persisted graph positions
  var GRAPH_POSITIONS_KEY = 'tellstory_graph_positions';

  function savePositions() {
    try {
      localStorage.setItem(GRAPH_POSITIONS_KEY, JSON.stringify(manualPositions));
    } catch (e) { /* ignore */ }
  }

  function loadPositions() {
    try {
      var data = localStorage.getItem(GRAPH_POSITIONS_KEY);
      return data ? JSON.parse(data) : {};
    } catch (e) { return {}; }
  }

  // Portrait map — populated dynamically from editor state.characters
  var CHAR_PORTRAITS = {};

  // Character names for content scanning — populated dynamically
  var CHAR_NAMES = [];

  // Build a merged portrait map from hardcoded defaults + editor state.characters
  // Returns { charKey: portraitUrl } where url is a data URL or file path
  function getPortraitMap() {
    var map = {};
    var names = [];

    // Start with hardcoded defaults
    Object.keys(CHAR_PORTRAITS).forEach(function (key) {
      if (CHAR_PORTRAITS[key]) map[key] = CHAR_PORTRAITS[key];
    });

    // Merge from editor's state.characters (overrides defaults, adds new ones)
    if (typeof window.editor !== 'undefined' && window.editor.state && window.editor.state.characters) {
      window.editor.state.characters.forEach(function (ch) {
        var key = (ch.key || ch.name || '').toLowerCase();
        if (!key) return;
        if (ch.portraits && ch.portraits['default']) {
          var val = ch.portraits['default'];
          // Data URLs used as-is; file paths get ../ prefix if not already
          if (val.indexOf('data:') === 0) {
            map[key] = val;
          } else if (val.indexOf('../') !== 0) {
            map[key] = '../' + val;
          } else {
            map[key] = val;
          }
        }
        // Track all character names for content scanning
        var name = (ch.name || key).split(' ')[0];
        if (names.indexOf(name) === -1) names.push(name);
      });
    }

    // Merge CHAR_NAMES with any new names from editor
    for (var i = 0; i < CHAR_NAMES.length; i++) {
      if (names.indexOf(CHAR_NAMES[i]) === -1) names.push(CHAR_NAMES[i]);
    }

    map._names = names;
    return map;
  }

  // Detect all characters in a knot — checks name prefix first, then scans content
  function detectCharacters(knotName, knot) {
    var pmap = getPortraitMap();
    var charNames = pmap._names || CHAR_NAMES;
    var found = [];
    var seen = {};
    var content = contentStr(knot).toLowerCase();
    var nameLower = knotName.toLowerCase();

    // Check name prefix first (prioritize the "owning" character)
    for (var i = 0; i < charNames.length; i++) {
      var charLower = charNames[i].toLowerCase();
      if (nameLower.indexOf(charLower + '_') === 0) {
        if (pmap[charLower]) {
          found.push(charLower);
          seen[charLower] = true;
        }
        break;
      }
    }

    // Scan content for other character mentions
    for (var j = 0; j < charNames.length; j++) {
      var cl = charNames[j].toLowerCase();
      if (!seen[cl] && content.indexOf(cl) !== -1 && pmap[cl]) {
        found.push(cl);
        seen[cl] = true;
      }
    }

    return found; // max ~5 characters with portraits
  }

  // Theme-aware color helpers
  function getThemeColor(varName, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || fallback;
  }

  var EDGE_COLOR = '#4a5568';
  var EDGE_SELECTED_COLOR = '#4A90D9';
  var NODE_SELECTED_BORDER = '#ffffff';
  var NODE_ERROR_BORDER = '#E74C3C';

  function refreshThemeColors() {
    EDGE_COLOR = getThemeColor('--text-muted', '#4a5568');
    EDGE_SELECTED_COLOR = getThemeColor('--accent', '#4A90D9');
    NODE_SELECTED_BORDER = getThemeColor('--text', '#ffffff');
    NODE_ERROR_BORDER = getThemeColor('--error', '#E74C3C');
    TYPE_COLORS = getTypeColors();
  }

  let cy = null;
  let parsedData = null;
  let validationResults = null;
  let selectedNode = null;
  let tooltip = null;
  let hiddenTypes = new Set();
  let manualPositions = loadPositions();

  // --- Tooltip helper ---
  function createTooltip() {
    tooltip = document.createElement('div');
    tooltip.className = 'cy-tooltip';
    tooltip.style.display = 'none';
    document.body.appendChild(tooltip);
  }

  function showTooltip(text, x, y) {
    if (!tooltip) createTooltip();
    tooltip.textContent = text;
    tooltip.style.display = 'block';
    tooltip.style.left = (x + 12) + 'px';
    tooltip.style.top = (y + 12) + 'px';
  }

  function hideTooltip() {
    if (tooltip) tooltip.style.display = 'none';
  }

  // --- Get content as string (parser stores as array) ---
  function contentStr(knot) {
    if (!knot || !knot.content) return '';
    if (Array.isArray(knot.content)) return knot.content.join('\n');
    return String(knot.content);
  }

  // --- Size helper: node size proportional to content length ---
  function nodeSize(knot) {
    if (!knot || !knot.content) return 40;
    var len = contentStr(knot).length;
    return Math.max(40, Math.min(80, 40 + len / 20));
  }

  // --- Truncate text ---
  function truncate(str, max) {
    if (!str) return '';
    return str.length > max ? str.substring(0, max) + '...' : str;
  }

  // --- Build Cytoscape elements from parsed data ---
  function buildElements(data, validation) {
    var elements = [];
    var knots = data.knots || {};
    var knotNames = Object.keys(knots);
    var errorKnots = new Set();

    // Collect knots with errors
    if (validation) {
      (validation.errors || []).forEach(function (e) {
        if (e.knot) errorKnots.add(e.knot);
      });
    }

    // Nodes
    knotNames.forEach(function (name) {
      var knot = knots[name];
      var type = knot.type || 'utility';
      var hasError = errorKnots.has(name);
      var size = nodeSize(knot);

      // Use DISPLAY_NAME if available, otherwise humanize the snake_case name
      var nodeLabel = name;
      var tags = knot.tags || [];
      for (var ti = 0; ti < tags.length; ti++) {
        if (tags[ti].toUpperCase().indexOf('DISPLAY_NAME:') === 0) {
          nodeLabel = tags[ti].substring(13).trim();
          break;
        }
      }
      if (nodeLabel === name) {
        // Humanize snake_case: replace underscores with spaces, title-case each word
        nodeLabel = name.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      }

      elements.push({
        group: 'nodes',
        data: {
          id: name,
          label: nodeLabel,
          type: type,
          color: TYPE_COLORS[type] || TYPE_COLORS.utility,
          shape: TYPE_SHAPES[type] || 'roundrectangle',
          size: size,
          hasError: hasError,
          choiceCount: (knot.choices || []).length,
          lineNumber: knot.line || knot.lineNumber || 0,
          contentPreview: truncate(contentStr(knot).trim(), 100),
          portraits: (function () {
            var chars = detectCharacters(name, knot);
            var pmap = getPortraitMap();
            return chars.map(function (c) { return pmap[c]; }).filter(Boolean);
          })()
        },
        position: undefined
      });
    });

    // Edges
    var edgeId = 0;
    knotNames.forEach(function (sourceName) {
      var knot = knots[sourceName];

      // Edges from choices
      (knot.choices || []).forEach(function (choice, idx) {
        if (choice.target && choice.target !== 'END' && choice.target !== 'DONE' && knots[choice.target]) {
          var isConditional = !!(choice.condition);
          elements.push({
            group: 'edges',
            data: {
              id: 'e' + (edgeId++),
              source: sourceName,
              target: choice.target,
              label: truncate(choice.text || '', 20),
              choiceText: choice.text || '',
              condition: choice.condition || '',
              isConditional: isConditional,
              edgeType: 'choice'
            }
          });
        }
      });

      // Edges from diverts (non-choice connections)
      (knot.diverts || []).forEach(function (divertTarget) {
        if (divertTarget && divertTarget !== 'END' && divertTarget !== 'DONE' && knots[divertTarget]) {
          // avoid duplicating edges already created by choices
          var alreadyHasEdge = (knot.choices || []).some(function (c) {
            return c.target === divertTarget;
          });
          if (!alreadyHasEdge) {
            elements.push({
              group: 'edges',
              data: {
                id: 'e' + (edgeId++),
                source: sourceName,
                target: divertTarget,
                label: '',
                choiceText: '',
                condition: '',
                isConditional: false,
                edgeType: 'divert'
              }
            });
          }
        }
      });
    });

    return elements;
  }

  // --- Cytoscape stylesheet ---
  function getStylesheet() {
    return [
      {
        selector: 'node',
        style: {
          'label': 'data(label)',
          'width': 'data(size)',
          'height': function (ele) {
            var shape = ele.data('shape');
            // Equal aspect ratio for symmetric shapes
            if (shape === 'diamond' || shape === 'hexagon' || shape === 'octagon') {
              return ele.data('size');
            }
            return ele.data('size') * 0.6;
          },
          'shape': 'data(shape)',
          'background-color': 'data(color)',
          'background-opacity': 0.85,
          'border-width': function (ele) { return ele.data('hasError') ? 3 : 1; },
          'border-color': function (ele) { return ele.data('hasError') ? NODE_ERROR_BORDER : 'data(color)'; },
          'border-opacity': 0.6,
          'color': getThemeColor('--text', '#e0e0e0'),
          'text-valign': 'center',
          'text-halign': 'center',
          'font-size': graphFontSize,
          'font-family': "'Libre Franklin', 'Segoe UI', sans-serif",
          'font-weight': 600,
          'text-wrap': 'wrap',
          'text-max-width': function (ele) { return ele.data('size') - 4; },
          'text-outline-width': 1,
          'text-outline-color': getThemeColor('--bg-body', '#000000'),
          'text-outline-opacity': 0.7,
          'overlay-padding': 4,
          'z-index': 10,
          'background-image': function (ele) {
            var p = ele.data('portraits');
            return (p && p.length > 0) ? p : 'none';
          },
          'background-image-opacity': 0.9,
          'background-width': function (ele) {
            var p = ele.data('portraits');
            if (!p || p.length === 0) return '0';
            return p.map(function () { return '16px'; });
          },
          'background-height': function (ele) {
            var p = ele.data('portraits');
            if (!p || p.length === 0) return '0';
            return p.map(function () { return '16px'; });
          },
          'background-position-x': function (ele) {
            var p = ele.data('portraits');
            if (!p || p.length === 0) return '0';
            return p.map(function (_, i) {
              return (100 - i * 20) + '%';
            });
          },
          'background-position-y': function (ele) {
            var p = ele.data('portraits');
            if (!p || p.length === 0) return '0';
            return p.map(function () { return '0%'; });
          },
          'background-clip': 'none',
          'background-image-containment': 'over',
          'bounds-expansion': function (ele) {
            var p = ele.data('portraits');
            return (p && p.length > 0) ? 10 : 0;
          }
        }
      },
      {
        selector: 'node:selected',
        style: {
          'border-width': 3,
          'border-color': NODE_SELECTED_BORDER,
          'border-opacity': 1,
          'z-index': 20
        }
      },
      {
        selector: 'node.highlighted',
        style: {
          'border-width': 3,
          'border-color': '#FFD700',
          'border-opacity': 1,
          'background-opacity': 1
        }
      },
      {
        selector: 'node.dimmed',
        style: {
          'opacity': 0.25
        }
      },
      {
        selector: 'edge',
        style: {
          'width': 1.5,
          'line-color': EDGE_COLOR,
          'target-arrow-color': EDGE_COLOR,
          'target-arrow-shape': 'triangle',
          'arrow-scale': 0.8,
          'curve-style': 'bezier',
          'label': 'data(label)',
          'font-size': Math.max(6, graphFontSize - 1),
          'font-family': "'Source Code Pro', monospace",
          'color': getThemeColor('--text-secondary', '#8892a8'),
          'text-rotation': 'autorotate',
          'text-margin-y': -8,
          'text-outline-width': 1,
          'text-outline-color': getThemeColor('--bg-body', '#1a1a2e'),
          'text-outline-opacity': 0.8,
          'opacity': 0.7
        }
      },
      {
        selector: 'edge[?isConditional]',
        style: {
          'line-style': 'dashed',
          'line-dash-pattern': [6, 3],
          'line-color': '#7a6a30',
          'target-arrow-color': '#7a6a30',
          'opacity': 0.5
        }
      },
      {
        selector: 'edge:selected',
        style: {
          'line-color': EDGE_SELECTED_COLOR,
          'target-arrow-color': EDGE_SELECTED_COLOR,
          'width': 2.5,
          'opacity': 1,
          'z-index': 20
        }
      },
      {
        selector: 'edge.highlighted',
        style: {
          'line-color': '#FFD700',
          'target-arrow-color': '#FFD700',
          'width': 2.5,
          'opacity': 1
        }
      },
      {
        selector: 'node.hidden-type',
        style: {
          'display': 'none'
        }
      },
      {
        selector: 'node.ghost-node',
        style: {
          'width': 4,
          'height': 4,
          'background-opacity': 0,
          'border-width': 0,
          'label': '',
          'events': 'no'
        }
      },
      {
        selector: 'edge.ghost-edge',
        style: {
          'width': 2,
          'line-color': '#4A90D9',
          'target-arrow-color': '#4A90D9',
          'target-arrow-shape': 'triangle',
          'line-style': 'dashed',
          'line-dash-pattern': [8, 4],
          'opacity': 0.6,
          'curve-style': 'bezier',
          'label': '',
          'events': 'no'
        }
      },
      {
        selector: 'node.drag-source',
        style: {
          'border-width': 4,
          'border-color': '#4A90D9',
          'border-opacity': 0.8
        }
      },
      {
        selector: 'node.drop-target',
        style: {
          'border-width': 3,
          'border-color': '#50C878',
          'border-opacity': 0.6,
          'border-style': 'dashed'
        }
      },
      {
        selector: 'node.drop-hover',
        style: {
          'border-width': 4,
          'border-color': '#50C878',
          'border-opacity': 1.0
        }
      }
    ];
  }

  // --- Layout config ---
  var currentLayout = 'dagre';

  function hasDagre() {
    return typeof window.dagre !== 'undefined';
  }

  // Infer day number from DAY: tag (with chapter cascading) or knot name pattern
  function inferDay(name) {
    if (parsedData && parsedData.knots && parsedData.knots[name]) {
      var eMeta = window.TSCore && window.TSCore.getEffectiveKnotMeta;
      var dayTag = eMeta
        ? eMeta(parsedData.knots[name], 'DAY', parsedData)
        : (window.TSCore && window.TSCore.getKnotMeta(parsedData.knots[name], 'DAY'));
      if (dayTag) return parseInt(dayTag, 10) || 0;
    }
    var match = name.match(/day(\d+)/);
    if (match) return parseInt(match[1], 10);
    if (name === 'start') return 1;
    return 0;
  }

  // Infer chapter for a knot from the chapter map
  function inferChapter(name) {
    if (parsedData && parsedData._chapterMap) {
      return parsedData._chapterMap[name] || null;
    }
    return null;
  }

  // Build character lanes dynamically from the loaded story
  function buildCharacterLanes() {
    var pmap = getPortraitMap();
    var names = pmap._names || CHAR_NAMES;
    var keys = [];
    for (var i = 0; i < names.length && keys.length < 8; i++) {
      var k = names[i].toLowerCase();
      if (keys.indexOf(k) === -1) keys.push(k);
    }
    keys.push(null); // "Other" lane
    return keys;
  }

  // Infer character from knot name
  function inferCharacterForLayout(name) {
    for (var i = 0; i < CHAR_NAMES.length; i++) {
      if (name.indexOf(CHAR_NAMES[i].toLowerCase() + '_') === 0) return CHAR_NAMES[i].toLowerCase();
    }
    return null;
  }

  function getLayoutOptions(layoutName, opts) {
    var name = layoutName || currentLayout;
    var shouldFit = !(opts && opts.noFit);

    // If dagre requested but not available, fall back to breadthfirst
    if ((name === 'dagre' || name === 'dagre-tb') && !hasDagre()) {
      name = 'breadthfirst';
    }

    switch (name) {
      case 'dagre':
        return {
          name: 'dagre', rankDir: 'LR', nodeSep: 40, edgeSep: 15, rankSep: 80,
          fit: shouldFit, padding: 40, animate: false
        };

      case 'dagre-tb':
        return {
          name: 'dagre', rankDir: 'TB', nodeSep: 40, edgeSep: 15, rankSep: 60,
          fit: shouldFit, padding: 40, animate: false
        };

      case 'breadthfirst':
        return {
          name: 'breadthfirst', directed: true, fit: shouldFit, padding: 40,
          spacingFactor: 1.2, animate: false
        };

      case 'cose':
        return {
          name: 'cose', fit: shouldFit, padding: 40, animate: false,
          nodeRepulsion: function () { return 8000; },
          idealEdgeLength: function () { return 80; },
          edgeElasticity: function () { return 100; },
          gravity: 0.25, numIter: 300
        };

      case 'circle':
        return {
          name: 'circle', fit: shouldFit, padding: 40, animate: false,
          avoidOverlap: true, spacingFactor: 1.2
        };

      case 'concentric':
        return {
          name: 'concentric', fit: shouldFit, padding: 40, animate: false,
          avoidOverlap: true, minNodeSpacing: 30,
          concentric: function (node) {
            // Center: hubs/start. Middle: plot/character. Outer: endings/utility
            var type = node.data('type');
            if (type === 'hub' || node.id() === 'start') return 5;
            if (type === 'decision' || type === 'gate') return 4;
            if (type === 'character' || type === 'exploration' || type === 'combat') return 3;
            if (type === 'plot' || type === 'subplot' || type === 'flashback' || type === 'intro') return 2;
            if (type === 'ending') return 1;
            return 1;
          },
          levelWidth: function () { return 2; }
        };

      case 'grid':
        return {
          name: 'grid', fit: shouldFit, padding: 40, animate: false,
          avoidOverlap: true, condense: true, rows: undefined
        };

      case 'timeline':
        return {
          name: 'preset', fit: shouldFit, padding: 60, animate: false,
          positions: function (node) {
            var day = inferDay(node.id());
            var knots = parsedData ? parsedData.knots : {};
            // Count knots per day for vertical spacing
            var dayKnots = Object.keys(knots).filter(function (n) { return inferDay(n) === day; });
            var idx = dayKnots.indexOf(node.id());
            if (idx === -1) idx = 0;
            return {
              x: day * 200,
              y: idx * 60
            };
          }
        };

      case 'character-lanes':
        return {
          name: 'preset', fit: shouldFit, padding: 60, animate: false,
          positions: function (node) {
            var char = inferCharacterForLayout(node.id());
            var knots = parsedData ? parsedData.knots : {};

            // Build lanes dynamically from characters found in the story
            var lanes = buildCharacterLanes();
            var laneIdx = lanes.indexOf(char);
            if (laneIdx === -1) laneIdx = lanes.length - 1;

            // X position: use day for horizontal spread
            var day = inferDay(node.id());

            // Count knots in same lane+day for sub-positioning
            var sameLaneDay = Object.keys(knots).filter(function (n) {
              return inferCharacterForLayout(n) === char && inferDay(n) === day;
            });
            var subIdx = sameLaneDay.indexOf(node.id());
            if (subIdx === -1) subIdx = 0;

            return {
              x: day * 200 + subIdx * 50,
              y: laneIdx * 150
            };
          }
        };

      case 'chapter':
        return {
          name: 'preset',
          fit: shouldFit,
          padding: 60,
          animate: false,
          positions: function (node) {
            var knots = parsedData ? parsedData.knots : {};
            var chapterOrder = (parsedData && parsedData._chapterOrder) || [];
            var chapterMap = (parsedData && parsedData._chapterMap) || {};

            var ch = inferChapter(node.id());
            var chIdx = ch ? chapterOrder.indexOf(ch) : chapterOrder.length;
            if (chIdx === -1) chIdx = chapterOrder.length;

            // Gather knots in the same chapter for vertical sub-ordering
            var sameChapter = Object.keys(knots).filter(function (n) {
              return inferChapter(n) === ch;
            });
            var subIdx = sameChapter.indexOf(node.id());
            if (subIdx === -1) subIdx = 0;

            return {
              x: chIdx * 250,
              y: subIdx * 60
            };
          }
        };

      default:
        return {
          name: 'breadthfirst', directed: true, fit: shouldFit, padding: 40,
          spacingFactor: 1.2, animate: false
        };
    }
  }

  // --- Main render ---
  function render(data, validation) {
    parsedData = data;
    validationResults = validation;
    selectedNode = null;

    var container = document.getElementById('cy');
    if (!container) return;

    var elements = buildElements(data, validation);

    // Show loading
    var loading = document.getElementById('graph-loading');
    var empty = document.getElementById('graph-empty');
    if (loading) loading.hidden = false;
    if (empty) empty.style.display = 'none';

    // Hide any lingering tooltip before re-render
    hideTooltip();

    // Save viewport state for re-renders
    var savedPan = null;
    var savedZoom = null;
    var isRerender = !!cy;
    if (isRerender) {
      savedPan = cy.pan();
      savedZoom = cy.zoom();
    }

    // Destroy existing
    if (cy) {
      cy.destroy();
      cy = null;
    }

    // Register dagre layout plugin
    if (typeof cytoscape !== 'undefined' && typeof window.cytoscapeDagre !== 'undefined') {
      try { cytoscape.use(window.cytoscapeDagre); } catch (e) { /* already registered */ }
    }

    try {
      // Create Cytoscape instance
      // Check if we have any saved positions to restore after layout
      var hasSavedPositions = false;
      var nodeNames = data && data.knots ? Object.keys(data.knots) : [];
      for (var ni = 0; ni < nodeNames.length; ni++) {
        if (manualPositions[nodeNames[ni]]) { hasSavedPositions = true; break; }
      }

      cy = cytoscape({
        container: container,
        elements: elements,
        style: getStylesheet(),
        layout: getLayoutOptions(currentLayout, isRerender ? { noFit: true } : null),
        minZoom: 0.1,
        maxZoom: 4,
        wheelSensitivity: 0.3,
        boxSelectionEnabled: true,
        selectionType: 'additive',
        clickThreshold: 8
      });

      // Restore saved positions after layout completes
      if (hasSavedPositions) {
        cy.nodes().forEach(function (node) {
          var pos = manualPositions[node.id()];
          if (pos) node.position(pos);
        });
      }

      // Apply hidden types
      applyTypeFilter();

      // --- Event handlers ---

      // Node click -> select (with double-click detection)
      var lastTapNode = null;
      var lastTapTime = 0;
      cy.on('tap', 'node', function (evt) {
        var node = evt.target;
        var originalEvent = evt.originalEvent;
        var isMulti = originalEvent && (originalEvent.shiftKey || originalEvent.ctrlKey || originalEvent.metaKey);

        if (isMulti) {
          if (node.selected()) {
            node.unselect();
          } else {
            node.select();
          }
          notifySelection();
          lastTapNode = null;
          return;
        }

        var now = Date.now();
        if (lastTapNode === node.id() && (now - lastTapTime) < 400) {
          lastTapNode = null;
          lastTapTime = 0;
          if (typeof window.editor !== 'undefined' && window.editor.openNodeEditor) {
            window.editor.openNodeEditor(node.id());
          }
          return;
        }
        lastTapNode = node.id();
        lastTapTime = now;
        selectNode(node.id());
      });

      // Box selection complete
      cy.on('boxend', function () {
        notifySelection();
      });

      // Edge click
      cy.on('tap', 'edge', function (evt) {
        var edge = evt.target;
        clearNodeSelection();
        if (typeof window.editor !== 'undefined' && window.editor.showEdgeInspector) {
          window.editor.showEdgeInspector(edge.data());
        }
      });

      // Background click -> deselect
      cy.on('tap', function (evt) {
        if (evt.target === cy) {
          clearSelection();
        }
      });

      // Hover tooltip
      var tooltipTimer = null;
      cy.on('mouseover', 'node', function (evt) {
        clearTimeout(tooltipTimer);
        var node = evt.target;
        var preview = node.data('contentPreview') || node.id();
        var nodeType = node.data('type');
        var regEntry = window.TSCore && window.TSCore.KNOT_TYPE_REGISTRY && nodeType
          ? window.TSCore.KNOT_TYPE_REGISTRY[nodeType] : null;
        var typeHint = regEntry && regEntry.description
          ? '[' + regEntry.displayName + '] ' : '';
        var renderedPos = node.renderedPosition();
        var containerRect = container.getBoundingClientRect();
        showTooltip(typeHint + preview, containerRect.left + renderedPos.x, containerRect.top + renderedPos.y);
        // Safety: auto-hide after 4 seconds in case mouseout doesn't fire
        tooltipTimer = setTimeout(hideTooltip, 4000);
      });

      cy.on('mouseout', 'node', function () {
        clearTimeout(tooltipTimer);
        hideTooltip();
      });

      // Hide tooltip on pan, zoom, or tap on background
      cy.on('pan zoom tap', function () {
        clearTimeout(tooltipTimer);
        hideTooltip();
      });

      // Track manual positions on drag and persist
      cy.on('dragfree', 'node', function (evt) {
        var node = evt.target;
        manualPositions[node.id()] = { x: node.position('x'), y: node.position('y') };
        savePositions();
      });

    } catch (err) {
      console.error('Graph render error:', err);
    }

    // Restore viewport on re-render
    if (isRerender && cy && savedPan && savedZoom) {
      cy.zoom(savedZoom);
      cy.pan(savedPan);
    }

    // Hide loading
    if (loading) loading.hidden = true;

    // Render lane labels for initial layout
    renderLaneLabels();

    // Update lane labels on viewport changes
    if (cy) {
      cy.on('viewport', function () { renderLaneLabels(); });
    }

    // Initialize and update minimap
    if (!minimapCanvas) initMinimap();
    setTimeout(updateMinimap, 300);

    // Update minimap on viewport/position changes
    if (cy) {
      cy.on('viewport', function () { updateMinimap(); });
    }

    // Notify editor
    if (typeof window.editor !== 'undefined' && window.editor.onGraphReady) {
      window.editor.onGraphReady();
    }
  }

  // --- Select a node ---
  function selectNode(knotName) {
    if (!cy) return;
    var node = cy.getElementById(knotName);
    if (!node || node.empty()) return;

    // Clear previous
    cy.elements().removeClass('highlighted dimmed');
    cy.elements().unselect();

    // Select and highlight connections
    node.select();
    selectedNode = knotName;

    var connected = node.connectedEdges();
    var neighbors = node.neighborhood();

    connected.addClass('highlighted');

    // Notify editor
    if (typeof window.editor !== 'undefined' && window.editor.showKnotInspector) {
      window.editor.showKnotInspector(knotName);
    }
  }

  function clearNodeSelection() {
    selectedNode = null;
    if (cy) {
      cy.elements().removeClass('highlighted dimmed');
      cy.elements().unselect();
    }
  }

  // --- Multi-selection ---
  function notifySelection() {
    if (!cy) return;
    var selected = cy.nodes(':selected');
    if (selected.length > 1) {
      var names = [];
      selected.forEach(function (n) { names.push(n.id()); });
      selectedNode = null;
      // Highlight all selected edges
      cy.elements().removeClass('highlighted dimmed');
      selected.connectedEdges().addClass('highlighted');
      if (typeof window.editor !== 'undefined' && window.editor.showMultiInspector) {
        window.editor.showMultiInspector(names);
      }
    } else if (selected.length === 1) {
      selectNode(selected[0].id());
    }
  }

  function getSelectedNodes() {
    if (!cy) return [];
    var names = [];
    cy.nodes(':selected').forEach(function (n) { names.push(n.id()); });
    return names;
  }

  // --- Center on knot ---
  function centerOnKnot(knotName, skipAnimate) {
    if (!cy) return;
    var node = cy.getElementById(knotName);
    if (!node || node.empty()) return;

    if (skipAnimate) {
      cy.center(node);
    } else {
      cy.animate({
        center: { eles: node },
        zoom: 1.5,
        duration: 400,
        easing: 'ease-in-out-cubic'
      });
    }

    selectNode(knotName);
  }

  // --- Highlight path ---
  function highlightPath(knotNames) {
    if (!cy || !knotNames || !knotNames.length) return;

    cy.elements().addClass('dimmed').removeClass('highlighted');

    knotNames.forEach(function (name, i) {
      var node = cy.getElementById(name);
      if (node && !node.empty()) {
        node.removeClass('dimmed').addClass('highlighted');

        // Highlight edge to next in path
        if (i < knotNames.length - 1) {
          var nextName = knotNames[i + 1];
          var edges = node.edgesTo(cy.getElementById(nextName));
          edges.removeClass('dimmed').addClass('highlighted');
        }
      }
    });
  }

  // --- Highlight character ---
  function highlightCharacter(characterName) {
    if (!cy || !parsedData) return;
    var knots = parsedData.knots || {};
    var matchingKnots = [];

    Object.keys(knots).forEach(function (name) {
      var knot = knots[name];
      var content = (knot.content || '').toLowerCase();
      if (content.indexOf(characterName.toLowerCase()) !== -1) {
        matchingKnots.push(name);
      }
    });

    if (matchingKnots.length === 0) return;

    cy.elements().addClass('dimmed').removeClass('highlighted');

    matchingKnots.forEach(function (name) {
      var node = cy.getElementById(name);
      if (node && !node.empty()) {
        node.removeClass('dimmed').addClass('highlighted');
        node.connectedEdges().removeClass('dimmed');
      }
    });
  }

  // --- Get selected ---
  function getSelectedNode() {
    return selectedNode;
  }

  // --- Lane labels for timeline/character-lanes ---
  function renderLaneLabels() {
    var container = document.getElementById('lane-labels');
    if (!container) return;
    container.innerHTML = '';

    if (!cy || (currentLayout !== 'timeline' && currentLayout !== 'character-lanes')) return;

    if (currentLayout === 'timeline') {
      // Column headers for each day
      for (var d = 0; d <= 6; d++) {
        // Check if any node exists for this day
        var hasNodes = cy.nodes().some(function (n) { return inferDay(n.id()) === d; });
        if (!hasNodes) continue;

        // Find leftmost node in this day column to position the label
        var dayNodes = cy.nodes().filter(function (n) { return inferDay(n.id()) === d; });
        if (dayNodes.length === 0) continue;

        var bbox = dayNodes.boundingBox();
        var pos = cy.renderer().projectIntoViewport((bbox.x1 + bbox.x2) / 2, bbox.y1 - 20);

        var label = document.createElement('div');
        label.className = 'lane-label';
        label.textContent = d === 0 ? 'Shared' : d === 6 ? 'Endings' : 'Day ' + d;
        label.style.left = pos[0] + 'px';
        label.style.top = '8px';
        label.style.transform = 'translateX(-50%)';
        container.appendChild(label);
      }
    }

    if (currentLayout === 'character-lanes') {
      var laneKeys = buildCharacterLanes();
      var lanes = laneKeys.map(function (k) { return k ? (k.charAt(0).toUpperCase() + k.slice(1)) : 'Other'; });
      lanes.forEach(function (charName, idx) {
        var laneChar = laneKeys[idx];
        var laneNodes = cy.nodes().filter(function (n) { return inferCharacterForLayout(n.id()) === laneChar; });
        if (laneNodes.length === 0) return;

        var bbox = laneNodes.boundingBox();
        var pos = cy.renderer().projectIntoViewport(bbox.x1 - 20, (bbox.y1 + bbox.y2) / 2);

        var label = document.createElement('div');
        label.className = 'lane-label';
        label.textContent = charName;
        label.style.left = '8px';
        label.style.top = pos[1] + 'px';
        label.style.transform = 'translateY(-50%)';
        container.appendChild(label);
      });
    }
  }

  // --- Update layout ---
  function updateLayout(layoutName) {
    if (!cy) return;
    if (layoutName) currentLayout = layoutName;
    manualPositions = {};
    savePositions();
    cy.layout(getLayoutOptions(currentLayout)).run();
    renderLaneLabels();
  }

  function setLayout(layoutName) {
    currentLayout = layoutName;
    updateLayout(layoutName);
  }

  // --- Filter by type ---
  function filterByType(types) {
    hiddenTypes = new Set();
    var allTypes = Object.keys(TYPE_COLORS);

    allTypes.forEach(function (t) {
      if (types.indexOf(t) === -1) {
        hiddenTypes.add(t);
      }
    });

    applyTypeFilter();
  }

  function applyTypeFilter() {
    if (!cy) return;
    cy.nodes().forEach(function (node) {
      var type = node.data('type');
      if (hiddenTypes.has(type)) {
        node.addClass('hidden-type');
      } else {
        node.removeClass('hidden-type');
      }
    });
  }

  // --- Clear selection ---
  function clearSelection() {
    clearNodeSelection();
    if (typeof window.editor !== 'undefined' && window.editor.clearInspector) {
      window.editor.clearInspector();
    }
  }

  // --- Highlight all reachable nodes from a given node (BFS) ---
  function highlightReachableFrom(nodeName) {
    if (!cy) return;
    var startNode = cy.getElementById(nodeName);
    if (!startNode || startNode.empty()) return;

    var visited = {};
    var queue = [nodeName];
    visited[nodeName] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      var node = cy.getElementById(current);
      if (node && !node.empty()) {
        node.outgoers('edge').forEach(function (edge) {
          var targetId = edge.target().id();
          if (!visited[targetId]) {
            visited[targetId] = true;
            queue.push(targetId);
          }
        });
      }
    }

    cy.elements().addClass('dimmed').removeClass('highlighted');

    Object.keys(visited).forEach(function (id) {
      var node = cy.getElementById(id);
      if (node && !node.empty()) {
        node.removeClass('dimmed').addClass('highlighted');
        node.connectedEdges().forEach(function (edge) {
          if (visited[edge.source().id()] && visited[edge.target().id()]) {
            edge.removeClass('dimmed').addClass('highlighted');
          }
        });
      }
    });

    return Object.keys(visited);
  }

  // --- Clear all highlights ---
  function clearHighlights() {
    if (!cy) return;
    cy.elements().removeClass('dimmed').removeClass('highlighted');
  }

  // --- Export graph as PNG ---
  function exportPng() {
    if (!cy) return;
    var pngData = cy.png({ scale: 2, bg: '#1a1a2e', full: true });
    var a = document.createElement('a');
    a.href = pngData;
    a.download = 'story-graph.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // --- Minimap ---
  var minimapCanvas = null;
  var minimapCtx = null;

  function initMinimap() {
    var container = document.getElementById('graph-container');
    if (!container) return;

    minimapCanvas = document.createElement('canvas');
    minimapCanvas.id = 'graph-minimap';
    minimapCanvas.className = 'graph-minimap';
    minimapCanvas.width = 160;
    minimapCanvas.height = 100;
    container.appendChild(minimapCanvas);
    minimapCtx = minimapCanvas.getContext('2d');

    // Convert canvas event position to world coordinates
    function canvasToWorld(e) {
      var rect = minimapCanvas.getBoundingClientRect();
      var w = minimapCanvas.width;
      var h = minimapCanvas.height;
      var canvasX = (e.clientX - rect.left) / rect.width * w;
      var canvasY = (e.clientY - rect.top) / rect.height * h;
      var bb = cy.elements().boundingBox();
      if (bb.w === 0 || bb.h === 0) return null;
      var mmScale = Math.min(w / bb.w, h / bb.h) * 0.9;
      var ox = (w - bb.w * mmScale) / 2 - bb.x1 * mmScale;
      var oy = (h - bb.h * mmScale) / 2 - bb.y1 * mmScale;
      return {
        x: (canvasX - ox) / mmScale,
        y: (canvasY - oy) / mmScale
      };
    }

    function panToWorld(worldX, worldY, animate) {
      var zoom = cy.zoom();
      var ctr = cy.container();
      var panX = ctr.clientWidth / 2 - worldX * zoom;
      var panY = ctr.clientHeight / 2 - worldY * zoom;
      if (animate) {
        cy.animate({ pan: { x: panX, y: panY }, duration: 200, easing: 'ease-in-out-cubic' });
      } else {
        cy.pan({ x: panX, y: panY });
      }
    }

    // Drag state
    var dragging = false;

    minimapCanvas.addEventListener('mousedown', function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (!cy) return;
      dragging = true;
      var world = canvasToWorld(e);
      if (world) panToWorld(world.x, world.y, false);
    });

    minimapCanvas.addEventListener('mousemove', function (e) {
      if (!dragging || !cy) return;
      e.stopPropagation();
      e.preventDefault();
      var world = canvasToWorld(e);
      if (world) panToWorld(world.x, world.y, false);
    });

    document.addEventListener('mouseup', function () {
      dragging = false;
    });

    // Scroll to zoom on minimap
    minimapCanvas.addEventListener('wheel', function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (!cy) return;
      var world = canvasToWorld(e);
      if (!world) return;
      var factor = e.deltaY < 0 ? 1.15 : 0.87;
      var newZoom = Math.min(2.5, Math.max(0.1, cy.zoom() * factor));
      cy.zoom({ level: newZoom, renderedPosition: { x: cy.container().clientWidth / 2, y: cy.container().clientHeight / 2 } });
      panToWorld(world.x, world.y, false);
      updateMinimap();
    }, { passive: false });
  }

  // Helper: convert hex color to rgba string
  function hexToRgba(hex, alpha) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    var r = parseInt(hex.substring(0, 2), 16);
    var g = parseInt(hex.substring(2, 4), 16);
    var b = parseInt(hex.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function updateMinimap() {
    if (!minimapCtx || !cy || cy.nodes().length === 0) {
      if (minimapCanvas) minimapCanvas.style.display = 'none';
      return;
    }

    // Only show minimap for stories with 10+ nodes
    if (cy.nodes().length < 10) {
      minimapCanvas.style.display = 'none';
      return;
    }
    minimapCanvas.style.display = '';

    var w = minimapCanvas.width;
    var h = minimapCanvas.height;
    minimapCtx.clearRect(0, 0, w, h);

    // Theme-aware minimap colors
    var panelColor = getThemeColor('--bg-panel', '#16213e');
    var textColor = getThemeColor('--text', '#e0e0e0');
    minimapCtx.fillStyle = hexToRgba(panelColor, 0.85);
    minimapCtx.fillRect(0, 0, w, h);

    var bb = cy.elements().boundingBox();
    if (bb.w === 0 || bb.h === 0) return;

    var scale = Math.min(w / bb.w, h / bb.h) * 0.9;
    var ox = (w - bb.w * scale) / 2 - bb.x1 * scale;
    var oy = (h - bb.h * scale) / 2 - bb.y1 * scale;

    // Draw edges
    minimapCtx.strokeStyle = hexToRgba(textColor, 0.15);
    minimapCtx.lineWidth = 0.5;
    cy.edges().forEach(function (edge) {
      var sp = edge.source().position();
      var tp = edge.target().position();
      minimapCtx.beginPath();
      minimapCtx.moveTo(sp.x * scale + ox, sp.y * scale + oy);
      minimapCtx.lineTo(tp.x * scale + ox, tp.y * scale + oy);
      minimapCtx.stroke();
    });

    // Draw nodes
    cy.nodes().forEach(function (node) {
      var pos = node.position();
      var x = pos.x * scale + ox;
      var y = pos.y * scale + oy;
      var color = TYPE_COLORS[node.data('type')] || '#95A5A6';
      minimapCtx.fillStyle = node.hasClass('highlighted') ? textColor : color;
      minimapCtx.fillRect(x - 2, y - 2, 4, 4);
    });

    // Draw viewport rectangle
    var ext = cy.extent();
    minimapCtx.strokeStyle = hexToRgba(textColor, 0.5);
    minimapCtx.lineWidth = 1;
    minimapCtx.strokeRect(
      ext.x1 * scale + ox, ext.y1 * scale + oy,
      ext.w * scale, ext.h * scale
    );
  }

  // --- Story statistics ---
  function getStoryStats() {
    if (!parsedData || !parsedData.knots) return null;
    var knots = parsedData.knots;
    var names = Object.keys(knots);
    var totalKnots = names.length;
    var totalChoices = 0;
    var totalWords = 0;
    var endings = [];
    var maxOutgoing = 0;
    var deadEnds = 0;

    names.forEach(function (name) {
      var k = knots[name];
      var choiceCount = (k.choices || []).length;
      totalChoices += choiceCount;
      var outgoing = (k.diverts || []).length + choiceCount;
      if (outgoing > maxOutgoing) maxOutgoing = outgoing;
      if (outgoing === 0) deadEnds++;

      var content = Array.isArray(k.content) ? k.content.join(' ') : (k.content || '');
      totalWords += content.trim().split(/\s+/).filter(function (w) { return w.length > 0; }).length;

      var ktype = k.type || '';
      if (ktype === 'ending') endings.push(name);
    });

    var avgBranching = totalKnots > 0 ? (totalChoices / totalKnots).toFixed(1) : 0;

    return {
      totalKnots: totalKnots,
      totalChoices: totalChoices,
      totalWords: totalWords,
      endings: endings.length,
      avgBranching: avgBranching,
      maxBranching: maxOutgoing,
      deadEnds: deadEnds
    };
  }

  // --- Apply theme to graph ---
  function applyTheme() {
    refreshThemeColors();
    if (cy) {
      cy.batch(function () {
        // Update node data colors to match new theme
        cy.nodes().forEach(function (node) {
          node.data('color', TYPE_COLORS[node.data('type')] || TYPE_COLORS.utility);
        });
      });
      // Refresh stylesheet with new theme colors
      cy.style(getStylesheet());
    }
    updateMinimap();
  }

  // --- Expose API ---
  // Pre-set a node's position for the next render (used when creating knots at specific canvas locations)
  function setNodePosition(nodeId, pos) {
    manualPositions[nodeId] = pos;
  }

  function setFontSize(delta) {
    graphFontSize = Math.max(6, Math.min(14, graphFontSize + delta));
    try { localStorage.setItem(GRAPH_FONT_SIZE_KEY, graphFontSize); } catch (e) { /* ignore */ }
    if (cy) {
      cy.style().selector('node').style('font-size', graphFontSize).update();
      cy.style().selector('edge').style('font-size', Math.max(6, graphFontSize - 1)).update();
    }
  }

  window.storyGraph = {
    render: render,
    centerOnKnot: centerOnKnot,
    highlightPath: highlightPath,
    highlightCharacter: highlightCharacter,
    getSelectedNode: getSelectedNode,
    getSelectedNodes: getSelectedNodes,
    updateLayout: updateLayout,
    setLayout: setLayout,
    filterByType: filterByType,
    clearSelection: clearSelection,
    getCy: function () { return cy; },
    highlightReachableFrom: highlightReachableFrom,
    clearHighlights: clearHighlights,
    exportPng: exportPng,
    initMinimap: initMinimap,
    updateMinimap: updateMinimap,
    getStoryStats: getStoryStats,
    applyTheme: applyTheme,
    setNodePosition: setNodePosition,
    setFontSize: setFontSize
  };

})();
