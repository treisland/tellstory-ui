/* ============================================================
   TellStory Plugin — Social Feed (Screecher)
   Scrollable social media feed widget.
   Reads # TYPE: social knots from the story.
   ============================================================ */
(function () {
  'use strict';

  if (!window.designerPlugins) {
    console.warn('[Screecher Feed] Plugin system not loaded');
    return;
  }

  var _posts = [];
  var _interacted = {};  // postId -> 'liked' | 'replied' | 'flagged'
  var _collected = false;

  // ── Collect social posts from parsedData ──────────────────

  function collectPosts() {
    _posts = [];
    var pd = window.TSCore && window.TSCore.state && window.TSCore.state.parsedData;
    if (!pd || !pd.knots) return;

    var knotNames = Object.keys(pd.knots);
    for (var i = 0; i < knotNames.length; i++) {
      var knot = pd.knots[knotNames[i]];
      var tags = knot.tags || [];
      var type = null;
      var post = {
        id: knotNames[i], handle: '', verified: false, body: '',
        postType: 'normal', day: null, intel: null,
        replyOptions: [], isBot: false
      };

      for (var t = 0; t < tags.length; t++) {
        var tag = tags[t];
        if (/^TYPE:\s*social$/i.test(tag)) type = 'social';
        var m;
        if ((m = tag.match(/^HANDLE:\s*(.+)$/i))) post.handle = m[1].trim();
        if ((m = tag.match(/^VERIFIED:\s*true$/i))) post.verified = true;
        if ((m = tag.match(/^POST_TYPE:\s*(.+)$/i))) post.postType = m[1].trim().toLowerCase();
        if ((m = tag.match(/^DAY:\s*(.+)$/i))) post.day = m[1].trim();
        if ((m = tag.match(/^INTEL:\s*(.+)$/i))) post.intel = m[1].trim();
      }

      if (type === 'social') {
        // Body from content, choices become reply options
        var content = knot.content;
        if (Array.isArray(content)) {
          var bodyLines = [];
          for (var cl = 0; cl < content.length; cl++) {
            var line = content[cl].trim();
            if (/^\*\s*\[/.test(line)) {
              // Choice = reply option
              var choiceMatch = line.match(/^\*\s*\[([^\]]*)\]/);
              if (choiceMatch) {
                post.replyOptions.push({ text: choiceMatch[1] });
              }
            } else if (line && !/^[#~]/.test(line)) {
              bodyLines.push(line);
            }
          }
          post.body = bodyLines.join('\n');
        } else if (typeof content === 'string') {
          post.body = content;
        }

        if (post.postType === 'bot') post.isBot = true;
        _posts.push(post);
      }
    }
  }

  // ── Widget Registration ──────────────────────────────────

  window.designerPlugins.registerWidget('screecher-feed', {
    label: 'Social Feed',
    icon: '\u{1F426}',
    category: 'game',
    defaultRect: { x: 2, y: 2, w: 35, h: 96 },
    defaultStyle: {
      backgroundColor: 'rgba(10, 10, 30, 0.95)',
      border: '1px solid rgba(29, 161, 242, 0.3)',
      borderRadius: 8,
      padding: 0
    },
    defaultProps: {
      title: 'Screecher',
      accent: '#1DA1F2'
    },

    render: function (el, widget, content, story) {
      if (!_collected) { collectPosts(); _collected = true; }
      var props = widget.props || {};
      var accent = props.accent || '#1DA1F2';

      el.style.display = 'flex';
      el.style.flexDirection = 'column';
      el.style.overflow = 'hidden';

      var html = '';

      // Header
      html += '<div style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.1);font-weight:700;font-size:14px;color:' + accent + '">' + (props.title || 'Screecher') + '</div>';

      // Feed
      html += '<div class="ds-screecher-scroll" style="flex:1;overflow-y:auto;padding:4px 0">';

      if (_posts.length === 0) {
        html += '<div style="padding:30px;text-align:center;color:#5a6278;font-size:12px">No posts. Add knots with # TYPE: social to populate the feed.</div>';
      }

      for (var i = 0; i < _posts.length; i++) {
        var post = _posts[i];
        var interaction = _interacted[post.id];

        html += '<div class="ds-screecher-post" data-post-id="' + post.id + '" style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.06)">';

        // Handle + verification
        html += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">';
        html += '<span style="font-weight:700;font-size:12px;color:#e0e0e0">@' + (post.handle || 'anonymous') + '</span>';
        if (post.verified) {
          html += '<span style="color:' + accent + ';font-size:11px" title="Verified">&#10003;</span>';
        }
        if (post.isBot && interaction === 'flagged') {
          html += '<span style="background:#E74C3C;color:white;font-size:9px;padding:1px 4px;border-radius:3px;font-weight:700">BOT</span>';
        }
        html += '</div>';

        // Body
        html += '<div style="font-size:13px;color:#d0d0d0;line-height:1.5;margin-bottom:6px">' + escapeHtml(post.body) + '</div>';

        // Lead indicator
        if (post.postType === 'lead' && post.intel) {
          html += '<div style="font-size:10px;color:' + accent + ';cursor:pointer" class="ds-screecher-lead" data-post-id="' + post.id + '">&#128270; Investigate lead</div>';
        }

        // Actions
        html += '<div style="display:flex;gap:12px;margin-top:4px">';

        // Reply options
        if (post.replyOptions.length > 0 && !interaction) {
          for (var r = 0; r < post.replyOptions.length; r++) {
            html += '<button class="ds-screecher-reply" data-post-id="' + post.id + '" data-reply-idx="' + r + '" style="background:none;border:1px solid rgba(255,255,255,0.15);color:#8892a8;padding:3px 8px;border-radius:12px;font-size:10px;cursor:pointer">' + escapeHtml(post.replyOptions[r].text) + '</button>';
          }
        }

        // Bot detection
        if (post.isBot && !interaction) {
          html += '<button class="ds-screecher-flag" data-post-id="' + post.id + '" style="background:none;border:1px solid rgba(231,76,60,0.3);color:#E74C3C;padding:3px 8px;border-radius:12px;font-size:10px;cursor:pointer">&#9873; Flag as Bot</button>';
        }

        if (interaction) {
          html += '<span style="font-size:10px;color:#5a6278;font-style:italic">' + interaction + '</span>';
        }

        html += '</div></div>';
      }

      html += '</div>';
      el.innerHTML = html;

      // Bind interactions
      bindFeedEvents(el, widget, content, story);
    },

    editorPanel: function (container, widget, knotName, onChange) {
      var props = widget.props || {};
      container.innerHTML += '<div class="ds-prop-row"><label class="ds-style-label">Feed Title</label>' +
        '<input class="ds-prop-input" value="' + (props.title || 'Screecher') + '" data-path="props.title"></div>' +
        '<div class="ds-prop-row"><label class="ds-style-label">Accent Color</label>' +
        '<input type="color" value="' + (props.accent || '#1DA1F2') + '" data-path="props.accent" style="width:32px;height:24px"></div>' +
        '<div class="ds-prop-row" style="font-size:11px;color:var(--text-dim)">Reads knots tagged # TYPE: social. Choices in those knots become reply options.</div>';

      var inputs = container.querySelectorAll('.ds-prop-input, input[type="color"]');
      for (var i = 0; i < inputs.length; i++) {
        inputs[i].addEventListener('change', function () {
          onChange(widget.id, this.dataset.path, this.value);
        });
      }
    }
  });

  function bindFeedEvents(el, widget, content, story) {
    // Reply buttons
    var replyBtns = el.querySelectorAll('.ds-screecher-reply');
    for (var r = 0; r < replyBtns.length; r++) {
      replyBtns[r].addEventListener('click', function () {
        var postId = this.dataset.postId;
        _interacted[postId] = 'replied';
        rerenderFeed(el, widget, content, story);
      });
    }

    // Flag buttons
    var flagBtns = el.querySelectorAll('.ds-screecher-flag');
    for (var f = 0; f < flagBtns.length; f++) {
      flagBtns[f].addEventListener('click', function () {
        var postId = this.dataset.postId;
        _interacted[postId] = 'flagged';
        // Grant credibility for correct bot detection
        if (story && story.variablesState) {
          try {
            var cred = story.variablesState['credibility'] || 0;
            story.variablesState['credibility'] = cred + 5;
          } catch (e) { /* noop */ }
        }
        rerenderFeed(el, widget, content, story);
      });
    }

    // Lead investigation
    var leadBtns = el.querySelectorAll('.ds-screecher-lead');
    for (var l = 0; l < leadBtns.length; l++) {
      leadBtns[l].addEventListener('click', function () {
        var postId = this.dataset.postId;
        var post = _posts.filter(function (p) { return p.id === postId; })[0];
        if (post && post.intel && /^[a-zA-Z_]\w*$/.test(post.intel) && story && story.variablesState) {
          try { story.variablesState[post.intel] = true; } catch (e) { /* variable may not exist */ }
        }
        _interacted[postId] = 'investigated';
        rerenderFeed(el, widget, content, story);
      });
    }
  }

  function rerenderFeed(el, widget, content, story) {
    el.innerHTML = '';
    var plugin = window.designerPlugins.getWidgetPlugin('screecher-feed');
    if (plugin) plugin.render(el, widget, content, story);
  }

  function escapeHtml(str) {
    if (!str) return '';
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // ── Reset on story start ──────────────────────────────────

  window.designerPlugins.registerPlaybackHook('screecher-feed-reset', {
    onStoryStart: function () {
      _posts = [];
      _interacted = {};
      _collected = false;
    }
  });

  console.log('[TellStory] Plugin loaded: Screecher Feed');
})();
