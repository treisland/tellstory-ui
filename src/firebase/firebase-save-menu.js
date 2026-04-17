/* ============================================================
   Firebase Save Menu
   Cloud save/load UI: File menu items + saves modal.
   Must load AFTER editor.js, firebase-auth.js, firebase-db.js.
   Exposes: window.firebaseSaveMenu
   ============================================================ */
(function () {
  'use strict';

  var state = TSCore.state;
  var modal = null;
  var listEl = null;
  var isOpen = false;

  // ── Sync status indicator ───────────────────────────────
  // Driven by: autoSave() in editor.js (sets 'unsaved'),
  //            cloud:saving/cloud:saved/cloud:error events from firebase-db.js,
  //            auth:changed from firebase-auth.js
  var _localSavedAt = null;
  var _localSavedTimer = null;

  function formatAgo(ts) {
    var sec = Math.floor((Date.now() - ts) / 1000);
    if (sec < 5)  return 'just now';
    if (sec < 60) return sec + 's ago';
    var min = Math.floor(sec / 60);
    if (min < 60) return min + 'm ago';
    return Math.floor(min / 60) + 'h ago';
  }

  function updateLocalSavedLabel() {
    var label = document.getElementById('sync-label');
    var agoEl = document.getElementById('sync-ago');
    if (!label || !_localSavedAt) return;
    label.textContent = 'Saved locally';
    if (agoEl) agoEl.textContent = '· ' + formatAgo(_localSavedAt);
  }

  function setLocalSaved(ts) {
    _localSavedAt = ts || Date.now();
    var container = document.getElementById('sync-status');
    var label = document.getElementById('sync-label');
    if (!container || !label) return;
    container.className = 'sync-status sync-local-saved';
    updateLocalSavedLabel();
    // Refresh "ago" text every 15s
    if (_localSavedTimer) clearInterval(_localSavedTimer);
    _localSavedTimer = setInterval(function () {
      var current = container.className;
      if (current.indexOf('sync-local-saved') === -1) {
        clearInterval(_localSavedTimer);
        _localSavedTimer = null;
        return;
      }
      updateLocalSavedLabel();
    }, 15000);
  }

  function setSyncStatus(newStatus) {
    var container = document.getElementById('sync-status');
    var label = document.getElementById('sync-label');
    if (!container || !label) return;
    var labels = {
      local: 'Local', unsaved: 'Unsaved', saving: 'Saving...', saved: 'Saved',
      error: 'Sync Error', offline: 'Offline',
      'syncing-assets': 'Syncing Assets...', 'syncing-scenes': 'Syncing Scenes...',
      synced: 'Synced'
    };
    container.className = 'sync-status sync-' + newStatus;
    container.title = labels[newStatus] || newStatus;
    label.textContent = labels[newStatus] || newStatus;
    // Clear local save timer when cloud takes over
    if (_localSavedTimer && newStatus !== 'local') {
      clearInterval(_localSavedTimer);
      _localSavedTimer = null;
    }
    var agoEl = document.getElementById('sync-ago');
    if (agoEl) agoEl.textContent = '';
  }

  // ── Formatting helpers ──────────────────────────────────
  function formatDate(ts) {
    if (!ts) return '';
    var d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatSize(source) {
    if (!source) return '';
    var kb = (source.length / 1024).toFixed(1);
    return kb + ' KB';
  }

  // ── Auth UI updates ─────────────────────────────────────
  function updateAuthUI(user) {
    var loginBtn = document.getElementById('btn-login');
    var userBadge = document.getElementById('user-badge');
    var avatar = document.getElementById('user-avatar');
    var userName = document.getElementById('user-name');
    var cloudSaveBtn = document.getElementById('btn-cloud-save');
    var cloudSavesBtn = document.getElementById('btn-cloud-saves');

    if (!loginBtn || !userBadge) return;

    if (user) {
      loginBtn.hidden = true;
      userBadge.hidden = false;
      if (avatar) {
        avatar.src = user.photoURL || '';
        avatar.alt = user.displayName || 'User';
        avatar.hidden = !user.photoURL;
      }
      if (userName) userName.textContent = user.displayName || user.email || 'User';
      if (cloudSaveBtn) cloudSaveBtn.disabled = false;
      if (cloudSavesBtn) cloudSavesBtn.disabled = false;
    } else {
      loginBtn.hidden = false;
      userBadge.hidden = true;
      if (cloudSaveBtn) cloudSaveBtn.disabled = true;
      if (cloudSavesBtn) cloudSavesBtn.disabled = true;
    }
  }

  // ── Login dropdown ──────────────────────────────────────
  function showLoginOptions(anchorEl) {
    // Remove existing dropdown if any
    var existing = document.getElementById('login-dropdown');
    if (existing) { existing.remove(); return; }

    var rect = anchorEl.getBoundingClientRect();
    var dd = document.createElement('div');
    dd.id = 'login-dropdown';
    dd.className = 'login-dropdown';
    dd.innerHTML =
      '<button class="login-option" id="login-google">' +
        '<svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>' +
        ' Sign in with Google' +
      '</button>' +
      '<button class="login-option" id="login-github">' +
        '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>' +
        ' Sign in with GitHub' +
      '</button>';

    dd.style.position = 'fixed';
    dd.style.top = (rect.bottom + 4) + 'px';
    dd.style.right = (window.innerWidth - rect.right) + 'px';
    document.body.appendChild(dd);

    dd.querySelector('#login-google').addEventListener('click', function () {
      dd.remove();
      window.firebaseAuth.signInWithGoogle().catch(function (err) {
        if (err) window.editor.showToast('Sign-in failed: ' + err.message);
      });
    });

    dd.querySelector('#login-github').addEventListener('click', function () {
      dd.remove();
      window.firebaseAuth.signInWithGithub().catch(function (err) {
        if (err) window.editor.showToast('Sign-in failed: ' + err.message);
      });
    });

    // Close on outside click
    setTimeout(function () {
      document.addEventListener('click', function closeDD(e) {
        if (!dd.contains(e.target) && e.target !== anchorEl) {
          dd.remove();
          document.removeEventListener('click', closeDD);
        }
      });
    }, 0);
  }

  // ── Save to cloud ───────────────────────────────────────
  function saveCurrentToCloud(skipPrompt) {
    if (!state.rawSource) {
      window.editor.showToast('No story to save');
      return;
    }
    if (!window.firebaseDB || !window.firebaseDB.isAuthenticated()) {
      window.editor.showToast('Sign in to save to cloud');
      return;
    }

    var currentName = state.fileName || 'untitled.ink';

    if (!skipPrompt) {
      var name = prompt('Save story as:', currentName);
      if (!name) return; // cancelled
      name = name.trim();
      if (!name) return;
      if (!/\.ink$/i.test(name)) name += '.ink';
      state.fileName = name;
    }

    var metadata = {
      wordCount: (state.parsedData && state.parsedData.stats) ? state.parsedData.stats.totalWords : 0,
      knotCount: (state.parsedData && state.parsedData.knots) ? Object.keys(state.parsedData.knots).length : 0
    };

    window.firebaseDB.saveStory(state.fileName, state.rawSource, metadata)
      .then(function () {
        window.editor.showToast('Saved "' + state.fileName + '" to cloud');
      })
      .catch(function (err) {
        window.editor.showToast('Cloud save failed: ' + err.message);
      });
  }

  // ── Saves modal ─────────────────────────────────────────
  function openSavesModal() {
    modal = document.getElementById('cloud-saves-modal');
    listEl = document.getElementById('cloud-saves-list');
    if (!modal || !listEl) return;

    if (!window.firebaseDB || !window.firebaseDB.isAuthenticated()) {
      window.editor.showToast('Sign in to view cloud saves');
      return;
    }

    modal.hidden = false;
    isOpen = true;
    renderSavesList();
  }

  function closeSavesModal() {
    if (modal) modal.hidden = true;
    isOpen = false;
  }

  function renderSavesList() {
    if (!listEl) return;
    listEl.innerHTML = '<div class="cloud-saves-loading">Loading saves...</div>';

    window.firebaseDB.listStories(20).then(function (stories) {
      if (stories.length === 0) {
        listEl.innerHTML = '<p class="cloud-saves-empty">No cloud saves yet. Use <strong>Save to Cloud</strong> from the File menu to save your current story.</p>';
        return;
      }

      var html = stories.map(function (s) {
        var date = formatDate(s.updatedAt);
        var size = formatSize(s.rawSource);
        var knots = s.knotCount || 0;
        var words = s.wordCount || 0;

        return '<div class="cloud-save-item" data-id="' + TSCore.escapeHtml(s.id) + '">' +
          '<div class="cloud-save-info">' +
            '<div class="cloud-save-name">' + TSCore.escapeHtml(s.fileName || s.id) + '</div>' +
            '<div class="cloud-save-meta">' + date +
              (knots ? ' &middot; ' + knots + ' knot' + (knots !== 1 ? 's' : '') : '') +
              (words ? ' &middot; ' + words.toLocaleString() + ' words' : '') +
              (size ? ' &middot; ' + size : '') +
            '</div>' +
          '</div>' +
          '<div class="cloud-save-actions">' +
            '<button class="btn btn-small btn-primary cloud-save-load" data-id="' + TSCore.escapeHtml(s.id) + '">Load</button>' +
            '<button class="btn btn-small btn-secondary cloud-save-export" data-id="' + TSCore.escapeHtml(s.id) + '" data-name="' + TSCore.escapeHtml(s.fileName || s.id) + '">Export</button>' +
            '<button class="btn btn-small btn-secondary cloud-save-rename" data-id="' + TSCore.escapeHtml(s.id) + '" data-name="' + TSCore.escapeHtml(s.fileName || s.id) + '">Rename</button>' +
            '<button class="btn btn-small btn-danger cloud-save-delete" data-id="' + TSCore.escapeHtml(s.id) + '">Delete</button>' +
          '</div>' +
        '</div>';
      }).join('');

      listEl.innerHTML = html;

      // Wire load buttons
      listEl.querySelectorAll('.cloud-save-load').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var docId = btn.getAttribute('data-id');
          loadFromCloud(docId);
        });
      });

      // Wire export buttons
      listEl.querySelectorAll('.cloud-save-export').forEach(function (btn) {
        btn.addEventListener('click', function () {
          exportFromCloud(btn.getAttribute('data-id'), btn.getAttribute('data-name'));
        });
      });

      // Wire rename buttons
      listEl.querySelectorAll('.cloud-save-rename').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var docId = btn.getAttribute('data-id');
          var currentName = btn.getAttribute('data-name');
          renameCloudSave(docId, currentName);
        });
      });

      // Wire delete buttons
      listEl.querySelectorAll('.cloud-save-delete').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var docId = btn.getAttribute('data-id');
          deleteFromCloud(docId);
        });
      });
    }).catch(function (err) {
      listEl.innerHTML = '<p class="cloud-saves-empty" style="color:var(--error)">Failed to load saves: ' + TSCore.escapeHtml(err.message) + '</p>';
    });
  }

  function loadFromCloud(docId) {
    window.firebaseDB.loadStory(docId).then(function (data) {
      closeSavesModal();
      state.fileName = data.fileName || docId + '.ink';
      try {
        window.editor.processSource(data.rawSource);
      } catch (e) {
        console.warn('[TellStory] Non-critical error during load:', e);
      }
      window.editor.showToast('Loaded "' + state.fileName + '" from cloud');
      TSCore.emit('cloud:loaded', { fileName: state.fileName, docId: docId });
    }).catch(function (err) {
      window.editor.showToast('Failed to load: ' + err.message);
    });
  }

  function renameCloudSave(docId, currentName) {
    var newName = prompt('Rename story:', currentName);
    if (!newName) return;
    newName = newName.trim();
    if (!newName || newName === currentName) return;
    if (!/\.ink$/i.test(newName)) newName += '.ink';

    window.firebaseDB.renameStory(docId, newName).then(function () {
      window.editor.showToast('Renamed to "' + newName + '"');
      renderSavesList();
    }).catch(function (err) {
      window.editor.showToast('Rename failed: ' + err.message);
    });
  }

  function exportFromCloud(docId, fileName) {
    window.firebaseDB.loadStory(docId).then(function (data) {
      var name = fileName || data.fileName || 'story.ink';
      if (!/\.ink$/i.test(name)) name += '.ink';
      var blob = new Blob([data.rawSource || ''], { type: 'text/plain' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      window.editor.showToast('Exported "' + name + '"');
    }).catch(function (err) {
      window.editor.showToast('Export failed: ' + err.message);
    });
  }

  // ── Cloud saves in empty state ──────────────────────────
  function renderCloudFiles() {
    var container = document.getElementById('cloud-files-list');
    if (!container) return;

    if (!window.firebaseDB || !window.firebaseDB.isAuthenticated()) {
      container.hidden = true;
      return;
    }

    // Don't show if a story is already loaded
    if (state.rawSource) {
      container.hidden = true;
      return;
    }

    window.firebaseDB.listStories(5).then(function (stories) {
      if (stories.length === 0) {
        container.hidden = true;
        return;
      }
      container.hidden = false;
      container.innerHTML = '<h4 class="recent-files-title">Cloud Saves</h4>' +
        stories.map(function (s) {
          var date = formatDate(s.updatedAt);
          return '<button class="btn btn-link recent-file-item" data-cloud-id="' + TSCore.escapeHtml(s.id) + '">' +
            TSCore.escapeHtml(s.fileName || s.id) +
            '<span class="cloud-file-date">' + date + '</span>' +
          '</button>';
        }).join('');

      container.querySelectorAll('[data-cloud-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          loadFromCloud(btn.getAttribute('data-cloud-id'));
        });
      });
    }).catch(function () {
      container.hidden = true;
    });
  }

  function deleteFromCloud(docId) {
    window.editor.showConfirmDialog(
      'Delete Cloud Save',
      'Are you sure you want to delete this cloud save? This cannot be undone.',
      null,
      function () {
        window.firebaseDB.deleteStory(docId).then(function () {
          window.editor.showToast('Deleted from cloud');
          renderSavesList(); // refresh list
        }).catch(function (err) {
          window.editor.showToast('Delete failed: ' + err.message);
        });
      }
    );
  }

  // ── Wire up UI ──────────────────────────────────────────
  function init() {
    // Login button
    var loginBtn = document.getElementById('btn-login');
    if (loginBtn) {
      loginBtn.addEventListener('click', function () {
        showLoginOptions(loginBtn);
      });
    }

    // Logout button
    var logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        window.firebaseAuth.signOut();
      });
    }

    // File menu: Save to Cloud
    var cloudSaveBtn = document.getElementById('btn-cloud-save');
    if (cloudSaveBtn) {
      cloudSaveBtn.addEventListener('click', function () {
        saveCurrentToCloud();
      });
    }

    // File menu: My Cloud Saves
    var cloudSavesBtn = document.getElementById('btn-cloud-saves');
    if (cloudSavesBtn) {
      cloudSavesBtn.addEventListener('click', function () {
        openSavesModal();
      });
    }

    // Modal: Save Current Story button
    var modalSaveBtn = document.getElementById('btn-modal-cloud-save');
    if (modalSaveBtn) {
      modalSaveBtn.addEventListener('click', function () {
        saveCurrentToCloud();
        // Refresh list after a short delay for server timestamp
        setTimeout(renderSavesList, 1500);
      });
    }

    // Modal close
    var closeBtn = document.getElementById('cloud-saves-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeSavesModal);
    }

    // Backdrop close
    var modalEl = document.getElementById('cloud-saves-modal');
    if (modalEl) {
      var backdrop = modalEl.querySelector('.node-editor-backdrop');
      if (backdrop) {
        backdrop.addEventListener('click', closeSavesModal);
      }
    }

    // ── Sync indicator event listeners ──────────────────────
    TSCore.on('cloud:saving', function () { setSyncStatus('saving'); });
    TSCore.on('cloud:saved', function () { setSyncStatus('saved'); });
    TSCore.on('cloud:error', function () { setSyncStatus('error'); });
    TSCore.on('cloud:loaded', function () { setSyncStatus('saved'); });

    // Asset and scene sync events from firebase-cloud-sync.js
    TSCore.on('cloud:scene-saving', function () { setSyncStatus('syncing-scenes'); });
    TSCore.on('cloud:scene-saved', function () { setSyncStatus('synced'); });
    TSCore.on('cloud:asset-uploading', function (data) {
      setSyncStatus('syncing-assets');
      var label = document.getElementById('sync-label');
      if (label && data && data.name) label.textContent = 'Uploading ' + data.name + '...';
    });
    TSCore.on('cloud:asset-uploaded', function () { /* individual asset done, wait for full sync */ });
    TSCore.on('cloud:synced', function () { setSyncStatus('synced'); });

    // Auth state changes
    TSCore.on('auth:changed', function (data) {
      updateAuthUI(data.user);
      if (data.user) {
        renderCloudFiles();
      } else {
        setSyncStatus('local');
        var cloudList = document.getElementById('cloud-files-list');
        if (cloudList) cloudList.hidden = true;
      }
    });

    // ── Firebase availability check ─────────────────────────
    if (!window.firebase || !window.firebaseConfig || !window.firebaseConfig.isAvailable()) {
      setSyncStatus('offline');
      var loginBtnOffline = document.getElementById('btn-login');
      if (loginBtnOffline) {
        loginBtnOffline.textContent = 'Cloud Unavailable';
        loginBtnOffline.disabled = true;
        loginBtnOffline.title = 'Firebase failed to load';
      }
    } else {
      // Show cached user immediately (before Firebase resolves)
      var cached = window.firebaseAuth && window.firebaseAuth.getCachedUser();
      if (cached) {
        updateAuthUI(cached);
      } else {
        updateAuthUI(null);
      }
      setSyncStatus('local');
    }
  }

  // ── Public API ──────────────────────────────────────────
  window.firebaseSaveMenu = {
    init: init,
    saveCurrentToCloud: saveCurrentToCloud,
    openSavesModal: openSavesModal,
    closeSavesModal: closeSavesModal,
    setSyncStatus: setSyncStatus,
    setLocalSaved: setLocalSaved,
    renderCloudFiles: renderCloudFiles
  };

  console.log('[TellStory] firebase-save-menu.js loaded');
})();
