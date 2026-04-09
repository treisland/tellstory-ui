/* ============================================================
   TellStory Plugin — Stats HUD
   Displays Ink variable values as labeled progress bars.
   Designed for games like Deadline Democracy that track
   credibility, clicks, money, relationships, etc.
   ============================================================ */
(function () {
  'use strict';

  if (!window.designerPlugins) {
    console.warn('[Stats HUD] Plugin system not loaded');
    return;
  }

  // ── Default stat definitions ──────────────────────────────

  var DEFAULT_STATS = [
    { variable: 'credibility', label: 'CRED',   color: '#4A90D9', max: 100 },
    { variable: 'clicks',      label: 'CLICKS', color: '#50C878', max: 300 },
    { variable: 'money',       label: 'MONEY',  color: '#FFD700', max: 200 }
  ];

  // ── Widget Registration ──────────────────────────────────

  window.designerPlugins.registerWidget('stats-hud', {
    label: 'Stats HUD',
    icon: '\u{1F4CA}',
    category: 'game',
    defaultRect: { x: 0, y: 0, w: 100, h: 6 },
    defaultStyle: {
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      padding: 4,
      borderRadius: 0
    },
    defaultProps: {
      stats: DEFAULT_STATS,
      showLabels: true,
      showValues: true,
      barHeight: 6,
      compact: false
    },

    render: function (el, widget, content, story) {
      var props = widget.props || {};
      var stats = props.stats || DEFAULT_STATS;

      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.gap = '12px';
      el.style.padding = '4px 12px';

      for (var i = 0; i < stats.length; i++) {
        var stat = stats[i];
        var value = 0;
        if (story && story.variablesState) {
          try { value = story.variablesState[stat.variable] || 0; } catch (e) { /* noop */ }
        }
        var pct = Math.min(100, Math.max(0, (value / (stat.max || 100)) * 100));

        var statEl = document.createElement('div');
        statEl.className = 'ds-plugin-stat';
        statEl.style.flex = '1';

        var html = '';
        if (props.showLabels !== false) {
          html += '<span class="ds-plugin-stat-label" style="color:' + stat.color + '">' + stat.label + '</span>';
        }
        html += '<div class="ds-plugin-stat-bar"><div class="ds-plugin-stat-fill" style="width:' + pct + '%;background:' + stat.color + '"></div></div>';
        if (props.showValues !== false) {
          html += '<span style="font-size:11px;color:' + stat.color + ';min-width:28px;text-align:right">' + value + '</span>';
        }
        statEl.innerHTML = html;
        el.appendChild(statEl);
      }
    },

    editorPanel: function (container, widget, knotName, onChange) {
      var props = widget.props || {};
      var stats = props.stats || DEFAULT_STATS;

      var html = '<div class="ds-prop-row"><label class="ds-style-label">Stats Configuration</label></div>';

      for (var i = 0; i < stats.length; i++) {
        html += '<div class="ds-prop-row" style="gap:4px">' +
          '<input class="ds-prop-input ds-stat-var" data-idx="' + i + '" value="' + (stats[i].variable || '') + '" placeholder="Variable" style="width:80px" title="Ink variable name">' +
          '<input class="ds-prop-input ds-stat-label" data-idx="' + i + '" value="' + (stats[i].label || '') + '" placeholder="Label" style="width:50px">' +
          '<input type="color" class="ds-stat-color" data-idx="' + i + '" value="' + (stats[i].color || '#4A90D9') + '" style="width:24px;height:24px;padding:0;border:none">' +
          '<input type="number" class="ds-prop-input ds-stat-max" data-idx="' + i + '" value="' + (stats[i].max || 100) + '" placeholder="Max" style="width:45px" title="Maximum value">' +
          '</div>';
      }

      html += '<div class="ds-prop-row">' +
        '<button class="ds-prop-btn ds-stat-add" style="font-size:11px">+ Add Stat</button>' +
        '</div>';

      html += '<div class="ds-prop-row">' +
        '<label><input type="checkbox" class="ds-stat-labels"' + (props.showLabels !== false ? ' checked' : '') + '> Labels</label>' +
        '&nbsp;<label><input type="checkbox" class="ds-stat-values"' + (props.showValues !== false ? ' checked' : '') + '> Values</label>' +
        '</div>';

      container.innerHTML += html;

      // Bind events
      container.addEventListener('input', function (e) {
        var el = e.target;
        var idx = parseInt(el.dataset.idx, 10);
        if (isNaN(idx)) return;
        var currentStats = JSON.parse(JSON.stringify(widget.props.stats || DEFAULT_STATS));
        if (el.classList.contains('ds-stat-var')) currentStats[idx].variable = el.value;
        if (el.classList.contains('ds-stat-label')) currentStats[idx].label = el.value;
        if (el.classList.contains('ds-stat-color')) currentStats[idx].color = el.value;
        if (el.classList.contains('ds-stat-max')) currentStats[idx].max = parseInt(el.value, 10) || 100;
        onChange(widget.id, 'props.stats', currentStats);
      });

      container.addEventListener('change', function (e) {
        if (e.target.classList.contains('ds-stat-labels')) {
          onChange(widget.id, 'props.showLabels', e.target.checked);
        }
        if (e.target.classList.contains('ds-stat-values')) {
          onChange(widget.id, 'props.showValues', e.target.checked);
        }
      });

      var addBtn = container.querySelector('.ds-stat-add');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          var currentStats = JSON.parse(JSON.stringify(widget.props.stats || DEFAULT_STATS));
          currentStats.push({ variable: '', label: 'NEW', color: '#ffffff', max: 100 });
          onChange(widget.id, 'props.stats', currentStats);
        });
      }
    },

    exportRender: function () {
      return 'function renderStatsHud(el, widget, content, story) {\n' +
        '  var props = widget.props || {};\n' +
        '  var stats = props.stats || [];\n' +
        '  el.style.display = "flex"; el.style.alignItems = "center"; el.style.gap = "12px"; el.style.padding = "4px 12px";\n' +
        '  for (var i = 0; i < stats.length; i++) {\n' +
        '    var stat = stats[i]; var value = 0;\n' +
        '    if (story && story.variablesState) try { value = story.variablesState[stat.variable] || 0; } catch(e) {}\n' +
        '    var pct = Math.min(100, Math.max(0, (value / (stat.max || 100)) * 100));\n' +
        '    var se = document.createElement("div"); se.className = "ds-plugin-stat"; se.style.flex = "1";\n' +
        '    var h = "";\n' +
        '    if (props.showLabels !== false) h += \'<span style="font-size:10px;text-transform:uppercase;letter-spacing:0.5px;opacity:0.7;color:\' + stat.color + \'">\' + stat.label + "</span>";\n' +
        '    h += \'<div style="width:60px;height:6px;background:rgba(255,255,255,0.15);border-radius:3px;overflow:hidden"><div style="height:100%;border-radius:3px;width:\' + pct + \'%;background:\' + stat.color + \'"></div></div>\';\n' +
        '    if (props.showValues !== false) h += \'<span style="font-size:11px;color:\' + stat.color + \';min-width:28px;text-align:right">\' + value + "</span>";\n' +
        '    se.innerHTML = h; el.appendChild(se);\n' +
        '  }\n' +
        '}\n';
    }
  });

  // ── Playback Hook — update HUD on variable changes ──────

  window.designerPlugins.registerPlaybackHook('stats-hud-updater', {
    onStoryStart: function (story) {
      // Watch all stats variables from all stats-hud widgets
      var scenes = window.designerData ? window.designerData.getSceneFile().scenes : {};
      var knotNames = Object.keys(scenes);
      var tracked = {};
      for (var k = 0; k < knotNames.length; k++) {
        var scene = scenes[knotNames[k]];
        if (!scene || !scene.widgets) continue;
        for (var w = 0; w < scene.widgets.length; w++) {
          if (scene.widgets[w].type !== 'stats-hud') continue;
          var stats = (scene.widgets[w].props && scene.widgets[w].props.stats) || [];
          for (var s = 0; s < stats.length; s++) {
            if (stats[s].variable && !tracked[stats[s].variable]) {
              tracked[stats[s].variable] = true;
              window.designerPlugins.watchVariable(stats[s].variable, function () {
                // Trigger HUD refresh — the HUD is re-rendered on each scene anyway
              });
            }
          }
        }
      }
    }
  });

  console.log('[TellStory] Plugin loaded: Stats HUD');
})();
