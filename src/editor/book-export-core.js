/* ============================================================
   TellStory — Book Export Core
   Story traversal, linearization, scene capture, content assembly.
   Transforms interactive Ink stories into a format-neutral book model.
   Exposes: window.bookExportCore
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;

  // ── Book Presets ──────────────────────────────────────────

  var BOOK_PRESETS = {
    'children': {
      name: "Children's Picture Book",
      pageSize: { w: 203.2, h: 203.2 },           // 8x8 inches in mm
      margins: { top: 12.7, bottom: 12.7, inner: 12.7, outer: 12.7 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Helvetica', bodySize: 18, headingSize: 28, lineHeight: 1.8 },
      imageSettings: { include: true, quality: 0.90, placement: 'full-page', maxHeight: 80 },
      linearization: 'longestPath'
    },
    'illustrated': {
      name: 'Illustrated Novel',
      pageSize: { w: 152.4, h: 228.6 },           // 6x9 inches
      margins: { top: 12.7, bottom: 12.7, inner: 19.05, outer: 12.7 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 18, lineHeight: 1.5 },
      imageSettings: { include: true, quality: 0.85, placement: 'chapter-header', maxHeight: 50 },
      linearization: 'longestPath'
    },
    'cyoa': {
      name: 'Choose Your Adventure',
      pageSize: { w: 139.7, h: 215.9 },           // 5.5x8.5 inches
      margins: { top: 12.7, bottom: 12.7, inner: 19.05, outer: 12.7 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 16, lineHeight: 1.5 },
      imageSettings: { include: true, quality: 0.80, placement: 'section-top', maxHeight: 35 },
      linearization: 'cyoa'
    },
    'comic': {
      name: 'Comic / Graphic Novel',
      pageSize: { w: 168.3, h: 260.35 },          // 6.625x10.25 inches
      margins: { top: 6.35, bottom: 6.35, inner: 6.35, outer: 6.35 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Helvetica', bodySize: 10, headingSize: 14, lineHeight: 1.3 },
      imageSettings: { include: true, quality: 0.90, placement: 'full-page', maxHeight: 95 },
      linearization: 'longestPath'
    },
    'visual-novel': {
      name: 'Visual Novel',
      pageSize: { w: 152.4, h: 228.6 },           // 6x9 inches
      margins: { top: 12.7, bottom: 12.7, inner: 19.05, outer: 12.7 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 16, lineHeight: 1.5 },
      imageSettings: { include: true, quality: 0.85, placement: 'inline', maxHeight: 40 },
      linearization: 'longestPath'
    },
    'text-only': {
      name: 'Text Only',
      pageSize: { w: 139.7, h: 215.9 },           // 5.5x8.5 inches
      margins: { top: 12.7, bottom: 12.7, inner: 19.05, outer: 12.7 },
      typography: { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 18, lineHeight: 1.5 },
      imageSettings: { include: false, quality: 0.80, placement: 'none', maxHeight: 0 },
      linearization: 'longestPath'
    }
  };

  var PAGE_SIZES = {
    '6x9':     { w: 152.4,  h: 228.6,  label: '6" x 9" (KDP Standard)' },
    '5.5x8.5': { w: 139.7,  h: 215.9,  label: '5.5" x 8.5" (KDP Small)' },
    '8.5x11':  { w: 215.9,  h: 279.4,  label: '8.5" x 11" (Letter)' },
    '8x8':     { w: 203.2,  h: 203.2,  label: '8" x 8" (Square)' },
    '10x8':    { w: 254.0,  h: 203.2,  label: '10" x 8" (Landscape)' },
    'a5':      { w: 148.0,  h: 210.0,  label: 'A5' }
  };

  // ── Readiness Check ──────────────────────────────────────

  function runReadinessCheck(parsedData) {
    if (!parsedData || !parsedData.knots) {
      return { issues: [{ severity: 'error', message: 'No story loaded' }], stats: {} };
    }

    var knots = parsedData.knots;
    var knotNames = Object.keys(knots);
    var startKnot = parsedData.startKnot || 'start';
    var issues = [];

    // BFS to find all reachable knots
    var reachable = bfsReachable(parsedData);

    // Check for endings
    var endingCount = 0;
    var noEndingPaths = [];
    for (var i = 0; i < reachable.length; i++) {
      var k = knots[reachable[i]];
      if (!k) continue;
      var isEnding = k.type === 'ending' ||
        (k.diverts && (k.diverts.indexOf('END') !== -1 || k.diverts.indexOf('DONE') !== -1));
      if (isEnding) endingCount++;
      // Leaf node with no choices and no diverts to other knots
      var hasOutgoing = (k.choices && k.choices.length > 0) ||
        (k.diverts && k.diverts.filter(function (d) { return d !== 'END' && d !== 'DONE' && knots[d]; }).length > 0);
      if (!hasOutgoing && !isEnding) {
        noEndingPaths.push(reachable[i]);
      }
    }

    if (noEndingPaths.length > 0) {
      issues.push({ severity: 'warning', message: noEndingPaths.length + ' path(s) have no ending', knotNames: noEndingPaths });
    }

    // Detect loops
    var loops = detectLoops(parsedData, reachable);
    if (loops.length > 0) {
      issues.push({ severity: 'warning', message: loops.length + ' loop(s) detected — each knot visited once per path', knotNames: loops });
    }

    // Variable-dependent text
    var varKnots = [];
    for (var v = 0; v < reachable.length; v++) {
      var vk = knots[reachable[v]];
      if (vk && vk.conditionals && vk.conditionals.length > 0) {
        varKnots.push(reachable[v]);
      }
    }
    if (varKnots.length > 0) {
      issues.push({ severity: 'info', message: varKnots.length + ' knot(s) use conditional text — defaults will be used', knotNames: varKnots });
    }

    // Scenes missing
    var missingScenes = 0;
    for (var s = 0; s < reachable.length; s++) {
      if (!window.designerData || !window.designerData.getScene(reachable[s])) {
        missingScenes++;
      }
    }
    if (missingScenes > 0) {
      issues.push({ severity: 'info', message: missingScenes + ' of ' + reachable.length + ' knots have no designed scene — text only' });
    }

    // Estimate paths and pages
    var pathCount = estimatePathCount(parsedData, reachable);
    var estimatedPages = Math.max(reachable.length, Math.round(reachable.length * 2.5));

    issues.push({
      severity: 'info',
      message: reachable.length + ' knots, ~' + pathCount + ' distinct paths, ~' + estimatedPages + ' estimated pages'
    });

    return {
      issues: issues,
      stats: {
        knots: reachable.length,
        reachableKnots: reachable,
        paths: pathCount,
        estimatedPages: estimatedPages,
        endings: endingCount,
        missingScenes: missingScenes
      }
    };
  }

  // ── BFS Traversal ────────────────────────────────────────

  function bfsReachable(parsedData) {
    var knots = parsedData.knots;
    var startKnot = parsedData.startKnot || 'start';
    var visited = {};
    var queue = [];
    var ordered = [];

    if (knots[startKnot]) {
      queue.push(startKnot);
      visited[startKnot] = true;
    }

    while (queue.length > 0) {
      var current = queue.shift();
      ordered.push(current);
      var knot = knots[current];
      if (!knot) continue;

      // Choices first, then diverts
      if (knot.choices) {
        for (var i = 0; i < knot.choices.length; i++) {
          var t = knot.choices[i].target;
          if (t && knots[t] && !visited[t]) {
            visited[t] = true;
            queue.push(t);
          }
        }
      }
      if (knot.diverts) {
        for (var d = 0; d < knot.diverts.length; d++) {
          var dt = knot.diverts[d];
          if (dt && knots[dt] && !visited[dt]) {
            visited[dt] = true;
            queue.push(dt);
          }
        }
      }
    }

    return ordered;
  }

  // ── Loop Detection ───────────────────────────────────────

  function detectLoops(parsedData, reachable) {
    var knots = parsedData.knots;
    var loopKnots = [];
    var visited = {};
    var stack = {};

    function dfs(name) {
      visited[name] = true;
      stack[name] = true;
      var k = knots[name];
      if (!k) return;

      var neighbors = getNeighbors(k, knots);
      for (var i = 0; i < neighbors.length; i++) {
        if (stack[neighbors[i]]) {
          if (loopKnots.indexOf(neighbors[i]) === -1) loopKnots.push(neighbors[i]);
        } else if (!visited[neighbors[i]]) {
          dfs(neighbors[i]);
        }
      }
      stack[name] = false;
    }

    for (var i = 0; i < reachable.length; i++) {
      if (!visited[reachable[i]]) dfs(reachable[i]);
    }
    return loopKnots;
  }

  function getNeighbors(knot, allKnots) {
    var neighbors = [];
    if (knot.choices) {
      for (var i = 0; i < knot.choices.length; i++) {
        var t = knot.choices[i].target;
        if (t && allKnots[t]) neighbors.push(t);
      }
    }
    if (knot.diverts) {
      for (var d = 0; d < knot.diverts.length; d++) {
        var dt = knot.diverts[d];
        if (dt && dt !== 'END' && dt !== 'DONE' && allKnots[dt]) neighbors.push(dt);
      }
    }
    return neighbors;
  }

  function estimatePathCount(parsedData, reachable) {
    var knots = parsedData.knots;
    var count = 0;
    var MAX = 1000;

    function dfs(name, visited) {
      if (count >= MAX) return;
      var k = knots[name];
      if (!k) return;

      var neighbors = getNeighbors(k, knots);
      if (neighbors.length === 0) {
        count++;
        return;
      }

      for (var i = 0; i < neighbors.length; i++) {
        if (count >= MAX) return;
        if (!visited[neighbors[i]]) {
          visited[neighbors[i]] = true;
          dfs(neighbors[i], visited);
          visited[neighbors[i]] = false;
        }
      }
    }

    var startKnot = parsedData.startKnot || 'start';
    var visited = {};
    visited[startKnot] = true;
    dfs(startKnot, visited);
    return count >= MAX ? MAX + '+' : count;
  }

  // ── Linearization ────────────────────────────────────────

  function linearize(parsedData, mode, options) {
    var opts = options || {};

    switch (mode) {
      case 'longestPath':
        return linearizeLongestPath(parsedData);
      case 'allPaths':
        return linearizeAllPaths(parsedData, opts.maxPaths || 50);
      case 'cyoa':
        return linearizeCYOA(parsedData);
      case 'singlePath':
        return linearizeSinglePath(parsedData, opts.knotSequence || []);
      default:
        return linearizeLongestPath(parsedData);
    }
  }

  // ── Longest Path ─────────────────────────────────────────

  function linearizeLongestPath(parsedData) {
    var knots = parsedData.knots;
    var startKnot = parsedData.startKnot || 'start';
    var bestPath = [];

    function dfs(name, path, visited) {
      if (!knots[name] || visited[name]) {
        if (path.length > bestPath.length) bestPath = path.slice();
        return;
      }

      visited[name] = true;
      path.push(name);

      var neighbors = getNeighbors(knots[name], knots);
      if (neighbors.length === 0) {
        if (path.length > bestPath.length) bestPath = path.slice();
      } else {
        for (var i = 0; i < neighbors.length; i++) {
          dfs(neighbors[i], path, visited);
        }
      }

      path.pop();
      visited[name] = false;
    }

    dfs(startKnot, [], {});

    return {
      mode: 'longestPath',
      paths: [bestPath],
      chapters: buildChaptersFromPath(bestPath, parsedData)
    };
  }

  // ── All Paths ────────────────────────────────────────────

  function linearizeAllPaths(parsedData, maxPaths) {
    var knots = parsedData.knots;
    var startKnot = parsedData.startKnot || 'start';
    var allPaths = [];

    function dfs(name, path, visited) {
      if (allPaths.length >= maxPaths) return;
      if (!knots[name] || visited[name]) return;

      visited[name] = true;
      path.push(name);

      var k = knots[name];
      var neighbors = getNeighbors(k, knots);
      var isEnding = k.type === 'ending' ||
        (k.diverts && (k.diverts.indexOf('END') !== -1 || k.diverts.indexOf('DONE') !== -1));

      if (neighbors.length === 0 || isEnding) {
        allPaths.push(path.slice());
      }

      if (neighbors.length > 0) {
        for (var i = 0; i < neighbors.length; i++) {
          dfs(neighbors[i], path, visited);
        }
      }

      path.pop();
      visited[name] = false;
    }

    dfs(startKnot, [], {});

    // Build chapters per path
    var chaptersArr = [];
    for (var p = 0; p < allPaths.length; p++) {
      var pathChapters = buildChaptersFromPath(allPaths[p], parsedData);
      // Prefix chapter titles with path number
      for (var c = 0; c < pathChapters.length; c++) {
        pathChapters[c].pathIndex = p;
      }
      chaptersArr = chaptersArr.concat(pathChapters);
    }

    return {
      mode: 'allPaths',
      paths: allPaths,
      chapters: chaptersArr
    };
  }

  // ── CYOA ────────────────────────────────────────────────

  function linearizeCYOA(parsedData) {
    // BFS all reachable knots
    var ordered = bfsReachable(parsedData);

    // Shuffle non-start knots for CYOA page unpredictability
    var startKnot = ordered[0];
    var rest = ordered.slice(1);
    for (var i = rest.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = rest[i];
      rest[i] = rest[j];
      rest[j] = temp;
    }
    var shuffled = [startKnot].concat(rest);

    // Assign page numbers (1-indexed)
    var pageMap = {};
    for (var p = 0; p < shuffled.length; p++) {
      pageMap[shuffled[p]] = p + 1;
    }

    // Build chapters with CYOA page references
    var chapters = [];
    for (var k = 0; k < shuffled.length; k++) {
      var knotName = shuffled[k];
      var chapter = buildChapter(knotName, parsedData, k);
      chapter.pageNumber = pageMap[knotName];
      chapter.isCYOA = true;

      // Resolve choice targets to page numbers
      if (chapter.choices) {
        for (var ci = 0; ci < chapter.choices.length; ci++) {
          var target = chapter.choices[ci].targetKnot;
          chapter.choices[ci].targetPage = pageMap[target] || null;
        }
      }

      chapters.push(chapter);
    }

    return {
      mode: 'cyoa',
      paths: [shuffled],
      chapters: chapters,
      pageMap: pageMap
    };
  }

  // ── Single Path ──────────────────────────────────────────

  function linearizeSinglePath(parsedData, knotSequence) {
    if (!knotSequence || knotSequence.length === 0) {
      return linearizeLongestPath(parsedData);
    }
    return {
      mode: 'singlePath',
      paths: [knotSequence],
      chapters: buildChaptersFromPath(knotSequence, parsedData)
    };
  }

  // ── Chapter Building ────────────────────────────────────

  function buildChaptersFromPath(path, parsedData) {
    var chapters = [];
    for (var i = 0; i < path.length; i++) {
      chapters.push(buildChapter(path[i], parsedData, i));
    }
    return chapters;
  }

  function buildChapter(knotName, parsedData, index) {
    var knot = parsedData.knots[knotName];
    if (!knot) {
      return {
        id: 'ch_' + index,
        knotName: knotName,
        title: knotName,
        paragraphs: [],
        choices: [],
        speaker: null,
        type: 'plot',
        imageDataUrl: null
      };
    }

    // Extract clean paragraphs from knot content
    var paragraphs = extractParagraphs(knot);

    // Extract choice info
    var choices = [];
    if (knot.choices) {
      for (var i = 0; i < knot.choices.length; i++) {
        choices.push({
          text: knot.choices[i].text || '',
          targetKnot: knot.choices[i].target || null,
          targetPage: null,
          targetChapterId: null
        });
      }
    }

    // Parse tags for speaker info
    var speaker = null;
    var day = null;
    if (knot.tags) {
      for (var t = 0; t < knot.tags.length; t++) {
        var tag = knot.tags[t];
        var tagLower = tag.toLowerCase().trim();
        if (tagLower.indexOf('character:') === 0 || tagLower.indexOf('speaker:') === 0) {
          speaker = tag.split(':')[1].trim();
        }
        if (tagLower.indexOf('day:') === 0) {
          day = tag.split(':')[1].trim();
        }
      }
    }

    // Build display title
    var title = getChapterTitle(knotName, knot);

    return {
      id: 'ch_' + index,
      knotName: knotName,
      title: title,
      paragraphs: paragraphs,
      choices: choices,
      speaker: speaker,
      day: day,
      type: knot.type || 'plot',
      imageDataUrl: null
    };
  }

  function getChapterTitle(knotName, knot) {
    // Check for DISPLAY_NAME tag
    if (knot.tags) {
      for (var i = 0; i < knot.tags.length; i++) {
        if (knot.tags[i].toLowerCase().indexOf('display_name:') === 0) {
          return knot.tags[i].split(':').slice(1).join(':').trim();
        }
      }
    }
    // Convert knot name to title case
    return knotName.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function extractParagraphs(knot) {
    if (!knot.content || !Array.isArray(knot.content)) return [];
    var paragraphs = [];
    for (var i = 0; i < knot.content.length; i++) {
      var line = knot.content[i];
      if (!line || typeof line !== 'string') continue;
      var trimmed = line.trim();
      // Skip Ink syntax lines
      if (trimmed === '' ||
          trimmed.indexOf('//') === 0 ||
          trimmed.indexOf('~') === 0 ||
          trimmed.indexOf('#') === 0 ||
          trimmed.indexOf('->') === 0 ||
          trimmed.indexOf('*') === 0 ||
          trimmed.indexOf('+') === 0 ||
          trimmed.indexOf('{') === 0) continue;
      paragraphs.push(trimmed);
    }
    return paragraphs;
  }

  // ── Ink Runtime Content Collection ──────────────────────

  function collectContentViaInk(knotName, parsedData, callback) {
    try {
      var source = window.storyExport.generateInk(parsedData);
      var story = window.designerRenderer.compileInk(source);

      // Navigate to the target knot
      story.ChoosePathString(knotName);

      var content = window.designerRenderer.collectKnotContent(story);
      callback(null, content);
    } catch (e) {
      callback(e, null);
    }
  }

  // ── Scene Image Capture ─────────────────────────────────

  function captureSceneImage(knotName, parsedData, callback) {
    if (!window.html2canvas) {
      callback(null, null);
      return;
    }

    var scene = window.designerData && window.designerData.getScene(knotName);
    if (!scene) {
      callback(null, null);
      return;
    }

    // Create offscreen container
    var container = document.createElement('div');
    container.className = 'ds-scene-container';
    container.style.cssText = 'position:absolute;left:-9999px;top:0;width:1280px;height:720px;overflow:hidden;';
    document.body.appendChild(container);

    try {
      var source = window.storyExport.generateInk(parsedData);
      var story = window.designerRenderer.compileInk(source);

      // Navigate to target knot
      try {
        story.ChoosePathString(knotName);
      } catch (navErr) {
        // Some knots may not be directly navigable; skip
      }

      window.designerRenderer.prewarmScene(scene, function () {
        try {
          window.designerRenderer.renderScene(container, scene, story, { editMode: false });
        } catch (renderErr) {
          document.body.removeChild(container);
          callback(null, null);
          return;
        }

        // Give DOM a moment to settle, then capture
        setTimeout(function () {
          window.html2canvas(container, {
            width: 1280,
            height: 720,
            scale: 2,
            useCORS: true,
            logging: false
          }).then(function (canvas) {
            var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            document.body.removeChild(container);
            callback(null, dataUrl);
          }).catch(function (err) {
            document.body.removeChild(container);
            callback(null, null);
          });
        }, 100);
      });
    } catch (e) {
      document.body.removeChild(container);
      callback(null, null);
    }
  }

  function captureAllScenes(knotNames, options, progressCb, doneCb) {
    var images = {};
    var idx = 0;
    var parsedData = state.parsedData;
    var quality = (options && options.quality) || 0.85;

    function captureNext() {
      if (idx >= knotNames.length) {
        doneCb(null, images);
        return;
      }

      var knotName = knotNames[idx];
      if (progressCb) progressCb(idx, knotNames.length, 'Capturing scene: ' + knotName);

      captureSceneImage(knotName, parsedData, function (err, dataUrl) {
        if (dataUrl) images[knotName] = dataUrl;
        idx++;
        // Use setTimeout to avoid blocking UI
        setTimeout(captureNext, 10);
      });
    }

    captureNext();
  }

  // ── Auto-Detect Preset ──────────────────────────────────

  function autoDetectPreset() {
    var styleDoc = window.designerStyleDoc && window.designerStyleDoc.getStyleDoc();
    if (!styleDoc || !styleDoc.preset) return 'illustrated';

    var presetMap = {
      'visual-novel': 'illustrated',
      'comic': 'comic',
      'text-adventure': 'text-only',
      'point-and-click': 'illustrated',
      'cinematic': 'visual-novel'
    };

    return presetMap[styleDoc.preset] || 'illustrated';
  }

  // ── Auto-populate Credits ───────────────────────────────

  function autoPopulateCredits(callback) {
    var credits = [];

    if (!window.assetStore) {
      callback(credits);
      return;
    }

    window.assetStore.getAll(function (assets) {
      if (!assets) { callback(credits); return; }

      for (var i = 0; i < assets.length; i++) {
        var asset = assets[i];
        var credit = {
          type: 'auto',
          name: asset.name || 'Untitled Asset',
          category: asset.category || 'image',
          source: asset.source === 'url' ? 'External' : (asset.source === 'file' ? 'Uploaded' : 'Imported'),
          url: asset.sourceUrl || null
        };
        credits.push(credit);
      }

      callback(credits);
    });
  }

  // ── Assemble Full Book Model ────────────────────────────

  function assembleBook(parsedData, bookConfig, progressCb, doneCb) {
    if (!parsedData || !parsedData.knots) {
      doneCb(new Error('No story loaded'), null);
      return;
    }

    var config = bookConfig || {};
    var mode = config.linearization || 'longestPath';

    // Step 1: Linearize
    if (progressCb) progressCb(0, 4, 'Analyzing story structure...');
    var result = linearize(parsedData, mode, config);
    var chapters = result.chapters;

    // Step 2: Collect content via Ink runtime for better text (optional enhancement)
    if (progressCb) progressCb(1, 4, 'Collecting chapter content...');

    // Resolve chapter cross-references for non-CYOA modes
    if (mode !== 'cyoa') {
      var chapterByKnot = {};
      for (var ci = 0; ci < chapters.length; ci++) {
        chapterByKnot[chapters[ci].knotName] = chapters[ci].id;
      }
      for (var cj = 0; cj < chapters.length; cj++) {
        var ch = chapters[cj];
        if (ch.choices) {
          for (var ck = 0; ck < ch.choices.length; ck++) {
            ch.choices[ck].targetChapterId = chapterByKnot[ch.choices[ck].targetKnot] || null;
          }
        }
      }
    }

    // Step 3: Capture scene images if enabled
    if (config.imageSettings && config.imageSettings.include) {
      if (progressCb) progressCb(2, 4, 'Capturing scene images...');
      var knotNames = chapters.map(function (ch) { return ch.knotName; });

      captureAllScenes(knotNames, config.imageSettings, function (idx, total, msg) {
        if (progressCb) progressCb(2, 4, msg);
      }, function (err, images) {
        // Attach images to chapters
        for (var im = 0; im < chapters.length; im++) {
          chapters[im].imageDataUrl = images[chapters[im].knotName] || null;
        }
        finishAssembly();
      });
    } else {
      finishAssembly();
    }

    function finishAssembly() {
      if (progressCb) progressCb(3, 4, 'Assembling book...');

      // Build front matter
      var frontMatter = {
        coverImage: config.coverImage || null,
        title: config.title || getStoryTitle(),
        subtitle: config.subtitle || '',
        author: config.author || '',
        publisher: config.publisher || '',
        isbn: config.isbn || '',
        copyrightYear: new Date().getFullYear(),
        dedication: config.dedication || '',
        tocEntries: chapters.map(function (ch, idx) {
          return { title: ch.title, pageNumber: ch.pageNumber || (idx + 1) };
        })
      };

      // Build back matter
      var backMatter = {
        credits: config.credits || [],
        aboutAuthor: config.aboutAuthor || { bio: '', photoDataUrl: null },
        alsoBy: config.alsoBy || []
      };

      var bookModel = {
        title: frontMatter.title,
        author: frontMatter.author,
        coverImage: frontMatter.coverImage,
        frontMatter: frontMatter,
        backMatter: backMatter,
        chapters: chapters,
        metadata: {
          totalPages: estimateTotalPages(chapters, config),
          totalImages: chapters.filter(function (ch) { return !!ch.imageDataUrl; }).length,
          mode: mode,
          pageMap: result.pageMap || null
        }
      };

      if (progressCb) progressCb(4, 4, 'Done');
      doneCb(null, bookModel);
    }
  }

  function getStoryTitle() {
    // Try to get from filename or variables
    if (state.parsedData && state.parsedData.variables && state.parsedData.variables.title) {
      return state.parsedData.variables.title.initial || 'Untitled Story';
    }
    if (state.fileName) {
      return state.fileName.replace(/\.ink$/i, '').replace(/_/g, ' ');
    }
    return 'Untitled Story';
  }

  function estimateTotalPages(chapters, config) {
    var pages = 4; // front matter (cover, title, copyright, TOC)
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      // Rough estimate: 1 page per chapter heading + ~250 words per page
      var wordCount = 0;
      for (var p = 0; p < ch.paragraphs.length; p++) {
        wordCount += ch.paragraphs[p].split(/\s+/).length;
      }
      pages += Math.max(1, Math.ceil(wordCount / 250));
      if (ch.imageDataUrl) pages += 1; // Image takes about a page
    }
    pages += 2; // back matter (credits, about)
    return pages;
  }

  // ── Default Book Config ─────────────────────────────────

  function createDefaultConfig(presetId) {
    var preset = BOOK_PRESETS[presetId] || BOOK_PRESETS['illustrated'];
    return {
      preset: presetId || 'illustrated',
      format: 'pdf',
      title: getStoryTitle(),
      subtitle: '',
      author: '',
      publisher: '',
      isbn: '',
      coverImage: null,
      dedication: '',
      aboutAuthor: { bio: '', photoAssetRef: null },
      alsoBy: [],
      credits: [],
      autoCredits: true,
      pageSize: { w: preset.pageSize.w, h: preset.pageSize.h },
      margins: { top: preset.margins.top, bottom: preset.margins.bottom, inner: preset.margins.inner, outer: preset.margins.outer },
      linearization: preset.linearization,
      typography: {
        headingFont: preset.typography.headingFont,
        bodyFont: preset.typography.bodyFont,
        bodySize: preset.typography.bodySize,
        headingSize: preset.typography.headingSize,
        lineHeight: preset.typography.lineHeight
      },
      imageSettings: {
        include: preset.imageSettings.include,
        quality: preset.imageSettings.quality,
        placement: preset.imageSettings.placement,
        maxHeight: preset.imageSettings.maxHeight
      },
      cyoa: {
        shufflePages: true,
        choiceBoxStyle: 'bordered',
        referenceFormat: 'Turn to page {N}'
      },
      chapterOverrides: {},
      chapters: []
    };
  }

  // ── Public API ───────────────────────────────────────────

  window.bookExportCore = {
    BOOK_PRESETS: BOOK_PRESETS,
    PAGE_SIZES: PAGE_SIZES,
    runReadinessCheck: runReadinessCheck,
    linearize: linearize,
    bfsReachable: bfsReachable,
    collectContentViaInk: collectContentViaInk,
    captureSceneImage: captureSceneImage,
    captureAllScenes: captureAllScenes,
    assembleBook: assembleBook,
    autoDetectPreset: autoDetectPreset,
    autoPopulateCredits: autoPopulateCredits,
    createDefaultConfig: createDefaultConfig,
    getStoryTitle: getStoryTitle,
    extractParagraphs: extractParagraphs,
    getChapterTitle: getChapterTitle
  };

  console.log('[TellStory] book-export-core.js loaded');
})();
