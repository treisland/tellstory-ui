/* ============================================================
   TellStory Plugin — Phone Inbox
   Tabbed message viewer: texts, emails, DMs.
   Reads # TYPE: message knots from the story.
   ============================================================ */
(function () {
  'use strict';

  if (!window.designerPlugins) {
    console.warn('[Phone Inbox] Plugin system not loaded');
    return;
  }

  function escHtml(s) { if (!s) return ''; var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  var _messages = [];      // collected message knots (rebuilt on story start)
  var _readMessages = {};  // messageId -> true
  var _visitedKnots = {};  // knotName -> true (tracked via onSceneEnter hook)
  var _currentPlaybackKnot = null;
  var _currentTab = 'all';
  var _collected = false;  // prevent re-collecting on every render

  // ── Collect messages from parsedData ──────────────────────

  function collectMessages() {
    _messages = [];
    var pd = window.TSCore && window.TSCore.state && window.TSCore.state.parsedData;
    if (!pd || !pd.knots) return;

    var knotNames = Object.keys(pd.knots);
    for (var i = 0; i < knotNames.length; i++) {
      var knot = pd.knots[knotNames[i]];
      var tags = knot.tags || [];
      var type = null;
      var msg = { id: knotNames[i], sender: '', character: '', messageType: 'text', body: '', triggerKnot: null, triggerVar: null, intel: null, delay: 0, day: null };

      for (var t = 0; t < tags.length; t++) {
        var tag = tags[t];
        if (/^TYPE:\s*message$/i.test(tag)) type = 'message';
        var m;
        if ((m = tag.match(/^SENDER:\s*(.+)$/i))) msg.sender = m[1].trim();
        if ((m = tag.match(/^CHARACTER:\s*(.+)$/i))) msg.character = m[1].trim();
        if ((m = tag.match(/^MESSAGE_TYPE:\s*(.+)$/i))) msg.messageType = m[1].trim().toLowerCase();
        if ((m = tag.match(/^TRIGGER_KNOT:\s*(.+)$/i))) msg.triggerKnot = m[1].trim();
        if ((m = tag.match(/^TRIGGER_VAR:\s*(.+)$/i))) msg.triggerVar = m[1].trim();
        if ((m = tag.match(/^INTEL:\s*(.+)$/i))) msg.intel = m[1].trim();
        if ((m = tag.match(/^DELAY:\s*(\d+)$/i))) msg.delay = parseInt(m[1], 10);
        if ((m = tag.match(/^DAY:\s*(.+)$/i))) msg.day = m[1].trim();
      }

      if (type === 'message') {
        // Body is the knot's content (paragraphs)
        var content = knot.content;
        if (Array.isArray(content)) {
          msg.body = content.filter(function (l) { return l.trim() && !/^[#~*+]/.test(l.trim()); }).join('\n');
        } else if (typeof content === 'string') {
          msg.body = content;
        }
        _messages.push(msg);
      }
    }
  }

  // ── Check which messages should be visible ────────────────

  function getVisibleMessages(story) {
    var visible = [];
    for (var i = 0; i < _messages.length; i++) {
      var msg = _messages[i];
      var show = false;

      // Trigger by knot visited — check against our tracked visited set
      if (msg.triggerKnot) {
        if (_visitedKnots[msg.triggerKnot]) show = true;
      }

      // Trigger by variable
      if (msg.triggerVar && story && story.variablesState) {
        try {
          if (story.variablesState[msg.triggerVar]) show = true;
        } catch (e) { /* noop */ }
      }

      // No trigger = always visible
      if (!msg.triggerKnot && !msg.triggerVar) show = true;

      if (show) visible.push(msg);
    }

    // Filter by tab
    if (_currentTab !== 'all') {
      visible = visible.filter(function (m) { return m.messageType === _currentTab; });
    }

    return visible;
  }

  // ── Widget Registration ──────────────────────────────────

  window.designerPlugins.registerWidget('phone-inbox', {
    label: 'Phone Inbox',
    icon: '\u{1F4F1}',
    category: 'game',
    defaultRect: { x: 68, y: 2, w: 30, h: 96 },
    defaultStyle: {
      backgroundColor: 'rgba(10, 10, 30, 0.95)',
      border: '1px solid rgba(74, 144, 217, 0.3)',
      borderRadius: 8,
      padding: 0
    },
    defaultProps: {
      title: 'Messages',
      tabs: ['all', 'text', 'email', 'dm']
    },

    render: function (el, widget, content, story) {
      // Widget render delegates to shared function
      renderInbox(el, story, widget.props);
    },

    editorPanel: function (container, widget, knotName, onChange) {
      var props = widget.props || {};
      container.innerHTML += '<div class="ds-prop-row"><label class="ds-style-label">Title</label>' +
        '<input class="ds-prop-input" value="' + (props.title || 'Messages') + '" data-path="props.title"></div>' +
        '<div class="ds-prop-row" style="font-size:11px;color:var(--text-dim)">Reads knots tagged # TYPE: message. Add message knots to your story to populate the inbox.</div>';

      container.querySelector('.ds-prop-input').addEventListener('change', function () {
        onChange(widget.id, 'props.title', this.value);
      });
    }
  });

  // ── Shared render function for both widget and HUD ────────

  var _lastStory = null;

  function renderInbox(el, story, props) {
    if (!_collected) { collectMessages(); _collected = true; }
    _lastStory = story;
    props = props || { title: 'Messages', tabs: ['all', 'text', 'email', 'dm'] };
    var visible = getVisibleMessages(story);
    var unread = visible.filter(function (m) { return !_readMessages[m.id]; }).length;

    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.overflow = 'hidden';

    var html = '';

    // Header
    html += '<div style="padding:8px 12px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;justify-content:space-between;align-items:center">';
    html += '<span style="font-weight:700;font-size:13px;color:#e0e0e0">' + escHtml(props.title || 'Messages') + '</span>';
    if (unread > 0) {
      html += '<span style="background:#E74C3C;color:white;font-size:10px;font-weight:700;padding:2px 6px;border-radius:10px">' + unread + '</span>';
    }
    html += '</div>';

    // Tabs
    var tabs = props.tabs || ['all', 'text', 'email', 'dm'];
    html += '<div style="display:flex;border-bottom:1px solid rgba(255,255,255,0.1)">';
    for (var t = 0; t < tabs.length; t++) {
      var active = tabs[t] === _currentTab;
      html += '<button class="ds-inbox-tab" data-tab="' + tabs[t] + '" style="flex:1;padding:6px;border:none;background:' + (active ? 'rgba(74,144,217,0.2)' : 'transparent') + ';color:' + (active ? '#4A90D9' : '#8892a8') + ';font-size:11px;font-weight:600;text-transform:uppercase;cursor:pointer;border-bottom:2px solid ' + (active ? '#4A90D9' : 'transparent') + '">' + tabs[t] + '</button>';
    }
    html += '</div>';

    // Messages
    html += '<div style="flex:1;overflow-y:auto;padding:4px">';
    if (visible.length === 0) {
      html += '<div style="padding:20px;text-align:center;color:#5a6278;font-size:12px">No messages</div>';
    }
    for (var i = 0; i < visible.length; i++) {
      var msg = visible[i];
      var read = _readMessages[msg.id];
      var charColor = '#4A90D9';
      html += '<div class="ds-inbox-msg" data-msg-id="' + msg.id + '" style="padding:8px 10px;margin:2px 0;border-radius:4px;cursor:pointer;background:' + (read ? 'transparent' : 'rgba(74,144,217,0.08)') + ';border-left:3px solid ' + (read ? 'transparent' : charColor) + '">';
      html += '<div style="display:flex;justify-content:space-between;align-items:center">';
      html += '<span style="font-size:12px;font-weight:' + (read ? '400' : '700') + ';color:#e0e0e0">' + escHtml(msg.sender || 'Unknown') + '</span>';
      html += '<span style="font-size:9px;color:#5a6278;text-transform:uppercase">' + escHtml(msg.messageType) + '</span>';
      html += '</div>';
      html += '<div style="font-size:11px;color:#8892a8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml((msg.body.split('\n')[0] || '').substring(0, 60)) + '</div>';
      html += '</div>';
    }
    html += '</div>';

    el.innerHTML = html;
    bindInboxEvents(el, story, props);
  }

  function bindInboxEvents(el, story, props) {
    // Tab clicks
    var tabBtns = el.querySelectorAll('.ds-inbox-tab');
    for (var tb = 0; tb < tabBtns.length; tb++) {
      tabBtns[tb].addEventListener('click', function () {
        _currentTab = this.dataset.tab;
        renderInbox(el, story, props);
      });
    }

    // Message clicks
    var msgEls = el.querySelectorAll('.ds-inbox-msg');
    for (var mi = 0; mi < msgEls.length; mi++) {
      msgEls[mi].addEventListener('click', function () {
        var msgId = this.dataset.msgId;
        _readMessages[msgId] = true;
        var msg = _messages.filter(function (m) { return m.id === msgId; })[0];
        if (msg && msg.intel && /^[a-zA-Z_]\w*$/.test(msg.intel) && story && story.variablesState) {
          try { story.variablesState[msg.intel] = true; } catch (e) { /* variable may not exist */ }
        }
        renderInbox(el, story, props);
      });
    }
  }

  // ── Playback hooks: track visited knots + persistent HUD ──

  window.designerPlugins.registerPlaybackHook('phone-inbox-hooks', {
    onStoryStart: function () {
      _messages = [];
      _readMessages = {};
      _visitedKnots = {};
      _currentPlaybackKnot = null;
      _currentTab = 'all';
      _collected = false;
      _lastStory = null;
    },
    onSceneEnter: function (knotName) {
      if (knotName) {
        _visitedKnots[knotName] = true;
        _currentPlaybackKnot = knotName;
      }
    },
    renderHUD: function (container, story) {
      // Persistent phone inbox that survives scene transitions
      container.style.position = 'absolute';
      container.style.top = '2%';
      container.style.right = '2%';
      container.style.width = '28%';
      container.style.height = '96%';
      container.style.zIndex = '950';
      container.style.backgroundColor = 'rgba(10, 10, 30, 0.95)';
      container.style.border = '1px solid rgba(74, 144, 217, 0.3)';
      container.style.borderRadius = '8px';
      container.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      renderInbox(container, story, { title: 'Messages', tabs: ['all', 'text', 'email', 'dm'] });
    }
  });

  console.log('[TellStory] Plugin loaded: Phone Inbox');
})();
