/* ============================================================
   systems.js — Message, Event & Screecher editors for TellStory UI
   Exposes: window.systemsEditor
   ============================================================ */

(function () {
  'use strict';

  // --- State ---
  var messages = [];
  var events = [];
  var screecherPosts = {}; // { day: [posts] }
  var msgIdCounter = 0;
  var evtIdCounter = 0;
  var activeSubTab = 'messages';
  var editingMessageIdx = -1;
  var editingEventIdx = -1;
  var selectedScreecherDay = 1;

  // Characters populated dynamically from loaded story
  var CHARACTERS = [];
  var MSG_TYPES = ['text', 'email', 'dm', 'spam'];
  var TYPE_ICONS = { text: '\uD83D\uDCF1', email: '\uD83D\uDCE7', dm: '\uD83D\uDCAC', spam: '\uD83D\uDDD1' };

  // --- DOM cache ---
  var dom = {};

  function cacheDom() {
    dom.systemsPanel = document.getElementById('tab-systems');
    dom.subtabs = document.querySelectorAll('.systems-subtab');
    dom.messagesView = document.getElementById('systems-messages');
    dom.eventsView = document.getElementById('systems-events');
    dom.screecherView = document.getElementById('systems-screecher');
    dom.messageList = document.getElementById('message-list');
    dom.eventList = document.getElementById('event-list');
    dom.screecherDayBtns = document.getElementById('screecher-day-btns');
    dom.screecherPostList = document.getElementById('screecher-post-list');
  }

  // ============================================================
  // Initialization
  // ============================================================

  function init() {
    cacheDom();
    bindSubTabs();
  }

  function bindSubTabs() {
    dom.subtabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeSubTab = btn.getAttribute('data-subtab');
        dom.subtabs.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        dom.messagesView.hidden = (activeSubTab !== 'messages');
        dom.eventsView.hidden = (activeSubTab !== 'events');
        dom.screecherView.hidden = (activeSubTab !== 'screecher');
      });
    });
  }

  // ============================================================
  // Helpers
  // ============================================================

  function nextMsgId() {
    msgIdCounter++;
    return 'msg_' + msgIdCounter;
  }

  function nextEvtId() {
    evtIdCounter++;
    return 'custom_event_' + evtIdCounter;
  }

  function escHtml(str) {
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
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

  function makeSelect(options, selected, extraClass) {
    var html = '<select class="form-input' + (extraClass ? ' ' + extraClass : '') + '">';
    options.forEach(function (o) {
      var val = typeof o === 'object' ? o.value : o;
      var label = typeof o === 'object' ? o.label : o;
      html += '<option value="' + escHtml(val) + '"' + (val === selected ? ' selected' : '') + '>' + escHtml(label) + '</option>';
    });
    html += '</select>';
    return html;
  }

  function buildConditionWidget(conditions, containerId) {
    var container = document.getElementById(containerId);
    if (!container) return;

    if (window.conditionBuilder) {
      container.innerHTML = '';
      window.conditionBuilder.create(container, conditions || []);
    } else {
      // Fallback: textarea for manual JSON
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

    // Fallback: parse textarea
    var ta = container.querySelector('.systems-condition-textarea');
    if (ta) {
      try {
        var parsed = JSON.parse(ta.value);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch (e) {
        return [];
      }
    }
    return [];
  }

  // ============================================================
  // Message Editor
  // ============================================================

  function renderMessageList() {
    if (!dom.messageList) return;

    // Group by trigger type
    var knotMsgs = [];
    var dayMsgs = [];
    messages.forEach(function (m, i) {
      m._idx = i;
      if (m.trigger && m.trigger.knot) knotMsgs.push(m);
      else dayMsgs.push(m);
    });

    var html = '<div class="systems-list-header">' +
      '<span>Messages (' + messages.length + ')</span>' +
      '<button class="btn btn-small btn-primary" id="btn-add-message">+ Add</button>' +
      '</div>';

    if (knotMsgs.length) {
      html += '<div class="systems-group-label">Knot-Triggered</div>';
      knotMsgs.forEach(function (m) { html += renderMessageCard(m); });
    }
    if (dayMsgs.length) {
      html += '<div class="systems-group-label">Day-Triggered</div>';
      dayMsgs.forEach(function (m) { html += renderMessageCard(m); });
    }

    if (!messages.length) {
      html += '<div class="inspector-empty"><p>No messages. Add one or load from game.</p></div>';
    }

    dom.messageList.innerHTML = html;

    // Bind
    var addBtn = document.getElementById('btn-add-message');
    if (addBtn) addBtn.addEventListener('click', function () { showMessageForm(-1); });

    dom.messageList.querySelectorAll('.message-card').forEach(function (card) {
      var idx = parseInt(card.getAttribute('data-idx'), 10);
      card.querySelector('.message-card-body').addEventListener('click', function () { showMessageForm(idx); });
      var del = card.querySelector('.btn-msg-delete');
      if (del) del.addEventListener('click', function (e) {
        e.stopPropagation();
        messages.splice(idx, 1);
        renderMessageList();
      });
    });
  }

  function renderMessageCard(m) {
    var icon = TYPE_ICONS[m.type] || TYPE_ICONS.text;
    var trigger = m.trigger.knot ? ('knot: ' + m.trigger.knot) : ('day ' + m.trigger.day);
    var bodyPreview = (m.body || '').replace(/<[^>]*>/g, '').substring(0, 60);
    if ((m.body || '').length > 60) bodyPreview += '...';

    return '<div class="message-card" data-idx="' + m._idx + '">' +
      '<div class="message-card-body">' +
      '<span class="message-type-icon">' + icon + '</span>' +
      '<div class="message-card-info">' +
      '<div class="message-card-from">' + escHtml(m.from || '???') + ' <span class="message-card-trigger">' + escHtml(trigger) + '</span></div>' +
      '<div class="message-card-preview">' + escHtml(bodyPreview) + '</div>' +
      '</div>' +
      '</div>' +
      '<button class="btn btn-small btn-msg-delete" title="Delete">&times;</button>' +
      '</div>';
  }

  function showMessageForm(idx) {
    editingMessageIdx = idx;
    var m = idx >= 0 ? Object.assign({}, messages[idx]) : {
      id: nextMsgId(),
      trigger: { knot: '' },
      conditions: [],
      from: '',
      character: '',
      type: 'text',
      subject: '',
      body: '',
      intel: null,
      delay: 2000
    };
    // Deep copy conditions
    if (idx >= 0 && messages[idx].conditions) {
      m.conditions = JSON.parse(JSON.stringify(messages[idx].conditions));
    }

    var triggerType = m.trigger.knot !== undefined ? 'knot' : 'day';
    var knots = getKnotNames();
    var vars = getVariableNames();

    var html = '<div class="systems-form">' +
      '<div class="systems-form-header">' +
      '<h4>' + (idx >= 0 ? 'Edit Message' : 'New Message') + '</h4>' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Trigger Type</label>' +
      '<select class="form-input" id="msg-trigger-type">' +
      '<option value="knot"' + (triggerType === 'knot' ? ' selected' : '') + '>Knot</option>' +
      '<option value="day"' + (triggerType === 'day' ? ' selected' : '') + '>Day</option>' +
      '</select>' +
      '</div>' +

      '<div class="systems-form-field" id="msg-knot-field"' + (triggerType !== 'knot' ? ' hidden' : '') + '>' +
      '<label class="form-label">Knot</label>' +
      '<select class="form-input" id="msg-trigger-knot">' +
      '<option value="">-- Select knot --</option>';
    knots.forEach(function (k) {
      html += '<option value="' + escHtml(k) + '"' + (m.trigger.knot === k ? ' selected' : '') + '>' + escHtml(k) + '</option>';
    });
    html += '</select></div>' +

      '<div class="systems-form-field" id="msg-day-field"' + (triggerType !== 'day' ? ' hidden' : '') + '>' +
      '<label class="form-label">Day</label>' +
      '<input type="number" class="form-input" id="msg-trigger-day" min="1" max="5" value="' + (m.trigger.day || 1) + '">' +
      '</div>' +

      '<div class="systems-form-field" id="msg-conditions-container"></div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">From</label>' +
      '<input type="text" class="form-input" id="msg-from" value="' + escHtml(m.from || '') + '" placeholder="Maya Chen">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Character</label>' +
      '<select class="form-input" id="msg-character">' +
      '<option value="">(none)</option>';
    CHARACTERS.forEach(function (c) {
      html += '<option value="' + c + '"' + (m.character === c ? ' selected' : '') + '>' + c + '</option>';
    });
    html += '</select></div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Type</label>' +
      '<select class="form-input" id="msg-type">';
    MSG_TYPES.forEach(function (t) {
      html += '<option value="' + t + '"' + (m.type === t ? ' selected' : '') + '>' + t + '</option>';
    });
    html += '</select></div>' +

      '<div class="systems-form-field" id="msg-subject-field"' + (m.type !== 'email' ? ' hidden' : '') + '>' +
      '<label class="form-label">Subject</label>' +
      '<input type="text" class="form-input" id="msg-subject" value="' + escHtml(m.subject || '') + '">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Body</label>' +
      '<textarea class="form-input" id="msg-body" rows="4">' + escHtml(m.body || '') + '</textarea>' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Intel (variable set when read)</label>' +
      '<select class="form-input" id="msg-intel">' +
      '<option value="">(none)</option>';
    vars.forEach(function (v) {
      html += '<option value="' + escHtml(v) + '"' + (m.intel === v ? ' selected' : '') + '>' + escHtml(v) + '</option>';
    });
    html += '</select></div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Delay (ms)</label>' +
      '<input type="number" class="form-input" id="msg-delay" min="0" step="500" value="' + (m.delay || 2000) + '">' +
      '</div>' +

      '<div class="systems-form-actions">' +
      '<button class="btn btn-secondary" id="msg-cancel">Cancel</button>' +
      '<button class="btn btn-primary" id="msg-save">Save Message</button>' +
      '</div>' +
      '</div>';

    dom.messageList.innerHTML = html;

    // Build condition widget
    buildConditionWidget(m.conditions, 'msg-conditions-container');

    // Bind trigger type toggle
    var triggerSel = document.getElementById('msg-trigger-type');
    triggerSel.addEventListener('change', function () {
      document.getElementById('msg-knot-field').hidden = (triggerSel.value !== 'knot');
      document.getElementById('msg-day-field').hidden = (triggerSel.value !== 'day');
    });

    // Bind type toggle for subject field
    var typeSel = document.getElementById('msg-type');
    typeSel.addEventListener('change', function () {
      document.getElementById('msg-subject-field').hidden = (typeSel.value !== 'email');
    });

    // Cancel
    document.getElementById('msg-cancel').addEventListener('click', function () {
      editingMessageIdx = -1;
      renderMessageList();
    });

    // Save
    document.getElementById('msg-save').addEventListener('click', function () {
      var tt = document.getElementById('msg-trigger-type').value;
      var trigger;
      if (tt === 'knot') {
        trigger = { knot: document.getElementById('msg-trigger-knot').value };
      } else {
        trigger = { day: parseInt(document.getElementById('msg-trigger-day').value, 10) || 1 };
      }

      var conditions = readConditionWidget('msg-conditions-container');

      var newMsg = {
        id: m.id || nextMsgId(),
        trigger: trigger,
        conditions: conditions.length ? conditions : [],
        from: document.getElementById('msg-from').value.trim(),
        character: document.getElementById('msg-character').value || null,
        type: document.getElementById('msg-type').value,
        subject: document.getElementById('msg-subject').value.trim(),
        body: document.getElementById('msg-body').value,
        intel: document.getElementById('msg-intel').value || null,
        delay: parseInt(document.getElementById('msg-delay').value, 10) || 2000
      };

      // Add conditions to trigger if they exist (matching game format)
      if (conditions.length) {
        newMsg.trigger.condition = conditions.length === 1 ? conditions[0] : conditions;
      }

      if (editingMessageIdx >= 0) {
        messages[editingMessageIdx] = newMsg;
      } else {
        messages.push(newMsg);
      }
      editingMessageIdx = -1;
      renderMessageList();
    });
  }

  // ============================================================
  // Event Editor
  // ============================================================

  function renderEventList() {
    if (!dom.eventList) return;

    var html = '<div class="systems-list-header">' +
      '<span>Events (' + events.length + ')</span>' +
      '<button class="btn btn-small btn-primary" id="btn-add-event">+ Add</button>' +
      '</div>';

    events.forEach(function (ev, i) {
      html += renderEventCard(ev, i);
    });

    if (!events.length) {
      html += '<div class="inspector-empty"><p>No events. Add one or load from game.</p></div>';
    }

    dom.eventList.innerHTML = html;

    // Bind
    var addBtn = document.getElementById('btn-add-event');
    if (addBtn) addBtn.addEventListener('click', function () { showEventForm(-1); });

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

  function renderEventCard(ev, idx) {
    return '<div class="event-card" data-idx="' + idx + '">' +
      '<div class="event-card-body">' +
      '<span class="event-label-badge">' + escHtml(ev.label || 'EVENT') + '</span>' +
      '<div class="event-card-info">' +
      '<div class="event-card-title">' + escHtml(ev.title || 'Untitled') + '</div>' +
      '<span class="event-day-range">Day ' + (ev.minDay || '?') + '-' + (ev.maxDay || '?') + '</span>' +
      '</div>' +
      '</div>' +
      '<button class="btn btn-small btn-evt-delete" title="Delete">&times;</button>' +
      '</div>';
  }

  function showEventForm(idx) {
    editingEventIdx = idx;
    var ev = idx >= 0 ? JSON.parse(JSON.stringify(events[idx])) : {
      id: nextEvtId(),
      label: '',
      title: '',
      body: '',
      minDay: 1,
      maxDay: 5,
      conditions: [],
      choices: [
        { text: '', effects: {}, result: '' }
      ]
    };

    var html = '<div class="systems-form">' +
      '<div class="systems-form-header">' +
      '<h4>' + (idx >= 0 ? 'Edit Event' : 'New Event') + '</h4>' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">ID</label>' +
      '<input type="text" class="form-input" id="evt-id" value="' + escHtml(ev.id || '') + '">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Label</label>' +
      '<input type="text" class="form-input" id="evt-label" value="' + escHtml(ev.label || '') + '" placeholder="LEGAL THREAT">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Title</label>' +
      '<input type="text" class="form-input" id="evt-title" value="' + escHtml(ev.title || '') + '" placeholder="Cease and Desist">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Body</label>' +
      '<textarea class="form-input" id="evt-body" rows="4">' + escHtml(ev.body || '') + '</textarea>' +
      '</div>' +

      '<div class="systems-form-field systems-form-row">' +
      '<div>' +
      '<label class="form-label">Min Day</label>' +
      '<input type="number" class="form-input" id="evt-min-day" min="1" max="5" value="' + (ev.minDay || 1) + '">' +
      '</div>' +
      '<div>' +
      '<label class="form-label">Max Day</label>' +
      '<input type="number" class="form-input" id="evt-max-day" min="1" max="5" value="' + (ev.maxDay || 5) + '">' +
      '</div>' +
      '</div>' +

      '<div class="systems-form-field" id="evt-conditions-container"></div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Choices</label>' +
      '<div id="evt-choices-list"></div>' +
      '<button class="btn btn-link" id="btn-add-choice-evt">+ Add Choice</button>' +
      '</div>' +

      '<div class="systems-form-actions">' +
      '<button class="btn btn-secondary" id="evt-cancel">Cancel</button>' +
      '<button class="btn btn-primary" id="evt-save">Save Event</button>' +
      '</div>' +
      '</div>';

    dom.eventList.innerHTML = html;

    // Build condition widget
    buildConditionWidget(ev.conditions, 'evt-conditions-container');

    // Render choices
    renderEventChoices(ev.choices || []);

    // Add choice
    document.getElementById('btn-add-choice-evt').addEventListener('click', function () {
      var choicesContainer = document.getElementById('evt-choices-list');
      var currentChoices = readEventChoices();
      currentChoices.push({ text: '', effects: {}, result: '' });
      renderEventChoices(currentChoices);
    });

    // Cancel
    document.getElementById('evt-cancel').addEventListener('click', function () {
      editingEventIdx = -1;
      renderEventList();
    });

    // Save
    document.getElementById('evt-save').addEventListener('click', function () {
      var conditions = readConditionWidget('evt-conditions-container');
      var newEvt = {
        id: document.getElementById('evt-id').value.trim() || nextEvtId(),
        label: document.getElementById('evt-label').value.trim(),
        title: document.getElementById('evt-title').value.trim(),
        body: document.getElementById('evt-body').value,
        minDay: parseInt(document.getElementById('evt-min-day').value, 10) || 1,
        maxDay: parseInt(document.getElementById('evt-max-day').value, 10) || 5,
        conditions: conditions.length ? conditions : [],
        choices: readEventChoices()
      };

      if (editingEventIdx >= 0) {
        events[editingEventIdx] = newEvt;
      } else {
        events.push(newEvt);
      }
      editingEventIdx = -1;
      renderEventList();
    });
  }

  function renderEventChoices(choices) {
    var container = document.getElementById('evt-choices-list');
    if (!container) return;
    var vars = getVariableNames();

    var html = '';
    choices.forEach(function (ch, ci) {
      html += '<div class="choice-block" data-choice-idx="' + ci + '">' +
        '<div class="choice-block-header">' +
        '<span>Choice ' + (ci + 1) + '</span>' +
        '<button class="btn btn-small btn-choice-remove" data-ci="' + ci + '" title="Remove">&times;</button>' +
        '</div>' +
        '<div class="systems-form-field">' +
        '<label class="form-label">Text</label>' +
        '<input type="text" class="form-input choice-text" value="' + escHtml(ch.text || '') + '">' +
        '</div>' +
        '<div class="systems-form-field">' +
        '<label class="form-label">Effects</label>' +
        '<div class="effects-list" data-ci="' + ci + '">';

      var effectKeys = ch.effects ? Object.keys(ch.effects) : [];
      effectKeys.forEach(function (ek, ei) {
        html += renderEffectRow(ek, ch.effects[ek], ci, ei, vars);
      });

      html += '</div>' +
        '<button class="btn btn-link btn-add-effect" data-ci="' + ci + '">+ Add effect</button>' +
        '</div>' +
        '<div class="systems-form-field">' +
        '<label class="form-label">Result</label>' +
        '<textarea class="form-input choice-result" rows="2">' + escHtml(ch.result || '') + '</textarea>' +
        '</div>' +
        '</div>';
    });

    container.innerHTML = html;

    // Bind remove choice
    container.querySelectorAll('.btn-choice-remove').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var current = readEventChoices();
        current.splice(parseInt(btn.getAttribute('data-ci'), 10), 1);
        renderEventChoices(current);
      });
    });

    // Bind add effect
    container.querySelectorAll('.btn-add-effect').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ci = parseInt(btn.getAttribute('data-ci'), 10);
        var effectsList = container.querySelector('.effects-list[data-ci="' + ci + '"]');
        var eidx = effectsList.querySelectorAll('.effect-row').length;
        var div = document.createElement('div');
        div.innerHTML = renderEffectRow('', 0, ci, eidx, vars);
        effectsList.appendChild(div.firstChild);
        bindEffectRemove(effectsList);
      });
    });

    // Bind effect remove buttons
    container.querySelectorAll('.effects-list').forEach(function (el) {
      bindEffectRemove(el);
    });
  }

  function bindEffectRemove(effectsList) {
    effectsList.querySelectorAll('.btn-remove-effect').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.closest('.effect-row').remove();
      });
    });
  }

  function renderEffectRow(variable, delta, ci, ei, vars) {
    return '<div class="effect-row">' +
      '<input type="text" class="form-input effect-var" value="' + escHtml(variable || '') + '" placeholder="variable" list="vars-datalist">' +
      '<input type="number" class="form-input effect-delta" value="' + (delta || 0) + '" step="1">' +
      '<button class="btn btn-small btn-remove-effect" title="Remove">&times;</button>' +
      '</div>';
  }

  function readEventChoices() {
    var container = document.getElementById('evt-choices-list');
    if (!container) return [];
    var blocks = container.querySelectorAll('.choice-block');
    var choices = [];
    blocks.forEach(function (block) {
      var text = block.querySelector('.choice-text').value;
      var result = block.querySelector('.choice-result').value;
      var effects = {};
      block.querySelectorAll('.effect-row').forEach(function (row) {
        var v = row.querySelector('.effect-var').value.trim();
        var d = row.querySelector('.effect-delta').value;
        if (v) {
          var numVal = parseFloat(d);
          // Check for boolean-like values
          if (d === 'true') effects[v] = true;
          else if (d === 'false') effects[v] = false;
          else effects[v] = isNaN(numVal) ? 0 : numVal;
        }
      });
      choices.push({ text: text, effects: effects, result: result });
    });
    return choices;
  }

  // ============================================================
  // Screecher Editor
  // ============================================================

  function renderScreecherEditor() {
    if (!dom.screecherDayBtns || !dom.screecherPostList) return;

    // Day selector buttons
    var dayHtml = '';
    for (var d = 1; d <= 5; d++) {
      dayHtml += '<button class="btn btn-small screecher-day-btn' + (d === selectedScreecherDay ? ' active' : '') + '" data-day="' + d + '">' + d + '</button>';
    }
    dom.screecherDayBtns.innerHTML = dayHtml;

    dom.screecherDayBtns.querySelectorAll('.screecher-day-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedScreecherDay = parseInt(btn.getAttribute('data-day'), 10);
        renderScreecherEditor();
      });
    });

    // Post list for selected day
    var posts = screecherPosts[selectedScreecherDay] || [];
    var html = '<div class="systems-list-header">' +
      '<span>Day ' + selectedScreecherDay + ' Posts (' + posts.length + ')</span>' +
      '<button class="btn btn-small btn-primary" id="btn-add-screecher-post">+ Add</button>' +
      '</div>';

    posts.forEach(function (p, i) {
      html += '<div class="screecher-post-card" data-idx="' + i + '">' +
        '<div class="screecher-post-body" data-idx="' + i + '">' +
        '<span class="screecher-handle">' + (p.verified ? '&#10003; ' : '') + '@' + escHtml(p.handle || '') + '</span>' +
        '<span class="screecher-type-badge">' + escHtml(p.type || 'normal') + '</span>' +
        '<div class="screecher-post-text">' + escHtml((p.text || '').substring(0, 80)) + '</div>' +
        '</div>' +
        '<div class="screecher-post-actions">' +
        '<button class="btn btn-small btn-screecher-edit" data-idx="' + i + '">Edit</button>' +
        '<button class="btn btn-small btn-screecher-delete" data-idx="' + i + '">&times;</button>' +
        '</div>' +
        '</div>';
    });

    if (!posts.length) {
      html += '<div class="inspector-empty"><p>No posts for day ' + selectedScreecherDay + '.</p></div>';
    }

    dom.screecherPostList.innerHTML = html;

    // Bind add
    var addBtn = document.getElementById('btn-add-screecher-post');
    if (addBtn) addBtn.addEventListener('click', function () { showScreecherPostForm(-1); });

    // Bind edit
    dom.screecherPostList.querySelectorAll('.btn-screecher-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showScreecherPostForm(parseInt(btn.getAttribute('data-idx'), 10));
      });
    });

    // Bind delete
    dom.screecherPostList.querySelectorAll('.btn-screecher-delete').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        var posts = screecherPosts[selectedScreecherDay] || [];
        posts.splice(idx, 1);
        screecherPosts[selectedScreecherDay] = posts;
        renderScreecherEditor();
      });
    });
  }

  function showScreecherPostForm(idx) {
    var posts = screecherPosts[selectedScreecherDay] || [];
    var p = idx >= 0 ? Object.assign({}, posts[idx]) : {
      handle: '',
      text: '',
      type: 'normal',
      verified: false
    };

    var html = '<div class="systems-form">' +
      '<div class="systems-form-header"><h4>' + (idx >= 0 ? 'Edit Post' : 'New Post') + '</h4></div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Handle</label>' +
      '<input type="text" class="form-input" id="scr-handle" value="' + escHtml(p.handle || '') + '" placeholder="username">' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Text</label>' +
      '<textarea class="form-input" id="scr-text" rows="3">' + escHtml(p.text || '') + '</textarea>' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label">Type</label>' +
      '<select class="form-input" id="scr-type">' +
      '<option value="normal"' + (p.type === 'normal' ? ' selected' : '') + '>normal</option>' +
      '<option value="lead"' + (p.type === 'lead' ? ' selected' : '') + '>lead</option>' +
      '<option value="bot"' + (p.type === 'bot' ? ' selected' : '') + '>bot</option>' +
      '<option value="replyable"' + (p.type === 'replyable' ? ' selected' : '') + '>replyable</option>' +
      '</select>' +
      '</div>' +

      '<div class="systems-form-field">' +
      '<label class="form-label"><input type="checkbox" id="scr-verified"' + (p.verified ? ' checked' : '') + '> Verified</label>' +
      '</div>' +

      '<div class="systems-form-actions">' +
      '<button class="btn btn-secondary" id="scr-cancel">Cancel</button>' +
      '<button class="btn btn-primary" id="scr-save">Save Post</button>' +
      '</div>' +
      '</div>';

    dom.screecherPostList.innerHTML = html;

    document.getElementById('scr-cancel').addEventListener('click', function () {
      renderScreecherEditor();
    });

    document.getElementById('scr-save').addEventListener('click', function () {
      var newPost = {
        handle: document.getElementById('scr-handle').value.trim(),
        text: document.getElementById('scr-text').value,
        type: document.getElementById('scr-type').value,
        verified: document.getElementById('scr-verified').checked
      };

      if (!screecherPosts[selectedScreecherDay]) {
        screecherPosts[selectedScreecherDay] = [];
      }

      if (idx >= 0) {
        screecherPosts[selectedScreecherDay][idx] = newPost;
      } else {
        screecherPosts[selectedScreecherDay].push(newPost);
      }
      renderScreecherEditor();
    });
  }

  // ============================================================
  // Loading from game files
  // ============================================================

  function loadFromProject(paths) {
    paths = paths || {};
    var tasks = [];
    if (paths.messages) tasks.push(loadFileAs(paths.messages, 'messages'));
    if (paths.events) tasks.push(loadFileAs(paths.events, 'events'));
    if (paths.screecher) tasks.push(loadFileAs(paths.screecher, 'screecher'));
    if (tasks.length === 0) return;
    return Promise.all(tasks).then(function () {
      renderMessageList();
      renderEventList();
      renderScreecherEditor();
    }).catch(function (err) {
      console.warn('systemsEditor: loadFromProject error:', err);
    });
  }

  function loadFileAs(url, type) {
    return fetch(url)
      .then(function (r) { return r.text(); })
      .then(function (text) {
        if (type === 'messages') { messages = parseMessagesJS(text); msgIdCounter = messages.length; }
        if (type === 'events') { events = parseEventsJS(text); evtIdCounter = events.length; }
        if (type === 'screecher') { screecherPosts = parseScreecherJS(text); }
      })
      .catch(function (err) { console.warn('Could not load ' + url + ':', err); });
  }

  // ============================================================
  // Parsing game files (regex-based, since they contain arrow fns)
  // ============================================================

  function parseMessagesJS(text) {
    var result = [];
    // Match each message object in the PHONE_MESSAGES array
    // Strategy: find each top-level { ... } block within the array
    var arrayMatch = text.match(/const\s+PHONE_MESSAGES\s*=\s*\[([\s\S]*)\];/);
    if (!arrayMatch) return result;

    var content = arrayMatch[1];
    var blocks = extractObjectBlocks(content);

    blocks.forEach(function (block, i) {
      var msg = {
        id: 'msg_' + (i + 1),
        trigger: {},
        conditions: [],
        from: extractStringField(block, 'from'),
        character: extractStringField(block, 'character') || null,
        type: extractStringField(block, 'type') || 'text',
        subject: extractStringField(block, 'subject') || '',
        body: extractStringField(block, 'body') || '',
        intel: extractStringField(block, 'intel') || null,
        delay: extractNumberField(block, 'delay') || 0
      };

      // Parse trigger
      var triggerMatch = block.match(/trigger:\s*\{([^}]*(?:\{[^}]*\}[^}]*)*)\}/);
      if (triggerMatch) {
        var trigStr = triggerMatch[1];
        var knotMatch = trigStr.match(/knot:\s*'([^']*)'|knot:\s*"([^"]*)"/);
        if (knotMatch) msg.trigger.knot = knotMatch[1] || knotMatch[2];
        var dayMatch = trigStr.match(/day:\s*(\d+)/);
        if (dayMatch) msg.trigger.day = parseInt(dayMatch[1], 10);

        // Parse inline conditions from trigger
        var condMatch = trigStr.match(/condition:\s*(\[[\s\S]*?\]|\{[^}]*\})/);
        if (condMatch) {
          try {
            // Try to parse as JSON (replace single quotes with double)
            var condJson = condMatch[1].replace(/'/g, '"').replace(/(\w+):/g, '"$1":');
            var parsed = JSON.parse(condJson);
            msg.conditions = Array.isArray(parsed) ? parsed : [parsed];
          } catch (e) {
            // Store as raw string
            msg.conditions = [];
          }
        }
      }

      result.push(msg);
    });

    return result;
  }

  function parseEventsJS(text) {
    var result = [];
    var arrayMatch = text.match(/const\s+RANDOM_EVENTS\s*=\s*\[([\s\S]*)\];/);
    if (!arrayMatch) return result;

    var content = arrayMatch[1];
    // Events are more complex — use brace-depth tracking
    var blocks = extractTopLevelObjects(content);

    blocks.forEach(function (block, i) {
      var ev = {
        id: extractStringField(block, 'id') || 'event_' + (i + 1),
        label: extractStringField(block, 'label') || '',
        title: extractStringField(block, 'title') || '',
        body: extractStringField(block, 'body') || '',
        minDay: extractNumberField(block, 'minDay') || 1,
        maxDay: extractNumberField(block, 'maxDay') || 5,
        conditions: [],
        choices: []
      };

      // Parse condition (arrow function — extract variable references)
      var condMatch = block.match(/condition:\s*\(.*?\)\s*=>\s*(.*?)(?=,\s*\n\s*choices)/s);
      if (condMatch) {
        var condStr = condMatch[1].trim();
        // Extract eng.getVariable('xxx') calls
        var varRefs = [];
        var re = /eng\.getVariable\(['"](\w+)['"]\)/g;
        var vm;
        while ((vm = re.exec(condStr)) !== null) {
          // Determine operator from context
          var isNegated = condStr.indexOf('!' + 'eng.getVariable') >= 0 ||
            condStr.substring(Math.max(0, condStr.indexOf(vm[0]) - 2), condStr.indexOf(vm[0])).indexOf('!') >= 0;
          varRefs.push({
            variable: vm[1],
            op: isNegated ? '==' : '>',
            value: isNegated ? false : 0
          });
        }
        if (varRefs.length) ev.conditions = varRefs;
      }

      // Parse choices
      var choicesMatch = block.match(/choices:\s*\[([\s\S]*)\]\s*$/m);
      if (choicesMatch) {
        var choiceBlocks = extractObjectBlocks(choicesMatch[1]);
        choiceBlocks.forEach(function (cb) {
          var choice = {
            text: extractStringField(cb, 'text') || '',
            effects: {},
            result: extractStringField(cb, 'result') || ''
          };

          // Parse effects: { key: value, ... }
          var effectsMatch = cb.match(/effects:\s*\{([^}]*)\}/);
          if (effectsMatch) {
            var pairs = effectsMatch[1].split(',');
            pairs.forEach(function (pair) {
              var kv = pair.trim().match(/(\w+):\s*(-?\d+|true|false)/);
              if (kv) {
                var val = kv[2];
                if (val === 'true') choice.effects[kv[1]] = true;
                else if (val === 'false') choice.effects[kv[1]] = false;
                else choice.effects[kv[1]] = parseInt(val, 10);
              }
            });
          }
          ev.choices.push(choice);
        });
      }

      result.push(ev);
    });

    return result;
  }

  function parseScreecherJS(text) {
    var result = {};
    var arrayMatch = text.match(/const\s+SCREECHER_POSTS\s*=\s*\{([\s\S]*)\};/);
    if (!arrayMatch) return result;

    // Find each day's array: N: [ ... ]
    var dayRe = /(\d+):\s*\[([\s\S]*?)(?=\n\s*\d+:\s*\[|\n\s*\};)/g;
    var dm;
    while ((dm = dayRe.exec(arrayMatch[1])) !== null) {
      var day = parseInt(dm[1], 10);
      var blocks = extractObjectBlocks(dm[2]);
      result[day] = blocks.map(function (block) {
        return {
          handle: extractStringField(block, 'handle') || '',
          text: extractStringField(block, 'text') || '',
          type: extractStringField(block, 'type') || 'normal',
          verified: /verified:\s*true/.test(block)
        };
      });
    }
    return result;
  }

  // --- Parsing helpers ---

  function extractObjectBlocks(str) {
    var blocks = [];
    var depth = 0;
    var start = -1;

    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === '{') {
        if (depth === 0) start = i;
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0 && start >= 0) {
          blocks.push(str.substring(start, i + 1));
          start = -1;
        }
      }
    }
    return blocks;
  }

  function extractTopLevelObjects(str) {
    // Same as extractObjectBlocks but only at the top level
    return extractObjectBlocks(str);
  }

  function extractStringField(block, field) {
    // Match field: 'value' or field: "value" (handling escaped quotes)
    var re = new RegExp(field + ":\\s*'((?:[^'\\\\]|\\\\.)*)'|" + field + ':\\s*"((?:[^"\\\\]|\\\\.)*)"');
    var m = block.match(re);
    if (m) return (m[1] || m[2] || '').replace(/\\'/g, "'").replace(/\\"/g, '"');
    // Try backtick template
    var btRe = new RegExp(field + ':\\s*`((?:[^`\\\\]|\\\\.)*)`');
    var btm = block.match(btRe);
    if (btm) return btm[1];
    return null;
  }

  function extractNumberField(block, field) {
    var re = new RegExp(field + ':\\s*(-?\\d+)');
    var m = block.match(re);
    return m ? parseInt(m[1], 10) : null;
  }

  // ============================================================
  // Export
  // ============================================================

  function exportMessagesJS() {
    var lines = [
      '// ============================================================',
      '// Deadline Democracy - Phone/Email Messages',
      '// Generated by Story Editor',
      '// ============================================================',
      '',
      'const PHONE_MESSAGES = ['
    ];

    messages.forEach(function (m, i) {
      var triggerParts = [];
      if (m.trigger.knot) triggerParts.push("knot: '" + m.trigger.knot + "'");
      if (m.trigger.day) triggerParts.push('day: ' + m.trigger.day);
      if (m.conditions && m.conditions.length) {
        var condStr = m.conditions.length === 1
          ? JSON.stringify(m.conditions[0])
          : JSON.stringify(m.conditions);
        triggerParts.push('condition: ' + condStr);
      }

      lines.push('    {');
      lines.push('        trigger: { ' + triggerParts.join(', ') + ' },');
      lines.push("        from: '" + escapeJS(m.from) + "',");
      if (m.character) lines.push("        character: '" + m.character + "',");
      lines.push("        type: '" + m.type + "',");
      if (m.type === 'email' && m.subject) lines.push("        subject: '" + escapeJS(m.subject) + "',");
      lines.push("        body: '" + escapeJS(m.body) + "',");
      if (m.intel) lines.push("        intel: '" + m.intel + "',");
      if (m.delay) lines.push('        delay: ' + m.delay);
      lines.push('    }' + (i < messages.length - 1 ? ',' : ''));
    });

    lines.push('];');
    lines.push('');
    lines.push('window.PHONE_MESSAGES = PHONE_MESSAGES;');
    lines.push('');
    return lines.join('\n');
  }

  function exportEventsJS() {
    var lines = [
      '// ============================================================',
      '// Deadline Democracy - Random Events',
      '// Generated by Story Editor',
      '// ============================================================',
      '',
      'const RANDOM_EVENTS = ['
    ];

    events.forEach(function (ev, i) {
      lines.push('    {');
      lines.push("        id: '" + escapeJS(ev.id) + "',");
      lines.push("        label: '" + escapeJS(ev.label) + "',");
      lines.push("        title: '" + escapeJS(ev.title) + "',");
      lines.push("        body: '" + escapeJS(ev.body) + "',");
      lines.push('        minDay: ' + ev.minDay + ', maxDay: ' + ev.maxDay + ',');

      if (ev.conditions && ev.conditions.length) {
        var condParts = ev.conditions.map(function (c) {
          return "eng.getVariable('" + c.variable + "')";
        });
        lines.push('        condition: (eng) => ' + condParts.join(' && ') + ',');
      }

      lines.push('        choices: [');
      ev.choices.forEach(function (ch, ci) {
        var effectParts = [];
        if (ch.effects) {
          Object.keys(ch.effects).forEach(function (k) {
            var v = ch.effects[k];
            effectParts.push(k + ': ' + (typeof v === 'boolean' ? v : v));
          });
        }
        lines.push("            { text: '" + escapeJS(ch.text) + "', effects: { " + effectParts.join(', ') + " }, result: '" + escapeJS(ch.result) + "' }" + (ci < ev.choices.length - 1 ? ',' : ''));
      });
      lines.push('        ]');

      lines.push('    }' + (i < events.length - 1 ? ',' : ''));
    });

    lines.push('];');
    lines.push('');
    lines.push('window.RANDOM_EVENTS = RANDOM_EVENTS;');
    lines.push('');
    return lines.join('\n');
  }

  function exportScreecherJS() {
    var lines = [
      '// ============================================================',
      '// Deadline Democracy - Screecher Posts',
      '// Generated by Story Editor',
      '// ============================================================',
      '',
      'const SCREECHER_POSTS = {'
    ];

    var days = Object.keys(screecherPosts).sort(function (a, b) { return a - b; });
    days.forEach(function (day, di) {
      var posts = screecherPosts[day];
      lines.push('    ' + day + ': [');
      posts.forEach(function (p, pi) {
        lines.push('        {');
        lines.push("            handle: '" + escapeJS(p.handle) + "',");
        if (p.verified) lines.push('            verified: true,');
        lines.push("            text: '" + escapeJS(p.text) + "',");
        lines.push("            type: '" + (p.type || 'normal') + "'");
        lines.push('        }' + (pi < posts.length - 1 ? ',' : ''));
      });
      lines.push('    ]' + (di < days.length - 1 ? ',' : ''));
    });

    lines.push('};');
    lines.push('');
    lines.push('window.SCREECHER_POSTS = SCREECHER_POSTS;');
    lines.push('');
    return lines.join('\n');
  }

  function escapeJS(str) {
    if (!str) return '';
    return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '');
  }

  // ============================================================
  // Public API
  // ============================================================

  window.systemsEditor = {
    messages: messages,
    events: events,
    screecherPosts: screecherPosts,

    loadFromProject: loadFromProject,
    getMessages: function () { return messages; },
    getEvents: function () { return events; },
    getScreecherPosts: function () { return screecherPosts; },
    exportMessagesJS: exportMessagesJS,
    exportEventsJS: exportEventsJS,
    exportScreecherJS: exportScreecherJS,

    // For editor.js integration
    renderAll: function () {
      renderMessageList();
      renderEventList();
      renderScreecherEditor();
    }
  };

  // --- Init on DOM ready ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
