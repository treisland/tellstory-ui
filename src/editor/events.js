/* ============================================================
   events.js — Story Events editor for TellStory UI
   Unified channel-based event system replacing systems.js
   Exposes: window.storyEvents
   ============================================================ */

(function () {
  'use strict';

  // --- Constants ---
  var DEFAULT_CHANNELS = ['notification', 'journal', 'inventory', 'lore', 'achievement', 'environment'];
  var CHANNEL_ICONS = {
    notification: '\uD83D\uDCF1',
    journal: '\uD83D\uDCD3',
    inventory: '\uD83C\uDF92',
    lore: '\uD83D\uDCDC',
    achievement: '\uD83C\uDFC6',
    environment: '\uD83C\uDF0D'
  };

  // --- State ---
  var events = [];
  var evtIdCounter = 0;
  var channelFilter = '';
  var searchQuery = '';
  var editingIdx = -1;

  // --- DOM cache ---
  var dom = {};

  function cacheDom() {
    dom.eventsPanel = document.getElementById('tab-events');
    dom.eventList = document.getElementById('event-list');
    dom.channelFilter = document.getElementById('events-channel-filter');
    dom.searchInput = document.getElementById('events-search');
    dom.addBtn = document.getElementById('btn-add-event');
  }

  // --- Helpers ---
  var escHtml = window.TSCore ? window.TSCore.escapeHtml : function (str) {
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  function nextEvtId() {
    evtIdCounter++;
    return 'evt_' + evtIdCounter;
  }

  function getKnotNames() {
    if (window.editor && window.editor.parsedData && window.editor.parsedData.knots) {
      return Object.keys(window.editor.parsedData.knots);
    }
    return [];
  }

  function getVariableNames() {
    if (window.editor && window.editor.parsedData && window.editor.parsedData.variables) {
      return Object.keys(window.editor.parsedData.variables);
    }
    return [];
  }

  function getAllChannels() {
    var channels = DEFAULT_CHANNELS.slice();
    events.forEach(function (ev) {
      if (ev.channel && channels.indexOf(ev.channel) === -1) {
        channels.push(ev.channel);
      }
    });
    return channels;
  }

  function buildConditionWidget(conditions, containerId) {
    var container = document.getElementById(containerId);
    if (!container) return;
    if (window.conditionBuilder) {
      container.innerHTML = '';
      window.conditionBuilder.create(container, conditions || []);
    } else {
      var json = conditions && conditions.length ? JSON.stringify(conditions, null, 2) : '[]';
      container.innerHTML = '<label class="form-label">Conditions (JSON)</label>' +
        '<textarea class="form-input systems-condition-textarea" rows="3">' + escHtml(json) + '</textarea>';
    }
  }

  function readConditionWidget(containerId) {
    var container = document.getElementById(containerId);
    if (!container) return [];
    if (window.conditionBuilder && window.conditionBuilder.read) {
      return window.conditionBuilder.read(container);
    }
    var ta = container.querySelector('.systems-condition-textarea');
    if (ta) {
      try {
        var parsed = JSON.parse(ta.value);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch (e) { return []; }
    }
    return [];
  }

  // ============================================================
  // Initialization
  // ============================================================

  function init() {
    cacheDom();
    bindControls();
    populateChannelFilter();
  }

  function bindControls() {
    if (dom.channelFilter) {
      dom.channelFilter.addEventListener('change', function () {
        channelFilter = dom.channelFilter.value;
        renderEventList();
      });
    }
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', function () {
        searchQuery = dom.searchInput.value.toLowerCase();
        renderEventList();
      });
    }
    if (dom.addBtn) {
      dom.addBtn.addEventListener('click', function () { showEventForm(-1); });
    }
  }

  function populateChannelFilter() {
    if (!dom.channelFilter) return;
    var channels = getAllChannels();
    var html = '<option value="">All Channels</option>';
    channels.forEach(function (ch) {
      var icon = CHANNEL_ICONS[ch] || '\uD83D\uDCCC';
      html += '<option value="' + escHtml(ch) + '">' + icon + ' ' + escHtml(ch) + '</option>';
    });
    dom.channelFilter.innerHTML = html;
  }

  // ============================================================
  // Event List
  // ============================================================

  function renderEventList() {
    if (!dom.eventList) return;

    var filtered = events.filter(function (ev, i) {
      ev._idx = i;
      if (channelFilter && ev.channel !== channelFilter) return false;
      if (searchQuery) {
        var text = (ev.label + ' ' + (ev.content ? ev.content.title + ' ' + ev.content.body : '')).toLowerCase();
        if (text.indexOf(searchQuery) === -1) return false;
      }
      return true;
    });

    var html = '';
    if (!filtered.length) {
      html = '<div class="inspector-empty"><p>' +
        (events.length ? 'No events match filters.' : 'No events yet. Click + Add to create one.') +
        '</p></div>';
    }

    filtered.forEach(function (ev) {
      var icon = CHANNEL_ICONS[ev.channel] || '\uD83D\uDCCC';
      var triggerText = '';
      if (ev.trigger) {
        if (ev.trigger.type === 'knot') triggerText = '\u2192 knot: ' + (ev.trigger.value || '?');
        else if (ev.trigger.type === 'variable') triggerText = '\u2192 var: ' + (ev.trigger.value || '?');
        else triggerText = '\u2192 manual';
      }
      var condText = ev.condition && ev.condition.variable ? 'if ' + ev.condition.variable + ' ' + (ev.condition.op || '==') + ' ' + ev.condition.value : 'always';
      var bodyPreview = ev.content && ev.content.body ? ev.content.body.replace(/<[^>]*>/g, '').substring(0, 50) : '';
      if (ev.content && ev.content.body && ev.content.body.length > 50) bodyPreview += '...';

      html += '<div class="event-card" data-idx="' + ev._idx + '">' +
        '<div class="event-card-body">' +
        '<span class="channel-badge">' + icon + ' ' + escHtml(ev.channel || 'notification') + '</span>' +
        '<div class="event-card-info">' +
        '<div class="event-card-title">' + escHtml(ev.label || 'Untitled') + '</div>' +
        '<div class="event-card-meta">' + escHtml(triggerText) + '  ' + escHtml(condText) + '</div>' +
        (bodyPreview ? '<div class="event-card-preview">' + escHtml(bodyPreview) + '</div>' : '') +
        '</div>' +
        '</div>' +
        '<button class="btn btn-small btn-evt-delete" title="Delete">&times;</button>' +
        '</div>';
    });

    dom.eventList.innerHTML = html;

    // Bind card clicks
    dom.eventList.querySelectorAll('.event-card').forEach(function (card) {
      var idx = parseInt(card.getAttribute('data-idx'), 10);
      card.querySelector('.event-card-body').addEventListener('click', function () { showEventForm(idx); });
      var del = card.querySelector('.btn-evt-delete');
      if (del) del.addEventListener('click', function (e) {
        e.stopPropagation();
        events.splice(idx, 1);
        renderEventList();
      });
    });
  }

  // ============================================================
  // Event Form
  // ============================================================

  function showEventForm(idx) {
    editingIdx = idx;
    var ev = idx >= 0 ? JSON.parse(JSON.stringify(events[idx])) : {
      id: nextEvtId(),
      channel: 'notification',
      label: '',
      trigger: { type: 'knot', value: '' },
      condition: null,
      content: { title: '', body: '', media: '' },
      effects: [],
      once: true,
      tags: []
    };

    var channels = getAllChannels();
    var knots = getKnotNames();
    var vars = getVariableNames();
    var triggerType = ev.trigger ? ev.trigger.type || 'knot' : 'knot';

    var html = '<div class="systems-form">' +
      '<div class="systems-form-header"><h4>' + (idx >= 0 ? 'Edit Event' : 'New Event') + '</h4></div>' +

      // Channel
      '<div class="systems-form-field">' +
      '<label class="form-label">Channel</label>' +
      '<div style="display:flex;gap:6px">' +
      '<select class="form-input" id="evt-channel" style="flex:1">';
    channels.forEach(function (ch) {
      html += '<option value="' + escHtml(ch) + '"' + (ev.channel === ch ? ' selected' : '') + '>' + escHtml(ch) + '</option>';
    });
    html += '</select>' +
      '<input type="text" class="form-input" id="evt-channel-custom" placeholder="or custom..." style="flex:1">' +
      '</div></div>' +

      // Label
      '<div class="systems-form-field">' +
      '<label class="form-label">Label</label>' +
      '<input type="text" class="form-input" id="evt-label" value="' + escHtml(ev.label || '') + '" placeholder="Brief description">' +
      '</div>' +

      // Trigger
      '<div class="systems-form-field">' +
      '<label class="form-label">Trigger</label>' +
      '<div style="display:flex;gap:6px">' +
      '<select class="form-input" id="evt-trigger-type" style="flex:0 0 100px">' +
      '<option value="knot"' + (triggerType === 'knot' ? ' selected' : '') + '>Knot</option>' +
      '<option value="variable"' + (triggerType === 'variable' ? ' selected' : '') + '>Variable</option>' +
      '<option value="manual"' + (triggerType === 'manual' ? ' selected' : '') + '>Manual</option>' +
      '</select>' +
      '<select class="form-input" id="evt-trigger-knot" style="flex:1"' + (triggerType !== 'knot' ? ' hidden' : '') + '>' +
      '<option value="">-- Select knot --</option>';
    knots.forEach(function (k) {
      html += '<option value="' + escHtml(k) + '"' + (ev.trigger && ev.trigger.value === k ? ' selected' : '') + '>' + escHtml(k) + '</option>';
    });
    html += '</select>' +
      '<select class="form-input" id="evt-trigger-var" style="flex:1"' + (triggerType !== 'variable' ? ' hidden' : '') + '>' +
      '<option value="">-- Select variable --</option>';
    vars.forEach(function (v) {
      html += '<option value="' + escHtml(v) + '"' + (ev.trigger && ev.trigger.value === v ? ' selected' : '') + '>' + escHtml(v) + '</option>';
    });
    html += '</select>' +
      '</div></div>' +

      // Condition
      '<div class="systems-form-field" id="evt-condition-container"></div>' +

      // Content
      '<div class="systems-form-field">' +
      '<label class="form-label">Title</label>' +
      '<input type="text" class="form-input" id="evt-title" value="' + escHtml(ev.content ? ev.content.title || '' : '') + '">' +
      '</div>' +
      '<div class="systems-form-field">' +
      '<label class="form-label">Body</label>' +
      '<textarea class="form-input" id="evt-body" rows="3">' + escHtml(ev.content ? ev.content.body || '' : '') + '</textarea>' +
      '</div>' +
      '<div class="systems-form-field">' +
      '<label class="form-label">Media URL <span class="form-hint">(optional)</span></label>' +
      '<input type="text" class="form-input" id="evt-media" value="' + escHtml(ev.content ? ev.content.media || '' : '') + '" placeholder="image or icon URL">' +
      '</div>' +

      // Effects
      '<div class="systems-form-field">' +
      '<label class="form-label">Effects</label>' +
      '<div id="evt-effects-list"></div>' +
      '<button class="btn btn-link" id="btn-add-effect">+ Add effect</button>' +
      '</div>' +

      // Once + Tags
      '<div class="systems-form-field">' +
      '<label class="form-label"><input type="checkbox" id="evt-once"' + (ev.once !== false ? ' checked' : '') + '> Fire once only</label>' +
      '</div>' +
      '<div class="systems-form-field">' +
      '<label class="form-label">Tags <span class="form-hint">(comma-separated)</span></label>' +
      '<input type="text" class="form-input" id="evt-tags" value="' + escHtml((ev.tags || []).join(', ')) + '">' +
      '</div>' +

      // Actions
      '<div class="systems-form-actions">' +
      '<button class="btn btn-secondary" id="evt-cancel">Cancel</button>' +
      '<button class="btn btn-primary" id="evt-save">Save Event</button>' +
      '</div>' +
      '</div>';

    dom.eventList.innerHTML = html;

    // Build condition widget
    var conditions = ev.condition ? [ev.condition] : [];
    buildConditionWidget(conditions, 'evt-condition-container');

    // Render effects
    renderEffects(ev.effects || []);

    // Bind trigger type toggle
    var triggerSel = document.getElementById('evt-trigger-type');
    triggerSel.addEventListener('change', function () {
      document.getElementById('evt-trigger-knot').hidden = (triggerSel.value !== 'knot');
      document.getElementById('evt-trigger-var').hidden = (triggerSel.value !== 'variable');
    });

    // Bind add effect
    document.getElementById('btn-add-effect').addEventListener('click', function () {
      var current = readEffects();
      current.push({ variable: '', op: '+', value: 0 });
      renderEffects(current);
    });

    // Cancel
    document.getElementById('evt-cancel').addEventListener('click', function () {
      editingIdx = -1;
      renderEventList();
    });

    // Save
    document.getElementById('evt-save').addEventListener('click', function () {
      var customCh = document.getElementById('evt-channel-custom').value.trim();
      var channel = customCh || document.getElementById('evt-channel').value;

      var trigType = document.getElementById('evt-trigger-type').value;
      var trigValue = '';
      if (trigType === 'knot') trigValue = document.getElementById('evt-trigger-knot').value;
      else if (trigType === 'variable') trigValue = document.getElementById('evt-trigger-var').value;

      var conditions = readConditionWidget('evt-condition-container');
      var condition = conditions.length ? conditions[0] : null;

      var tagsStr = document.getElementById('evt-tags').value;
      var tags = tagsStr ? tagsStr.split(',').map(function (t) { return t.trim(); }).filter(Boolean) : [];

      var newEvt = {
        id: ev.id || nextEvtId(),
        channel: channel,
        label: document.getElementById('evt-label').value.trim(),
        trigger: { type: trigType, value: trigValue },
        condition: condition,
        content: {
          title: document.getElementById('evt-title').value.trim(),
          body: document.getElementById('evt-body').value,
          media: document.getElementById('evt-media').value.trim()
        },
        effects: readEffects(),
        once: document.getElementById('evt-once').checked,
        tags: tags
      };

      if (editingIdx >= 0) {
        events[editingIdx] = newEvt;
      } else {
        events.push(newEvt);
      }
      editingIdx = -1;
      populateChannelFilter();
      renderEventList();
    });
  }

  // ============================================================
  // Effects Editor
  // ============================================================

  function renderEffects(effectsList) {
    var container = document.getElementById('evt-effects-list');
    if (!container) return;
    var vars = getVariableNames();

    var html = '';
    effectsList.forEach(function (eff, i) {
      html += '<div class="effect-row" data-idx="' + i + '">' +
        '<input type="text" class="form-input effect-var" value="' + escHtml(eff.variable || '') + '" placeholder="variable" list="vars-datalist">' +
        '<select class="form-input effect-op" style="width:50px">' +
        '<option value="="' + (eff.op === '=' ? ' selected' : '') + '>=</option>' +
        '<option value="+"' + (eff.op === '+' ? ' selected' : '') + '>+</option>' +
        '<option value="-"' + (eff.op === '-' ? ' selected' : '') + '>-</option>' +
        '<option value="toggle"' + (eff.op === 'toggle' ? ' selected' : '') + '>toggle</option>' +
        '</select>' +
        '<input type="text" class="form-input effect-delta" value="' + escHtml(String(eff.value != null ? eff.value : 0)) + '" style="width:60px">' +
        '<button class="btn btn-small btn-remove-effect" title="Remove">&times;</button>' +
        '</div>';
    });

    container.innerHTML = html;

    container.querySelectorAll('.btn-remove-effect').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.closest('.effect-row').remove();
      });
    });
  }

  function readEffects() {
    var container = document.getElementById('evt-effects-list');
    if (!container) return [];
    var rows = container.querySelectorAll('.effect-row');
    var result = [];
    rows.forEach(function (row) {
      var variable = row.querySelector('.effect-var').value.trim();
      var op = row.querySelector('.effect-op').value;
      var valStr = row.querySelector('.effect-delta').value.trim();
      if (!variable) return;
      var value;
      if (valStr === 'true') value = true;
      else if (valStr === 'false') value = false;
      else value = isNaN(parseFloat(valStr)) ? 0 : parseFloat(valStr);
      result.push({ variable: variable, op: op, value: value });
    });
    return result;
  }

  // ============================================================
  // Import / Export
  // ============================================================

  function exportJSON() {
    return JSON.stringify({
      version: 1,
      channels: getAllChannels(),
      events: events.map(function (ev) {
        var clean = JSON.parse(JSON.stringify(ev));
        delete clean._idx;
        return clean;
      })
    }, null, 2);
  }

  function importJSON(json) {
    try {
      var data = typeof json === 'string' ? JSON.parse(json) : json;
      if (data && Array.isArray(data.events)) {
        events = data.events;
        evtIdCounter = events.length;
      } else if (Array.isArray(data)) {
        events = data;
        evtIdCounter = events.length;
      }
      populateChannelFilter();
      renderEventList();
    } catch (e) {
      console.warn('storyEvents: importJSON error:', e);
    }
  }

  function loadEvents(jsonPath) {
    if (!jsonPath) return Promise.resolve();
    return fetch(jsonPath)
      .then(function (r) { return r.json(); })
      .then(function (data) { importJSON(data); })
      .catch(function (err) { console.warn('storyEvents: loadEvents error:', err); });
  }

  // ============================================================
  // Legacy Compatibility
  // ============================================================

  // Shim: window.systemsEditor for backward compatibility
  var legacyShim = {
    loadFromProject: function (paths) {
      console.warn('systemsEditor.loadFromProject is deprecated. Use storyEvents.loadEvents()');
      // Legacy DD format — attempt to load events JSON if available
      if (paths && paths.events) {
        return loadEvents(paths.events);
      }
      return Promise.resolve();
    },
    getMessages: function () { return events.filter(function (e) { return e.channel === 'notification'; }); },
    getEvents: function () { return events; },
    getScreecherPosts: function () { return {}; },
    renderAll: function () { renderEventList(); }
  };

  // ============================================================
  // Public API
  // ============================================================

  window.storyEvents = {
    getEvents: function () { return events; },
    loadEvents: loadEvents,
    importJSON: importJSON,
    exportJSON: exportJSON,
    renderAll: function () {
      populateChannelFilter();
      renderEventList();
    }
  };

  // Backward compat
  window.systemsEditor = legacyShim;

  // --- Init on DOM ready ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
