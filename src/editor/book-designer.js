/* ============================================================
   TellStory — Book Designer
   Book mode UI: preset picker, TOC, page preview, properties,
   page strip, readiness report, export progress.
   Exposes: window.bookDesigner
   ============================================================ */
(function () {
  'use strict';

  var state = window.TSCore.state;
  var _bookConfig = null;
  var _bookResult = null;       // linearization result
  var _currentChapterIdx = 0;
  var _initialized = false;

  // DOM refs
  var _leftPanel, _centerPanel, _rightPanel, _stripPanel;
  var _tocEl, _readinessEl, _previewPage, _pageLabel;
  var _presetSelect, _formatSelect, _pageSizeSelect, _exportBtn;

  // ── Initialization ──────────────────────────────────────

  function init() {
    _leftPanel = document.getElementById('book-left-panel');
    _centerPanel = document.getElementById('book-center');
    _rightPanel = document.getElementById('book-right-panel');
    _stripPanel = document.getElementById('book-page-strip');
    _tocEl = document.getElementById('book-toc');
    _readinessEl = document.getElementById('book-readiness');
    _previewPage = document.getElementById('book-preview-page');
    _pageLabel = document.getElementById('book-page-label');
    _presetSelect = document.getElementById('book-preset-select');
    _formatSelect = document.getElementById('book-format-select');
    _pageSizeSelect = document.getElementById('book-pagesize-select');
    _exportBtn = document.getElementById('book-export-btn');

    if (_presetSelect) {
      _presetSelect.addEventListener('change', function () {
        applyPreset(this.value);
      });
    }
    if (_formatSelect) {
      _formatSelect.addEventListener('change', function () {
        if (_bookConfig) _bookConfig.format = this.value;
        saveBookConfig();
      });
    }
    if (_pageSizeSelect) {
      _pageSizeSelect.addEventListener('change', function () {
        var sizes = window.bookExportCore.PAGE_SIZES;
        var size = sizes[this.value];
        if (size && _bookConfig) {
          _bookConfig.pageSize = { w: size.w, h: size.h };
          saveBookConfig();
          refreshPreview();
        }
      });
    }
    if (_exportBtn) {
      _exportBtn.addEventListener('click', startExport);
    }

    // Right panel tab switching
    bindRightPanelTabs();

    // File menu export book button
    var exportBookBtn = document.getElementById('btn-export-book');
    if (exportBookBtn) {
      exportBookBtn.addEventListener('click', function () {
        if (window.workspace) window.workspace.switchTo('book');
      });
    }

    _initialized = true;
    console.log('[TellStory] book-designer.js initialized');
  }

  // ── Show / Hide ─────────────────────────────────────────

  function show() {
    if (!_initialized) init();

    loadBookConfig();

    // Run readiness check
    var parsedData = state.parsedData;
    if (parsedData && window.bookExportCore) {
      var check = window.bookExportCore.runReadinessCheck(parsedData);
      renderReadinessReport(check);

      // Auto-detect preset if not set
      if (!_bookConfig || !_bookConfig.preset) {
        var detected = window.bookExportCore.autoDetectPreset();
        if (_presetSelect) _presetSelect.value = detected;
        applyPreset(detected);
      } else {
        // Rebuild from existing config
        rebuildFromConfig();
      }
    } else {
      if (_readinessEl) {
        _readinessEl.innerHTML = '<div class="book-readiness-empty">Load a story first to use Book mode.</div>';
      }
    }
  }

  function hide() {
    saveBookConfig();
  }

  // ── Book Config Persistence ─────────────────────────────

  function loadBookConfig() {
    if (window.designerData) {
      var sceneData = window.designerData.getSceneFile();
      if (sceneData && sceneData.bookConfig) {
        _bookConfig = sceneData.bookConfig;
        return;
      }
    }
    _bookConfig = null;
  }

  function saveBookConfig() {
    if (!_bookConfig || !window.designerData) return;
    var sceneData = window.designerData.getSceneFile();
    if (sceneData) {
      sceneData.bookConfig = _bookConfig;
      window.designerData.save();
    }
  }

  // ── Apply Preset ────────────────────────────────────────

  function applyPreset(presetId) {
    if (!presetId || !window.bookExportCore) return;

    _bookConfig = window.bookExportCore.createDefaultConfig(presetId);
    saveBookConfig();

    // Sync UI controls
    if (_presetSelect) _presetSelect.value = presetId;
    if (_formatSelect) _formatSelect.value = _bookConfig.format;

    // Find matching page size key
    var sizes = window.bookExportCore.PAGE_SIZES;
    var matchKey = '';
    for (var key in sizes) {
      if (Math.abs(sizes[key].w - _bookConfig.pageSize.w) < 1 &&
          Math.abs(sizes[key].h - _bookConfig.pageSize.h) < 1) {
        matchKey = key;
        break;
      }
    }
    if (_pageSizeSelect && matchKey) _pageSizeSelect.value = matchKey;

    rebuildFromConfig();
  }

  // ── Rebuild Everything From Config ──────────────────────

  function rebuildFromConfig() {
    if (!_bookConfig || !state.parsedData) return;

    // Linearize
    _bookResult = window.bookExportCore.linearize(
      state.parsedData,
      _bookConfig.linearization,
      _bookConfig
    );

    _currentChapterIdx = 0;

    renderTOC();
    renderPageStrip();
    renderPagePreview();
    renderPropertiesPanel();
  }

  // ── Readiness Report ────────────────────────────────────

  function renderReadinessReport(check) {
    if (!_readinessEl) return;

    if (!check.issues || check.issues.length === 0) {
      _readinessEl.innerHTML = '';
      return;
    }

    var html = '';
    for (var i = 0; i < check.issues.length; i++) {
      var issue = check.issues[i];
      var badge = issue.severity === 'warning' ? 'book-badge-warning' :
        (issue.severity === 'error' ? 'book-badge-error' : 'book-badge-info');
      html += '<div class="book-readiness-item">' +
        '<span class="book-readiness-badge ' + badge + '">' + issue.severity + '</span> ' +
        '<span>' + issue.message + '</span>' +
        '</div>';
    }

    _readinessEl.innerHTML = html;
  }

  // ── Table of Contents ───────────────────────────────────

  function renderTOC() {
    if (!_tocEl || !_bookResult) return;

    var chapters = _bookResult.chapters;
    var html = '<div class="book-toc-list">';

    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      var isActive = i === _currentChapterIdx;
      html += '<div class="book-toc-item' + (isActive ? ' active' : '') + '" data-ch-idx="' + i + '">' +
        '<span class="book-toc-num">' + (ch.pageNumber || (i + 1)) + '</span>' +
        '<span class="book-toc-title">' + (ch.title || ch.knotName) + '</span>' +
        '<span class="book-toc-type">' + (ch.type || '') + '</span>' +
        '</div>';
    }

    html += '</div>';
    _tocEl.innerHTML = html;

    // Bind click
    var items = _tocEl.querySelectorAll('.book-toc-item');
    for (var j = 0; j < items.length; j++) {
      items[j].addEventListener('click', function () {
        var idx = parseInt(this.dataset.chIdx, 10);
        selectChapter(idx);
      });
    }
  }

  // ── Page Strip ──────────────────────────────────────────

  function renderPageStrip() {
    if (!_stripPanel || !_bookResult) return;

    var chapters = _bookResult.chapters;
    var html = '<div class="book-strip-inner">';

    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      var isActive = i === _currentChapterIdx;
      html += '<div class="book-strip-thumb' + (isActive ? ' active' : '') + '" data-ch-idx="' + i + '" title="' + (ch.title || ch.knotName) + '">' +
        '<span class="book-strip-num">' + (ch.pageNumber || (i + 1)) + '</span>' +
        '</div>';
    }

    html += '</div>';
    _stripPanel.innerHTML = html;

    // Bind click
    var thumbs = _stripPanel.querySelectorAll('.book-strip-thumb');
    for (var j = 0; j < thumbs.length; j++) {
      thumbs[j].addEventListener('click', function () {
        var idx = parseInt(this.dataset.chIdx, 10);
        selectChapter(idx);
      });
    }
  }

  // ── Select Chapter ──────────────────────────────────────

  function selectChapter(idx) {
    if (!_bookResult || idx < 0 || idx >= _bookResult.chapters.length) return;
    _currentChapterIdx = idx;
    renderTOC();
    renderPageStrip();
    renderPagePreview();
    renderPropertiesPanel();
  }

  // ── Page Preview ────────────────────────────────────────

  function renderPagePreview() {
    if (!_previewPage || !_bookResult) return;

    var chapters = _bookResult.chapters;
    if (chapters.length === 0) {
      _previewPage.innerHTML = '<div class="book-preview-empty">No chapters to preview.</div>';
      return;
    }

    var ch = chapters[_currentChapterIdx] || chapters[0];

    if (_pageLabel) {
      _pageLabel.textContent = 'Page ' + (_currentChapterIdx + 1) + ' of ' + chapters.length +
        ' — ' + (ch.title || ch.knotName);
    }

    // Build a mock page preview
    var preset = _bookConfig ? _bookConfig.preset : 'illustrated';
    var html = '<div class="book-page-inner book-page-' + preset + '">';

    // Chapter heading
    html += '<div class="book-page-heading">' + (ch.title || ch.knotName) + '</div>';

    // Speaker
    if (ch.speaker) {
      html += '<div class="book-page-speaker">' + ch.speaker + '</div>';
    }

    // Image placeholder
    if (ch.imageDataUrl) {
      html += '<div class="book-page-image"><img src="' + ch.imageDataUrl + '" alt="Scene"/></div>';
    } else if (_bookConfig && _bookConfig.imageSettings && _bookConfig.imageSettings.include) {
      var scene = window.designerData && window.designerData.getScene(ch.knotName);
      if (scene) {
        html += '<div class="book-page-image book-page-image-placeholder">[Scene image — captured at export]</div>';
      }
    }

    // Body text
    for (var p = 0; p < ch.paragraphs.length; p++) {
      html += '<div class="book-page-para">' + ch.paragraphs[p] + '</div>';
    }

    // Choices
    if (ch.choices && ch.choices.length > 0) {
      html += '<div class="book-page-choices">';
      var isCYOA = _bookConfig && _bookConfig.linearization === 'cyoa';
      for (var c = 0; c < ch.choices.length; c++) {
        var choice = ch.choices[c];
        if (isCYOA && choice.targetPage) {
          var refFmt = (_bookConfig.cyoa && _bookConfig.cyoa.referenceFormat) || 'Turn to page {N}';
          html += '<div class="book-page-choice">' + choice.text +
            ' &mdash; <em>' + refFmt.replace('{N}', choice.targetPage) + '</em></div>';
        } else {
          html += '<div class="book-page-choice">&bull; ' + choice.text + '</div>';
        }
      }
      html += '</div>';
    }

    html += '</div>';
    _previewPage.innerHTML = html;
  }

  function refreshPreview() {
    renderPagePreview();
  }

  // ── Properties Panel ────────────────────────────────────

  function renderPropertiesPanel() {
    var pagePropsEl = document.getElementById('book-page-properties');
    var bookInfoEl = document.getElementById('book-info-panel');
    var creditsEl = document.getElementById('book-credits-panel');

    if (pagePropsEl) renderPageProperties(pagePropsEl);
    if (bookInfoEl) renderBookInfo(bookInfoEl);
    if (creditsEl) renderCreditsPanel(creditsEl);
  }

  function renderPageProperties(container) {
    if (!_bookConfig) {
      container.innerHTML = '<div class="book-props-empty">Select a preset to configure.</div>';
      return;
    }

    var html = '<div class="book-props-section">' +
      '<label class="book-props-label">Story Mode</label>' +
      '<select class="form-input form-input-sm" id="book-prop-linearization">' +
      '<option value="longestPath"' + (_bookConfig.linearization === 'longestPath' ? ' selected' : '') + '>Longest Path</option>' +
      '<option value="allPaths"' + (_bookConfig.linearization === 'allPaths' ? ' selected' : '') + '>All Paths as Chapters</option>' +
      '<option value="cyoa"' + (_bookConfig.linearization === 'cyoa' ? ' selected' : '') + '>Choose Your Adventure</option>' +
      '<option value="singlePath"' + (_bookConfig.linearization === 'singlePath' ? ' selected' : '') + '>Single Path (pick)</option>' +
      '</select>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Include Illustrations</label>' +
      '<input type="checkbox" id="book-prop-images"' + (_bookConfig.imageSettings.include ? ' checked' : '') + '>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Image Placement</label>' +
      '<select class="form-input form-input-sm" id="book-prop-img-placement">' +
      '<option value="chapter-header"' + (_bookConfig.imageSettings.placement === 'chapter-header' ? ' selected' : '') + '>Chapter Header</option>' +
      '<option value="inline"' + (_bookConfig.imageSettings.placement === 'inline' ? ' selected' : '') + '>Inline</option>' +
      '<option value="full-page"' + (_bookConfig.imageSettings.placement === 'full-page' ? ' selected' : '') + '>Full Page</option>' +
      '<option value="section-top"' + (_bookConfig.imageSettings.placement === 'section-top' ? ' selected' : '') + '>Section Top</option>' +
      '</select>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Body Font</label>' +
      '<select class="form-input form-input-sm" id="book-prop-body-font">' +
      '<option value="Times"' + (_bookConfig.typography.bodyFont === 'Times' ? ' selected' : '') + '>Times (Serif)</option>' +
      '<option value="Helvetica"' + (_bookConfig.typography.bodyFont === 'Helvetica' ? ' selected' : '') + '>Helvetica (Sans)</option>' +
      '<option value="Courier"' + (_bookConfig.typography.bodyFont === 'Courier' ? ' selected' : '') + '>Courier (Mono)</option>' +
      '</select>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Font Size</label>' +
      '<input type="number" class="form-input form-input-sm" id="book-prop-body-size" value="' + _bookConfig.typography.bodySize + '" min="8" max="24" style="width:60px">' +
      '</div>';

    container.innerHTML = html;

    // Bind change events
    bindPropChange('book-prop-linearization', function (val) {
      _bookConfig.linearization = val;
      saveBookConfig();
      rebuildFromConfig();
    });
    bindPropCheckbox('book-prop-images', function (checked) {
      _bookConfig.imageSettings.include = checked;
      saveBookConfig();
    });
    bindPropChange('book-prop-img-placement', function (val) {
      _bookConfig.imageSettings.placement = val;
      saveBookConfig();
    });
    bindPropChange('book-prop-body-font', function (val) {
      _bookConfig.typography.bodyFont = val;
      saveBookConfig();
      refreshPreview();
    });
    bindPropNumber('book-prop-body-size', function (val) {
      _bookConfig.typography.bodySize = val;
      saveBookConfig();
      refreshPreview();
    });
  }

  function renderBookInfo(container) {
    if (!_bookConfig) {
      container.innerHTML = '<div class="book-props-empty">Select a preset first.</div>';
      return;
    }

    var html = '<div class="book-props-section">' +
      '<label class="book-props-label">Title</label>' +
      '<input type="text" class="form-input form-input-sm" id="book-info-title" value="' + escAttr(_bookConfig.title) + '">' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Subtitle</label>' +
      '<input type="text" class="form-input form-input-sm" id="book-info-subtitle" value="' + escAttr(_bookConfig.subtitle) + '">' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Author</label>' +
      '<input type="text" class="form-input form-input-sm" id="book-info-author" value="' + escAttr(_bookConfig.author) + '">' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Publisher</label>' +
      '<input type="text" class="form-input form-input-sm" id="book-info-publisher" value="' + escAttr(_bookConfig.publisher) + '">' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">ISBN</label>' +
      '<input type="text" class="form-input form-input-sm book-isbn-field" id="book-info-isbn" value="' + escAttr(_bookConfig.isbn) + '" placeholder="978-0-000000-00-0">' +
      '<div class="book-props-hint">Amazon assigns a free ISBN if you don\'t have one</div>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Dedication</label>' +
      '<textarea class="form-input form-input-sm" id="book-info-dedication" rows="2" placeholder="For...">' + escAttr(_bookConfig.dedication) + '</textarea>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">About the Author</label>' +
      '<textarea class="form-input form-input-sm" id="book-info-about" rows="3" placeholder="Author bio...">' + escAttr(_bookConfig.aboutAuthor ? _bookConfig.aboutAuthor.bio : '') + '</textarea>' +
      '</div>';

    html += '<div class="book-props-section">' +
      '<label class="book-props-label">Also By (one per line)</label>' +
      '<textarea class="form-input form-input-sm" id="book-info-alsoby" rows="2" placeholder="Other works...">' + escAttr((_bookConfig.alsoBy || []).join('\n')) + '</textarea>' +
      '</div>';

    container.innerHTML = html;

    // Bind
    bindPropInput('book-info-title', function (val) { _bookConfig.title = val; saveBookConfig(); });
    bindPropInput('book-info-subtitle', function (val) { _bookConfig.subtitle = val; saveBookConfig(); });
    bindPropInput('book-info-author', function (val) { _bookConfig.author = val; saveBookConfig(); });
    bindPropInput('book-info-publisher', function (val) { _bookConfig.publisher = val; saveBookConfig(); });
    bindPropInput('book-info-isbn', function (val) { _bookConfig.isbn = val; saveBookConfig(); });
    bindPropInput('book-info-dedication', function (val) { _bookConfig.dedication = val; saveBookConfig(); });
    bindPropInput('book-info-about', function (val) {
      if (!_bookConfig.aboutAuthor) _bookConfig.aboutAuthor = {};
      _bookConfig.aboutAuthor.bio = val;
      saveBookConfig();
    });
    bindPropInput('book-info-alsoby', function (val) {
      _bookConfig.alsoBy = val.split('\n').filter(function (l) { return l.trim(); });
      saveBookConfig();
    });
  }

  function renderCreditsPanel(container) {
    if (!_bookConfig) {
      container.innerHTML = '<div class="book-props-empty">Select a preset first.</div>';
      return;
    }

    var credits = _bookConfig.credits || [];
    var html = '<div class="book-props-section">' +
      '<label class="book-props-label">Auto-detect from assets</label>' +
      '<input type="checkbox" id="book-credits-auto"' + (_bookConfig.autoCredits ? ' checked' : '') + '>' +
      ' <button class="btn btn-small" id="book-credits-scan">Scan Assets</button>' +
      '</div>';

    html += '<div class="book-credits-list" id="book-credits-list">';
    for (var i = 0; i < credits.length; i++) {
      var cr = credits[i];
      html += '<div class="book-credit-row" data-credit-idx="' + i + '">' +
        '<span class="book-credit-name">' + (cr.name || 'Untitled') + '</span>' +
        '<span class="book-credit-source">' + (cr.source || '') + '</span>' +
        '<button class="btn btn-xs book-credit-remove" data-credit-idx="' + i + '">&times;</button>' +
        '</div>';
    }
    html += '</div>';

    html += '<div class="book-props-section">' +
      '<button class="btn btn-small" id="book-credits-add">+ Add Credit</button>' +
      '</div>';

    container.innerHTML = html;

    // Bind auto-detect checkbox
    bindPropCheckbox('book-credits-auto', function (checked) {
      _bookConfig.autoCredits = checked;
      saveBookConfig();
    });

    // Scan button
    var scanBtn = document.getElementById('book-credits-scan');
    if (scanBtn) {
      scanBtn.addEventListener('click', function () {
        window.bookExportCore.autoPopulateCredits(function (autoCredits) {
          _bookConfig.credits = autoCredits;
          saveBookConfig();
          renderCreditsPanel(container);
        });
      });
    }

    // Add button
    var addBtn = document.getElementById('book-credits-add');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var name = prompt('Credit name:');
        if (!name) return;
        var source = prompt('Source/attribution:') || '';
        _bookConfig.credits.push({ type: 'manual', name: name, source: source, url: '' });
        saveBookConfig();
        renderCreditsPanel(container);
      });
    }

    // Remove buttons
    var removeBtns = container.querySelectorAll('.book-credit-remove');
    for (var r = 0; r < removeBtns.length; r++) {
      removeBtns[r].addEventListener('click', function () {
        var idx = parseInt(this.dataset.creditIdx, 10);
        _bookConfig.credits.splice(idx, 1);
        saveBookConfig();
        renderCreditsPanel(container);
      });
    }
  }

  // ── Right Panel Tab Switching ───────────────────────────

  function bindRightPanelTabs() {
    var tabs = document.querySelectorAll('[data-book-rtab]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        var tabId = this.dataset.bookRtab;
        // Toggle active tab
        var allTabs = document.querySelectorAll('[data-book-rtab]');
        for (var t = 0; t < allTabs.length; t++) {
          allTabs[t].classList.toggle('active', allTabs[t].dataset.bookRtab === tabId);
        }
        // Toggle content
        var allContent = document.querySelectorAll('[data-book-rtab-content]');
        for (var c = 0; c < allContent.length; c++) {
          var show = allContent[c].dataset.bookRtabContent === tabId;
          allContent[c].style.display = show ? '' : 'none';
          allContent[c].classList.toggle('active', show);
        }
      });
    }
  }

  // ── Export ──────────────────────────────────────────────

  function startExport() {
    if (!_bookConfig || !state.parsedData) {
      alert('No story loaded or book not configured.');
      return;
    }

    var format = _bookConfig.format || 'pdf';

    // Show progress modal
    var progressModal = showProgressModal();

    window.bookExportCore.assembleBook(state.parsedData, _bookConfig,
      function (step, total, msg) {
        updateProgress(progressModal, step, total, msg);
      },
      function (err, bookModel) {
        if (err) {
          closeProgressModal(progressModal);
          alert('Error assembling book: ' + err.message);
          return;
        }

        // Generate output
        var genFn;
        var ext;
        if (format === 'epub') {
          genFn = window.bookExportFormats.generateEPUB;
          ext = '.epub';
        } else if (format === 'visual') {
          genFn = window.bookExportFormats.generateVisualBook;
          ext = '.pdf';
        } else {
          genFn = window.bookExportFormats.generatePDF;
          ext = '.pdf';
        }

        genFn(bookModel, _bookConfig,
          function (step, total, msg) {
            updateProgress(progressModal, step, total, msg);
          },
          function (genErr, blob) {
            closeProgressModal(progressModal);
            if (genErr) {
              alert('Error generating ' + format.toUpperCase() + ': ' + genErr.message);
              return;
            }

            var filename = (_bookConfig.title || 'book').replace(/[^a-zA-Z0-9_-]/g, '_') + ext;
            window.bookExportFormats.downloadBlob(blob, filename);
          }
        );
      }
    );
  }

  // ── Progress Modal ──────────────────────────────────────

  function showProgressModal() {
    var backdrop = document.createElement('div');
    backdrop.className = 'book-progress-backdrop';
    var modal = document.createElement('div');
    modal.className = 'book-progress-modal';
    modal.innerHTML = '<div class="book-progress-title">Generating Book...</div>' +
      '<div class="book-progress-bar-track"><div class="book-progress-bar-fill" id="book-progress-fill"></div></div>' +
      '<div class="book-progress-msg" id="book-progress-msg">Preparing...</div>' +
      '<button class="btn btn-small" id="book-progress-cancel">Cancel</button>';
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    var cancelBtn = modal.querySelector('#book-progress-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        closeProgressModal(backdrop);
      });
    }

    return backdrop;
  }

  function updateProgress(modal, step, total, msg) {
    if (!modal) return;
    var fill = modal.querySelector('#book-progress-fill');
    var msgEl = modal.querySelector('#book-progress-msg');
    if (fill && total > 0) {
      fill.style.width = Math.round((step / total) * 100) + '%';
    }
    if (msgEl) msgEl.textContent = msg || '';
  }

  function closeProgressModal(modal) {
    if (modal && modal.parentNode) {
      modal.parentNode.removeChild(modal);
    }
  }

  // ── Utility ─────────────────────────────────────────────

  function escAttr(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function bindPropChange(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { fn(this.value); });
  }

  function bindPropCheckbox(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { fn(this.checked); });
  }

  function bindPropInput(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', function () { fn(this.value); });
  }

  function bindPropNumber(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { fn(parseInt(this.value, 10) || 11); });
  }

  // ── Workspace Hooks ─────────────────────────────────────

  if (window.workspace) {
    window.workspace.onActivate('book', function () { show(); });
    window.workspace.onDeactivate('book', function () { hide(); });
  }

  // ── Public API ──────────────────────────────────────────

  window.bookDesigner = {
    init: init,
    show: show,
    hide: hide,
    selectChapter: selectChapter,
    startExport: startExport,
    refreshPreview: refreshPreview
  };

  console.log('[TellStory] book-designer.js loaded');
})();
