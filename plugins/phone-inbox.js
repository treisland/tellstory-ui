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
  var _expandedMsg = null; // messageId currently expanded to full view
  var _visitedKnots = {};  // knotName -> true (tracked via onSceneEnter hook)
  var _currentPlaybackKnot = null;
  var _currentTab = 'all';
  var _collected = false;  // prevent re-collecting on every render
  var _hudVisible = false; // HUD starts collapsed, toggle to show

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

    // If a message is expanded, show full message view
    if (_expandedMsg) {
      var msg = _messages.filter(function (m) { return m.id === _expandedMsg; })[0];
      if (msg) {
        html += '<div style="display:flex;flex-direction:column;height:100%">';
        // Back button + header
        html += '<div style="padding:8px 12px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;gap:8px">';
        html += '<button class="ds-inbox-back" style="background:none;border:none;color:#4A90D9;cursor:pointer;font-size:16px;padding:0">&larr;</button>';
        html += '<span style="font-weight:700;font-size:13px;color:#e0e0e0">' + escHtml(msg.sender || 'Unknown') + '</span>';
        html += '<span style="font-size:9px;color:#5a6278;text-transform:uppercase;margin-left:auto">' + escHtml(msg.messageType) + '</span>';
        html += '</div>';
        // Subject if present
        if (msg.subject) {
          html += '<div style="padding:8px 12px;font-size:12px;font-weight:600;color:#b0b0c0;border-bottom:1px solid rgba(255,255,255,0.05)">' + escHtml(msg.subject) + '</div>';
        }
        // Full body
        html += '<div style="flex:1;overflow-y:auto;padding:12px;font-size:13px;color:#d0d0d0;line-height:1.6;white-space:pre-wrap">' + escHtml(msg.body) + '</div>';
        html += '</div>';
        el.innerHTML = html;

        // Back button handler
        var backBtn = el.querySelector('.ds-inbox-back');
        if (backBtn) {
          backBtn.addEventListener('click', function () {
            _expandedMsg = null;
            renderInbox(el, story, props);
          });
        }
        return;
      }
      _expandedMsg = null; // message not found, fall through to list
    }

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

    // Message list
    html += '<div style="flex:1;overflow-y:auto;padding:4px">';
    if (visible.length === 0) {
      html += '<div style="padding:20px;text-align:center;color:#5a6278;font-size:12px">No messages</div>';
    }
    for (var i = 0; i < visible.length; i++) {
      var m = visible[i];
      var read = _readMessages[m.id];
      var charColor = '#4A90D9';
      // Preview: first line of body only, trimmed
      var preview = (m.body || '').split('\n')[0].trim();
      if (preview.length > 50) preview = preview.substring(0, 50) + '...';

      html += '<div class="ds-inbox-msg" data-msg-id="' + m.id + '" style="padding:8px 10px;margin:2px 0;border-radius:4px;cursor:pointer;background:' + (read ? 'transparent' : 'rgba(74,144,217,0.08)') + ';border-left:3px solid ' + (read ? 'transparent' : charColor) + ';transition:background 0.15s">';
      html += '<div style="display:flex;justify-content:space-between;align-items:center">';
      html += '<span style="font-size:12px;font-weight:' + (read ? '400' : '700') + ';color:#e0e0e0">' + escHtml(m.sender || 'Unknown') + '</span>';
      html += '<span style="font-size:9px;color:#5a6278;text-transform:uppercase">' + escHtml(m.messageType) + '</span>';
      html += '</div>';
      html += '<div style="font-size:11px;color:#8892a8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(preview) + '</div>';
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
        _expandedMsg = null;
        renderInbox(el, story, props);
      });
    }

    // Message clicks — expand to full view
    var msgEls = el.querySelectorAll('.ds-inbox-msg');
    for (var mi = 0; mi < msgEls.length; mi++) {
      msgEls[mi].addEventListener('click', function () {
        var msgId = this.dataset.msgId;
        _readMessages[msgId] = true;
        // Set intel variable
        var msg = _messages.filter(function (m) { return m.id === msgId; })[0];
        if (msg && msg.intel && /^[a-zA-Z_]\w*$/.test(msg.intel) && story && story.variablesState) {
          try { story.variablesState[msg.intel] = true; } catch (e) { /* variable may not exist */ }
        }
        _expandedMsg = msgId;
        renderInbox(el, story, props);
      });
    }
  }

  // ── Playback hooks: track visited knots + persistent HUD ──

  window.designerPlugins.registerPlaybackHook('phone-inbox-hooks', {
    onStoryStart: function () {
      _messages = [];
      _readMessages = {};
      _expandedMsg = null;
      _visitedKnots = {};
      _currentPlaybackKnot = null;
      _currentTab = 'all';
      _collected = false;
      _lastStory = null;
      _hudVisible = false;
    },
    onSceneEnter: function (knotName) {
      if (knotName) {
        _visitedKnots[knotName] = true;
        _currentPlaybackKnot = knotName;
      }
    },
    renderHUD: function (container, story) {
      container.style.position = 'absolute';
      container.style.top = '0';
      container.style.right = '0';
      container.style.width = '100%';
      container.style.height = '100%';
      container.style.zIndex = '950';
      container.style.pointerEvents = 'none';
      container.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      // Count unread for badge
      if (!_collected) { collectMessages(); _collected = true; }
      var visible = getVisibleMessages(story);
      var unread = visible.filter(function (m) { return !_readMessages[m.id]; }).length;

      // Toggle button (always visible, bottom-right)
      var toggleBtn = document.createElement('button');
      toggleBtn.style.cssText = 'position:absolute;bottom:12px;right:12px;width:44px;height:44px;border-radius:50%;border:2px solid rgba(74,144,217,0.6);background:rgba(10,10,30,0.9);color:#4A90D9;font-size:20px;cursor:pointer;pointer-events:auto;z-index:960;display:flex;align-items:center;justify-content:center;transition:background 0.2s,border-color 0.2s';
      toggleBtn.textContent = '\u{1F4F1}';
      toggleBtn.title = _hudVisible ? 'Hide Messages' : 'Show Messages';

      // Unread badge on toggle button
      if (unread > 0 && !_hudVisible) {
        var badge = document.createElement('span');
        badge.style.cssText = 'position:absolute;top:-4px;right:-4px;background:#E74C3C;color:white;font-size:10px;font-weight:700;padding:1px 5px;border-radius:10px;pointer-events:none';
        badge.textContent = unread;
        toggleBtn.style.position = 'relative';
        toggleBtn.appendChild(badge);
      }

      container.appendChild(toggleBtn);

      // Inbox panel (shown/hidden)
      var panel = document.createElement('div');
      panel.style.cssText = 'position:absolute;top:2%;right:2%;width:28%;height:92%;background:rgba(10,10,30,0.95);border:1px solid rgba(74,144,217,0.3);border-radius:8px;pointer-events:auto;display:' + (_hudVisible ? 'flex' : 'none') + ';flex-direction:column;overflow:hidden';
      container.appendChild(panel);

      if (_hudVisible) {
        renderInbox(panel, story, { title: 'Messages', tabs: ['all', 'text', 'email', 'dm'] });
      }

      toggleBtn.addEventListener('click', function () {
        _hudVisible = !_hudVisible;
        _expandedMsg = null;
        panel.style.display = _hudVisible ? 'flex' : 'none';
        toggleBtn.title = _hudVisible ? 'Hide Messages' : 'Show Messages';
        if (_hudVisible) {
          renderInbox(panel, story, { title: 'Messages', tabs: ['all', 'text', 'email', 'dm'] });
        }
      });
    }
  });

  console.log('[TellStory] Plugin loaded: Phone Inbox');
})();
