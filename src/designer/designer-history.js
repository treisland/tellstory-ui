/* ============================================================
   TellStory Designer — Undo/Redo History
   Command stack pattern for canvas operations.
   Ctrl+Z / Ctrl+Y (or Cmd+Z / Cmd+Shift+Z on Mac).
   Exposes: window.designerHistory
   ============================================================ */
(function () {
  'use strict';

  var MAX_STACK = 50;
  var _undoStack = [];
  var _redoStack = [];
  var _undoBtn = null;
  var _redoBtn = null;

  // ── Push an Action ─────────────────────────────────────────

  function push(description, undoFn, redoFn) {
    _undoStack.push({
      description: description,
      undo: undoFn,
      redo: redoFn
    });
    if (_undoStack.length > MAX_STACK) {
      _undoStack.shift();
    }
    // Clear redo stack — new action invalidates future
    _redoStack = [];
    updateButtons();
  }

  // ── Undo / Redo ────────────────────────────────────────────

  function undo() {
    if (_undoStack.length === 0) return;
    var action = _undoStack.pop();
    try {
      action.undo();
    } catch (e) {
      console.warn('[Designer History] Undo failed:', e.message);
    }
    _redoStack.push(action);
    updateButtons();
    refreshAfterChange();
  }

  function redo() {
    if (_redoStack.length === 0) return;
    var action = _redoStack.pop();
    try {
      action.redo();
    } catch (e) {
      console.warn('[Designer History] Redo failed:', e.message);
    }
    _undoStack.push(action);
    updateButtons();
    refreshAfterChange();
  }

  function canUndo() { return _undoStack.length > 0; }
  function canRedo() { return _redoStack.length > 0; }

  function clear() {
    _undoStack = [];
    _redoStack = [];
    updateButtons();
  }

  // ── Convenience: Snapshot-based push ───────────────────────
  // Captures the full scene JSON before and after a change.
  // Can be called two ways:
  //   pushSceneSnapshot(knotName, description) — auto-captures before now,
  //       defers after-capture to next microtask
  //   pushSceneSnapshot(knotName, description, beforeJSON, afterJSON) — explicit

  function captureSceneJSON(knotName) {
    if (!window.designerData) return '{}';
    var sf = window.designerData.getSceneFile();
    var scene = sf && sf.scenes ? sf.scenes[knotName] : null;
    return scene ? JSON.stringify(scene) : '{}';
  }

  function pushSceneSnapshot(knotName, description, beforeJSON, afterJSON) {
    // Auto-capture mode: before state now, after state deferred
    if (arguments.length <= 2 || beforeJSON === undefined) {
      var capturedBefore = captureSceneJSON(knotName);

      // Defer after-state capture so the calling code's changes take effect first
      setTimeout(function () {
        var capturedAfter = captureSceneJSON(knotName);

        // Don't push a no-op
        if (capturedBefore === capturedAfter) return;

        push(description,
          function () {
            if (window.designerData) {
              window.designerData.setScene(knotName, JSON.parse(capturedBefore));
            }
          },
          function () {
            if (window.designerData) {
              window.designerData.setScene(knotName, JSON.parse(capturedAfter));
            }
          }
        );
      }, 0);
      return;
    }

    // Explicit mode: both before and after JSON provided
    push(description,
      function () {
        // Undo: restore before state
        if (window.designerData) {
          var scene = JSON.parse(beforeJSON);
          window.designerData.setScene(knotName, scene);
        }
      },
      function () {
        // Redo: restore after state
        if (window.designerData) {
          var scene = JSON.parse(afterJSON);
          window.designerData.setScene(knotName, scene);
        }
      }
    );
  }

  // ── Convenience: Widget property change ────────────────────

  function pushWidgetChange(knotName, widgetId, description, oldValues, newValues) {
    push(description,
      function () {
        if (window.designerData) {
          window.designerData.updateWidget(knotName, widgetId, oldValues);
        }
      },
      function () {
        if (window.designerData) {
          window.designerData.updateWidget(knotName, widgetId, newValues);
        }
      }
    );
  }

  // ── Convenience: Widget add/remove ─────────────────────────

  function pushWidgetAdd(knotName, widget) {
    var widgetJSON = JSON.stringify(widget);
    push('Add ' + widget.type,
      function () {
        if (window.designerData) {
          window.designerData.removeWidget(knotName, widget.id);
        }
      },
      function () {
        if (window.designerData) {
          window.designerData.addWidget(knotName, JSON.parse(widgetJSON));
        }
      }
    );
  }

  function pushWidgetRemove(knotName, widget) {
    var widgetJSON = JSON.stringify(widget);
    push('Remove ' + widget.type,
      function () {
        if (window.designerData) {
          window.designerData.addWidget(knotName, JSON.parse(widgetJSON));
        }
      },
      function () {
        if (window.designerData) {
          window.designerData.removeWidget(knotName, widget.id);
        }
      }
    );
  }

  // ── UI Update ──────────────────────────────────────────────

  function updateButtons() {
    if (!_undoBtn) _undoBtn = document.getElementById('ds-undo-btn');
    if (!_redoBtn) _redoBtn = document.getElementById('ds-redo-btn');

    if (_undoBtn) {
      _undoBtn.disabled = !canUndo();
      _undoBtn.title = canUndo() ? 'Undo: ' + _undoStack[_undoStack.length - 1].description : 'Nothing to undo';
    }
    if (_redoBtn) {
      _redoBtn.disabled = !canRedo();
      _redoBtn.title = canRedo() ? 'Redo: ' + _redoStack[_redoStack.length - 1].description : 'Nothing to redo';
    }
  }

  function refreshAfterChange() {
    // Full reload: re-render canvas, widget panel, layers — not just preview
    var knotName = window.designerPanel && window.designerPanel._currentKnot;
    if (knotName && window.designerPanel && window.designerPanel.loadKnotScene) {
      window.designerPanel.loadKnotScene(knotName);
    } else if (window.designerPanel && window.designerPanel.refreshPreview) {
      window.designerPanel.refreshPreview();
    }
  }

  // ── Keyboard Binding ───────────────────────────────────────

  document.addEventListener('keydown', function (e) {
    if (!window.TSCore || !window.TSCore.state.designerMode) return;
    // Don't intercept when typing in inputs
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var isMac = navigator.platform.indexOf('Mac') !== -1;
    var ctrlKey = isMac ? e.metaKey : e.ctrlKey;

    if (ctrlKey && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (ctrlKey && e.key === 'z' && e.shiftKey) {
      // Mac: Cmd+Shift+Z = Redo
      e.preventDefault();
      redo();
    } else if (ctrlKey && e.key === 'y') {
      // Windows: Ctrl+Y = Redo
      e.preventDefault();
      redo();
    }
  });

  // ── Public API ─────────────────────────────────────────────

  window.designerHistory = {
    push: push,
    pushSceneSnapshot: pushSceneSnapshot,
    pushWidgetChange: pushWidgetChange,
    pushWidgetAdd: pushWidgetAdd,
    pushWidgetRemove: pushWidgetRemove,
    undo: undo,
    redo: redo,
    canUndo: canUndo,
    canRedo: canRedo,
    clear: clear,
    updateButtons: updateButtons
  };

  console.log('[TellStory] designer-history.js loaded');
})();
