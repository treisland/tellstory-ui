/* ============================================================
   TellStory Publish Workspace
   Book/Manuscript Mode for text-first Kindle workflow.
   Exposes: window.publishWorkspace
   ============================================================ */
(function () {
  'use strict';

  var project = null;
  var selectedId = null;
  var outlineItems = [];
  var els = {};
  var initialized = false;
  var saveTimer = null;
  var publishView = 'writing';

  function $(id) { return document.getElementById(id); }
  function model() { return window.publishModel; }
  function esc(value) { return window.TSCore && window.TSCore.escapeHtml ? window.TSCore.escapeHtml(value || '') : String(value || ''); }

  function init() {
    if (initialized) return;
    initialized = true;
    cacheEls();
    bindEvents();
    project = model().load();
    outlineItems = model().extractOutline(project);
    selectedId = outlineItems.length ? outlineItems[0].id : null;
    publishView = loadPublishView();
    applyPublishView();
    if (window.workspace) {
      window.workspace.onActivate('publish', function () { applyPublishView(); refresh(true); });
    }
    if (window.TSCore && window.TSCore.on) {
      window.TSCore.on('story:loaded', handleStoryLoaded);
      window.TSCore.on('scene:loaded', function () { refresh(false); });
    }
    refresh(true);
    console.log('[TellStory] publish-workspace.js initialized');
  }

  function cacheEls() {
    els.outline = $('publish-outline-list');
    els.stats = $('publish-stats');
    els.editor = $('publish-editor');
    els.preview = $('publish-preview');
    els.empty = $('publish-empty');
    els.chapterTitle = $('publish-chapter-title');
    els.chapterInclude = $('publish-chapter-include');
    els.chapterStatus = $('publish-chapter-status');
    els.title = $('publish-book-title');
    els.subtitle = $('publish-book-subtitle');
    els.author = $('publish-book-author');
    els.series = $('publish-book-series');
    els.volume = $('publish-book-volume');
    els.description = $('publish-book-description');
    els.copyright = $('publish-book-copyright');
    els.frontMatter = $('publish-front-matter');
    els.backMatter = $('publish-back-matter');
    els.container = $('publish-container');
  }

  function bindEvents() {
    var map = {
      'publish-import-story': importFromStory,
      'publish-empty-import': importFromStory,
      'publish-add-chapter': addChapter,
      'publish-empty-add': addChapter,
      'publish-save': saveNow,
      'publish-export-md': function () { download('markdown'); },
      'publish-export-html': function () { download('html'); },
      'publish-export-doc': function () { download('doc'); },
      'publish-export-docx': function () { download('docx'); },
      'publish-export-text': function () { download('text'); },
      'publish-view-writing': function () { setPublishView('writing'); },
      'publish-view-publishing': function () { setPublishView('publishing'); }
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('click', map[id]);
    });
    bindPanelCollapse('btn-collapse-publish-left', 'publish-outline-panel', 'left');
    bindPanelCollapse('btn-collapse-publish-right', 'publish-settings-panel', 'right');
    if (els.outline) {
      els.outline.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-publish-heading]');
        if (!btn) return;
        selectHeading(btn.getAttribute('data-publish-heading'));
      });
    }
    if (els.editor) els.editor.addEventListener('input', function () {
      project.manuscriptMarkdown = els.editor.value;
      outlineItems = model().extractOutline(project);
      selectedId = currentHeadingFromCursor() || (outlineItems.length ? outlineItems[0].id : null);
      scheduleSave();
      renderPreview();
      renderStats();
      renderOutline();
      renderHeadingToolbar();
    });
    if (els.editor) els.editor.addEventListener('click', updateCurrentHeadingFromCursor);
    if (els.editor) els.editor.addEventListener('keyup', updateCurrentHeadingFromCursor);
    if (els.chapterTitle) els.chapterTitle.addEventListener('change', function () {
      renameCurrentHeading(els.chapterTitle.value.trim());
    });
    if (els.chapterInclude) els.chapterInclude.addEventListener('change', function () {
      setCurrentHeadingMeta({ include: !!els.chapterInclude.checked });
    });
    if (els.chapterStatus) els.chapterStatus.addEventListener('change', function () {
      setCurrentHeadingMeta({ status: els.chapterStatus.value });
    });
    ['title','subtitle','author','series','volume','description','copyright'].forEach(function (key) {
      var el = els[key];
      if (!el) return;
      el.addEventListener('input', function () {
        project.metadata[key] = el.value;
        scheduleSave();
        renderPreview();
        renderStats();
      });
    });
    if (els.frontMatter) els.frontMatter.addEventListener('input', function () {
      project.frontMatter = els.frontMatter.value;
      scheduleSave();
      renderPreview();
      renderStats();
    });
    if (els.backMatter) els.backMatter.addEventListener('input', function () {
      project.backMatter = els.backMatter.value;
      scheduleSave();
      renderPreview();
      renderStats();
    });
  }

  function bindPanelCollapse(buttonId, panelId, side) {
    var btn = $(buttonId);
    var panel = $(panelId);
    if (!btn || !panel) return;
    btn.addEventListener('click', function () {
      panel.classList.toggle('collapsed');
      syncPanelArrows();
    });
  }

  function syncPanelArrow(buttonId, panelId, side) {
    var btn = $(buttonId);
    var panel = $(panelId);
    if (!btn || !panel) return;
    var svg = btn.querySelector('svg path');
    if (!svg) return;
    var collapsed = panel.classList.contains('collapsed');
    if (side === 'left') {
      svg.setAttribute('d', collapsed ? 'M5 2l5 5-5 5V2z' : 'M9 2L4 7l5 5V2z');
    } else {
      svg.setAttribute('d', collapsed ? 'M9 2L4 7l5 5V2z' : 'M5 2l5 5-5 5V2z');
    }
  }

  function syncPanelArrows() {
    syncPanelArrow('btn-collapse-publish-left', 'publish-outline-panel', 'left');
    syncPanelArrow('btn-collapse-publish-right', 'publish-settings-panel', 'right');
  }

  function loadPublishView() {
    try { return localStorage.getItem('tellstory_publish_view') || 'writing'; } catch (e) { return 'writing'; }
  }

  function savePublishView(view) {
    try { localStorage.setItem('tellstory_publish_view', view); } catch (e) {}
  }

  function setPublishView(view) {
    publishView = view === 'publishing' ? 'publishing' : 'writing';
    savePublishView(publishView);
    applyPublishView();
  }

  function applyPublishView() {
    var app = document.getElementById('app-layout');
    if (app) app.setAttribute('data-publish-view', publishView);
    if (els.container) els.container.setAttribute('data-publish-view', publishView);
    var buttons = document.querySelectorAll('[data-publish-view]');
    for (var i = 0; i < buttons.length; i++) {
      var val = buttons[i].getAttribute('data-publish-view');
      buttons[i].classList.toggle('active', val === publishView);
      buttons[i].setAttribute('aria-pressed', val === publishView ? 'true' : 'false');
    }
    syncPanelArrows();
  }

  function handleStoryLoaded() {
    clearTimeout(saveTimer);
    project = model().load();
    project = model().normalizeProject(project);
    outlineItems = model().extractOutline(project);
    selectedId = outlineItems.length ? outlineItems[0].id : null;
    renderAll();
  }

  function refresh(loadFresh) {
    if (!model()) return;
    if (loadFresh || !project) {
      project = model().load();
    }
    project = model().normalizeProject(project);
    outlineItems = model().extractOutline(project);
    if (selectedId && !getSelectedHeading()) selectedId = outlineItems.length ? outlineItems[0].id : null;
    if (!selectedId && outlineItems.length) selectedId = outlineItems[0].id;
    renderAll();
  }

  function renderAll() {
    renderMetadata();
    renderManuscriptEditor();
    renderOutline();
    renderPreview();
    renderStats();
  }

  function renderMetadata() {
    var meta = project.metadata || {};
    ['title','subtitle','author','series','volume','description','copyright'].forEach(function (key) {
      if (els[key] && els[key].value !== (meta[key] || '')) els[key].value = meta[key] || '';
    });
    if (els.frontMatter && els.frontMatter.value !== (project.frontMatter || '')) els.frontMatter.value = project.frontMatter || '';
    if (els.backMatter && els.backMatter.value !== (project.backMatter || '')) els.backMatter.value = project.backMatter || '';
  }

  function renderOutline() {
    if (!els.outline) return;
    outlineItems = model().extractOutline(project);
    if (!outlineItems.length) {
      els.outline.innerHTML = '<li class="publish-outline-empty"><strong>No manuscript headings yet.</strong><span>Use Import Story, Add Chapter, or type a # heading in the manuscript.</span></li>';
      return;
    }
    var html = '';
    var chapterIndex = 0;
    outlineItems.forEach(function (item) {
      var active = item.id === selectedId ? ' active' : '';
      if (item.level === 1) {
        chapterIndex++;
        var meta = project.chapterMeta && project.chapterMeta[model().slug(item.title)] || {};
        var muted = meta.include === false ? ' muted' : '';
        html += '<li><button type="button" class="publish-outline-item' + active + muted + '" data-publish-heading="' + esc(item.id) + '">' +
          '<span class="publish-outline-number">' + chapterIndex + '</span>' +
          '<span class="publish-outline-title">' + esc(item.title) + '</span>' +
          '<span class="publish-outline-meta">' + esc(meta.status || 'draft') + '</span></button></li>';
      } else {
        html += '<li><button type="button" class="publish-outline-subitem level-' + item.level + active + '" data-publish-heading="' + esc(item.id) + '">' + esc(item.title) + '</button></li>';
      }
    });
    els.outline.innerHTML = html;
  }

  function renderManuscriptEditor() {
    var has = !!(project.manuscriptMarkdown || '').trim();
    if (els.empty) els.empty.hidden = has;
    if (els.editor) {
      els.editor.disabled = false;
      if (els.editor.value !== (project.manuscriptMarkdown || '')) els.editor.value = project.manuscriptMarkdown || '';
    }
    renderHeadingToolbar();
  }

  function renderPreview() {
    if (!els.preview) return;
    els.preview.innerHTML = model().renderHtml(project);
  }

  function renderStats() {
    if (!els.stats) return;
    var s = model().stats(project);
    els.stats.textContent = s.chapters + ' chapters  ·  ' + s.words.toLocaleString() + ' words  ·  ~' + s.kindlePages + ' Kindle pages';
  }

  function getSelectedHeading() {
    for (var i = 0; i < outlineItems.length; i++) {
      if (outlineItems[i].id === selectedId) return outlineItems[i];
    }
    return null;
  }

  function currentHeadingFromCursor() {
    if (!els.editor || !outlineItems.length) return null;
    var pos = els.editor.selectionStart || 0;
    var current = outlineItems[0];
    for (var i = 0; i < outlineItems.length; i++) {
      if (outlineItems[i].startOffset <= pos) current = outlineItems[i];
      if (outlineItems[i].startOffset > pos) break;
    }
    return current ? current.id : null;
  }

  function selectHeading(id) {
    selectedId = id;
    var item = getSelectedHeading();
    renderOutline();
    renderHeadingToolbar();
    if (els.editor && item) {
      try { els.editor.focus({ preventScroll: true }); } catch (e) { els.editor.focus(); }
      els.editor.setSelectionRange(item.startOffset, item.startOffset);
      var before = els.editor.value.substring(0, item.startOffset);
      var line = before.split('\n').length - 1;
      var lineHeight = parseFloat(getComputedStyle(els.editor).lineHeight) || 24;
      els.editor.scrollTop = Math.max(0, (line * lineHeight) - 80);
    }
    scrollPreviewToHeading(item);
  }

  function scrollPreviewToHeading(item) {
    if (!item || !els.preview) return;
    var selector = item.level === 1 ? 'h1' : ('h' + item.level);
    var headings = els.preview.querySelectorAll(selector);
    var sameLevel = outlineItems.filter(function (x) { return x.level === item.level; });
    var idx = sameLevel.map(function (x) { return x.id; }).indexOf(item.id);
    var heading = headings[idx];
    if (!heading) return;
    var previewRect = els.preview.getBoundingClientRect();
    var headingRect = heading.getBoundingClientRect();
    var delta = headingRect.top - previewRect.top;
    els.preview.scrollTop = Math.max(0, els.preview.scrollTop + delta - 24);
  }

  function updateCurrentHeadingFromCursor() {
    selectedId = currentHeadingFromCursor() || selectedId;
    renderOutline();
    renderHeadingToolbar();
  }

  function renderHeadingToolbar() {
    var item = getSelectedHeading();
    if (els.chapterTitle) {
      els.chapterTitle.disabled = !item;
      els.chapterTitle.value = item ? item.title : '';
      els.chapterTitle.placeholder = item ? 'Heading title' : 'Add a # heading to create chapters';
    }
    var meta = item && project.chapterMeta ? project.chapterMeta[model().slug(item.title)] || {} : {};
    if (els.chapterInclude) {
      els.chapterInclude.disabled = !item || item.level !== 1;
      els.chapterInclude.checked = item && item.level === 1 ? meta.include !== false : false;
    }
    if (els.chapterStatus) {
      els.chapterStatus.disabled = !item || item.level !== 1;
      els.chapterStatus.value = item && item.level === 1 ? (meta.status || 'draft') : 'draft';
    }
  }

  function renameCurrentHeading(title) {
    var item = getSelectedHeading();
    if (!item || !title || !els.editor) return;
    var lines = project.manuscriptMarkdown.split('\n');
    var before = project.manuscriptMarkdown.substring(0, item.startOffset);
    var lineIndex = before.split('\n').length - 1;
    lines[lineIndex] = new Array(item.level + 1).join('#') + ' ' + title;
    project.manuscriptMarkdown = lines.join('\n');
    if (project.chapterMeta) {
      var oldKey = model().slug(item.title);
      var newKey = model().slug(title);
      if (project.chapterMeta[oldKey] && !project.chapterMeta[newKey]) {
        project.chapterMeta[newKey] = project.chapterMeta[oldKey];
        delete project.chapterMeta[oldKey];
      }
    }
    outlineItems = model().extractOutline(project);
    var renamed = outlineItems.filter(function (x) { return x.startOffset === item.startOffset; })[0];
    selectedId = renamed ? renamed.id : currentHeadingFromCursor();
    scheduleSave();
    renderAll();
  }

  function setCurrentHeadingMeta(patch) {
    var item = getSelectedHeading();
    if (!item || item.level !== 1) return;
    var key = model().slug(item.title);
    project.chapterMeta = project.chapterMeta || {};
    project.chapterMeta[key] = project.chapterMeta[key] || {};
    Object.keys(patch).forEach(function (k) { project.chapterMeta[key][k] = patch[k]; });
    scheduleSave();
    renderOutline();
  }

  function importFromStory() {
    var state = window.TSCore && window.TSCore.state ? window.TSCore.state : {};
    if (!state.parsedData || !state.parsedData.knots) {
      toast('Load a story before importing chapters.');
      return;
    }
    if (project && project.manuscriptMarkdown && project.manuscriptMarkdown.trim()) {
      if (!confirm('Replace the current Publish Mode manuscript with chapters from this story?')) return;
    }
    project = model().buildFromStory(state.parsedData);
    outlineItems = model().extractOutline(project);
    selectedId = outlineItems.length ? outlineItems[0].id : null;
    saveNow();
    renderAll();
    toast('Imported ' + outlineItems.filter(function (item) { return item.level === 1; }).length + ' manuscript chapter(s).');
  }

  function addChapter() {
    var count = model().extractOutline(project).filter(function (item) { return item.level === 1; }).length;
    var n = count + 1;
    var addition = '# Chapter ' + n + '\n\nStart writing here.';
    var current = (project.manuscriptMarkdown || '').trim();
    project.manuscriptMarkdown = current ? current + '\n\n' + addition : addition;
    outlineItems = model().extractOutline(project);
    selectedId = outlineItems.length ? outlineItems[outlineItems.length - 1].id : null;
    saveNow();
    renderAll();
    if (els.editor) selectHeading(selectedId);
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveNow(true); }, 500);
  }

  function saveNow(silent) {
    if (!project || !model()) return;
    project = model().save(project);
    if (!silent) toast('Publish draft saved');
  }

  function download(kind) {
    saveNow(true);
    var title = model().slug((project.metadata && project.metadata.title) || 'tellstory-book');
    var text, filename, type;
    if (kind === 'html') {
      text = model().exportHtmlDocument(project);
      filename = title + '.html';
      type = 'text/html';
    } else if (kind === 'doc') {
      text = model().exportWordHtmlDocument(project);
      filename = title + '.doc';
      type = 'application/msword';
    } else if (kind === 'docx') {
      text = model().exportDocx(project);
      filename = title + '.docx';
      type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    } else if (kind === 'text') {
      text = model().exportPlainText(project);
      filename = title + '.txt';
      type = 'text/plain';
    } else {
      text = model().exportMarkdown(project);
      filename = title + '.md';
      type = 'text/markdown';
    }
    var blob = new Blob([text], { type: type + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 250);
    toast('Exported ' + filename);
  }

  function toast(message) {
    if (window.editor && window.editor.showToast) window.editor.showToast(message);
  }

  window.publishWorkspace = {
    init: init,
    refresh: refresh,
    syncPanelArrows: syncPanelArrows,
    setPublishView: setPublishView,
    getPublishView: function () { return publishView; },
    importFromStory: importFromStory,
    getProject: function () { return project; },
    getCurrentChapter: getSelectedHeading,
    save: saveNow
  };

  console.log('[TellStory] publish-workspace.js loaded');
})();
