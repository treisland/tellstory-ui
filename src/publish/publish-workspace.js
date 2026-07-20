/* ============================================================
   TellStory Publish Workspace
   Book/Manuscript Mode for text-first Kindle workflow.
   Exposes: window.publishWorkspace
   ============================================================ */
(function () {
  'use strict';

  var project = null;
  var selectedId = null;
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
    selectedId = project.chapters.length ? project.chapters[0].id : null;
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
        var btn = event.target.closest('[data-publish-chapter]');
        if (!btn) return;
        selectChapter(btn.getAttribute('data-publish-chapter'));
      });
    }
    if (els.editor) els.editor.addEventListener('input', function () {
      var chapter = getSelectedChapter();
      if (!chapter) return;
      chapter.bodyMarkdown = els.editor.value;
      scheduleSave();
      renderPreview();
      renderStats();
      renderOutline();
    });
    if (els.chapterTitle) els.chapterTitle.addEventListener('input', function () {
      var chapter = getSelectedChapter();
      if (!chapter) return;
      chapter.title = els.chapterTitle.value.trim() || 'Untitled Chapter';
      scheduleSave();
      renderOutline();
      renderPreview();
    });
    if (els.chapterInclude) els.chapterInclude.addEventListener('change', function () {
      var chapter = getSelectedChapter();
      if (!chapter) return;
      chapter.include = !!els.chapterInclude.checked;
      scheduleSave();
      refresh(false);
    });
    if (els.chapterStatus) els.chapterStatus.addEventListener('change', function () {
      var chapter = getSelectedChapter();
      if (!chapter) return;
      chapter.status = els.chapterStatus.value;
      scheduleSave();
      renderOutline();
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
    selectedId = project.chapters.length ? project.chapters[0].id : null;
    renderAll();
  }

  function refresh(loadFresh) {
    if (!model()) return;
    if (loadFresh || !project) {
      project = model().load();
      selectedId = project.chapters.length ? project.chapters[0].id : null;
    }
    project = model().normalizeProject(project);
    if (!selectedId && project.chapters.length) selectedId = project.chapters[0].id;
    if (selectedId && !getSelectedChapter() && project.chapters.length) selectedId = project.chapters[0].id;
    renderAll();
  }

  function renderAll() {
    renderMetadata();
    renderChapterEditor();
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
    if (!project.chapters.length) {
      els.outline.innerHTML = '<li class="publish-outline-empty"><strong>No chapters yet.</strong><span>Use Import Story or Add Chapter to build the manuscript.</span></li>';
      return;
    }
    var html = '';
    project.chapters.forEach(function (chapter, idx) {
      var active = chapter.id === selectedId ? ' active' : '';
      var muted = chapter.include === false ? ' muted' : '';
      html += '<li><button type="button" class="publish-outline-item' + active + muted + '" data-publish-chapter="' + esc(chapter.id) + '">' +
        '<span class="publish-outline-number">' + (idx + 1) + '</span>' +
        '<span class="publish-outline-title">' + esc(chapter.title) + '</span>' +
        '<span class="publish-outline-meta">' + esc(chapter.status || 'draft') + '</span></button></li>';
      var headings = model().extractOutline({ chapters: [chapter] }).filter(function (item) { return item.type === 'heading'; });
      headings.slice(0, 5).forEach(function (item) {
        html += '<li><button type="button" class="publish-outline-subitem" data-publish-chapter="' + esc(chapter.id) + '">' + esc(item.title) + '</button></li>';
      });
    });
    els.outline.innerHTML = html;
  }

  function renderChapterEditor() {
    var chapter = getSelectedChapter();
    var has = !!chapter;
    if (els.empty) els.empty.hidden = has;
    if (els.editor) {
      els.editor.disabled = !has;
      if (has && els.editor.value !== chapter.bodyMarkdown) els.editor.value = chapter.bodyMarkdown || '';
      if (!has) els.editor.value = '';
    }
    if (els.chapterTitle) {
      els.chapterTitle.disabled = !has;
      els.chapterTitle.value = has ? chapter.title : '';
    }
    if (els.chapterInclude) {
      els.chapterInclude.disabled = !has;
      els.chapterInclude.checked = has ? chapter.include !== false : false;
    }
    if (els.chapterStatus) {
      els.chapterStatus.disabled = !has;
      els.chapterStatus.value = has ? (chapter.status || 'draft') : 'draft';
    }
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

  function getSelectedChapter() {
    if (!project || !project.chapters) return null;
    for (var i = 0; i < project.chapters.length; i++) {
      if (project.chapters[i].id === selectedId) return project.chapters[i];
    }
    return null;
  }

  function selectChapter(id) {
    selectedId = id;
    renderChapterEditor();
    renderOutline();
    if (els.editor) els.editor.focus();
  }

  function importFromStory() {
    var state = window.TSCore && window.TSCore.state ? window.TSCore.state : {};
    if (!state.parsedData || !state.parsedData.knots) {
      toast('Load a story before importing chapters.');
      return;
    }
    if (project && project.chapters && project.chapters.length) {
      if (!confirm('Replace the current Publish Mode chapters with chapters from this story?')) return;
    }
    project = model().buildFromStory(state.parsedData);
    selectedId = project.chapters.length ? project.chapters[0].id : null;
    saveNow();
    renderAll();
    toast('Imported ' + project.chapters.length + ' manuscript chapter(s).');
  }

  function addChapter() {
    var n = (project.chapters || []).length + 1;
    var chapter = model().newChapter({ title: 'Chapter ' + n, bodyMarkdown: '# Chapter ' + n + '\n\nStart writing here.' });
    project.chapters.push(chapter);
    selectedId = chapter.id;
    saveNow();
    renderAll();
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
    getCurrentChapter: getSelectedChapter,
    save: saveNow
  };

  console.log('[TellStory] publish-workspace.js loaded');
})();
