/* ============================================================
   TellStory AI — Writer Desk Pipeline
   Compact staged progress indicator for long-running AI work.
   ============================================================ */
(function () {
  'use strict';

  var PIPELINES = {
    action: {
      steps: ['context', 'plan', 'draft', 'check', 'result'],
      labels: {
        context: 'Gather Context',
        plan: 'Sketch Plan',
        draft: 'Draft Text',
        check: 'Check Result',
        result: 'Prepare Result'
      },
      title: 'Preparing AI draft',
      doneTitle: 'Draft ready',
      failTitle: 'Draft needs attention'
    },
    ink: {
      steps: ['context', 'plan', 'draft', 'check', 'result'],
      labels: {
        context: 'Gather Context',
        plan: 'Sketch Plan',
        draft: 'Draft Ink',
        check: 'Check Ink',
        result: 'Prepare Result'
      },
      title: 'Writing with AI',
      doneTitle: 'Ink ready',
      failTitle: 'Ink needs attention'
    },
    outline: {
      steps: ['context', 'plan', 'outline', 'result'],
      labels: {
        context: 'Gather Brief',
        plan: 'Sketch Shape',
        outline: 'Draft Outline',
        result: 'Ready to Review'
      },
      title: 'Sketching story outline',
      doneTitle: 'Outline ready',
      failTitle: 'Outline needs attention'
    },
    story: {
      steps: ['context', 'plan', 'draft', 'check', 'load'],
      labels: {
        context: 'Gather Brief',
        plan: 'Read Outline',
        draft: 'Draft Story',
        check: 'Check Ink',
        load: 'Load Story'
      },
      title: 'Drafting full story',
      doneTitle: 'Story ready',
      failTitle: 'Story needs attention'
    },
    production: {
      steps: ['context', 'structure', 'scenes', 'assets', 'review'],
      labels: {
        context: 'Gather Project',
        structure: 'Scan Structure',
        scenes: 'Inspect Scenes',
        assets: 'Check Assets',
        review: 'Prepare Review'
      },
      title: 'Reviewing story production',
      doneTitle: 'Production review ready',
      failTitle: 'Review needs attention'
    },
    character: {
      steps: ['context', 'draft', 'repair', 'merge', 'result'],
      labels: {
        context: 'Gather Evidence',
        draft: 'Draft Worksheet',
        repair: 'Repair JSON',
        merge: 'Apply Suggestions',
        result: 'Refresh Studio'
      },
      title: 'Enriching character worksheet',
      doneTitle: 'Worksheet enriched',
      failTitle: 'Worksheet needs review'
    }
  };

  function esc(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function create(hostId, options) {
    var host = typeof hostId === 'string' ? document.getElementById(hostId) : hostId;
    var opts = options || {};
    var placement = opts.placement === 'overlay' ? 'overlay' : 'inline';
    var autoDismissMs = typeof opts.autoDismissMs === 'number' ? opts.autoDismissMs : 0;
    var timer = null;
    var dismissTimer = null;
    var hasPresented = false;
    var state = {
      active: false,
      kind: 'action',
      title: '',
      detail: '',
      current: '',
      statuses: {},
      summary: null,
      startedAt: 0,
      finishedAt: 0,
      failed: false,
      done: false
    };

    if (host) {
      host.classList.toggle('ai-pipeline-host-overlay', placement === 'overlay');
      host.classList.toggle('ai-pipeline-host-inline', placement !== 'overlay');
      host.addEventListener('click', function (event) {
        var close = event.target && event.target.closest ? event.target.closest('[data-ai-pipeline-dismiss]') : null;
        if (close) reset();
      });
    }

    function getPipeline() {
      return PIPELINES[state.kind] || PIPELINES.action;
    }

    function durationText() {
      if (!state.startedAt) return '';
      var end = state.finishedAt || Date.now();
      var sec = Math.max(0, Math.floor((end - state.startedAt) / 1000));
      var label = state.failed ? 'Failed after ' : state.done ? 'Completed in ' : 'Elapsed ';
      return label + Math.floor(sec / 60) + ':' + String(sec % 60).replace(/^(\d)$/, '0$1');
    }

    function renderSummary() {
      if (!state.summary) return '';
      var keys = Object.keys(state.summary);
      var html = '';
      for (var i = 0; i < keys.length; i++) {
        var value = state.summary[keys[i]];
        if (value == null || value === '') continue;
        html += '<div class="ai-pipeline-summary-card"><strong>' + esc(value) + '</strong><span>' + esc(keys[i]) + '</span></div>';
      }
      return html ? '<div class="ai-pipeline-summary">' + html + '</div>' : '';
    }

    function hasWarning() {
      var keys = Object.keys(state.statuses || {});
      for (var i = 0; i < keys.length; i++) {
        if (state.statuses[keys[i]] === 'warn') return true;
      }
      return false;
    }

    function clearDismissTimer() {
      if (dismissTimer) {
        clearTimeout(dismissTimer);
        dismissTimer = null;
      }
    }

    function scheduleAutoDismiss() {
      clearDismissTimer();
      if (placement !== 'overlay' || !autoDismissMs || state.failed || hasWarning()) return;
      dismissTimer = setTimeout(function () {
        reset();
      }, autoDismissMs);
    }

    function render() {
      if (!host) return;
      var pipeline = getPipeline();
      var steps = pipeline.steps || [];
      if (!state.active) {
        host.hidden = true;
        host.innerHTML = '';
        return;
      }

      var title = state.failed ? pipeline.failTitle : state.done ? pipeline.doneTitle : (state.title || pipeline.title);
      var warned = hasWarning();
      var entering = !hasPresented;
      var dismiss = placement === 'overlay'
        ? '<button type="button" class="ai-pipeline-dismiss" data-ai-pipeline-dismiss aria-label="Dismiss pipeline">&times;</button>'
        : '';
      var nodes = '';
      for (var i = 0; i < steps.length; i++) {
        var step = steps[i];
        var status = state.statuses[step] || 'pending';
        var dot = status === 'complete' ? 'OK' : status === 'fail' ? 'ERR' : status === 'warn' ? '!' : status === 'running' ? '...' : String(i + 1);
        nodes += '<div class="ai-pipeline-node ' + esc(status) + '">' +
          '<div class="ai-pipeline-dot">' + esc(dot) + '</div>' +
          '<div class="ai-pipeline-label">' + esc(pipeline.labels[step] || step) + '</div>' +
          '</div>';
      }

      host.hidden = false;
      host.innerHTML =
        '<section class="ai-pipeline ai-pipeline-' + esc(placement) + ' ' + (entering ? 'entering ' : '') + (state.done ? 'done ' : '') + (state.failed ? 'failed ' : '') + (warned ? 'warned ' : '') + '">' +
          '<div class="ai-pipeline-head">' +
            '<div><div class="ai-pipeline-kicker">Writer Desk</div><h5>' + esc(title) + '</h5></div>' +
            '<div class="ai-pipeline-meta"><div class="ai-pipeline-time">' + esc(durationText()) + '</div>' + dismiss + '</div>' +
          '</div>' +
          '<div class="ai-pipeline-track">' + nodes + '</div>' +
          '<div class="ai-pipeline-detail">' + esc(state.detail || 'Preparing the next writing step.') + '</div>' +
          renderSummary() +
        '</section>';
      hasPresented = true;
    }

    function startTimer() {
      clearDismissTimer();
      if (timer) clearInterval(timer);
      timer = setInterval(render, 1000);
    }

    function stopTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function setStep(step, status, detail, summary) {
      var pipeline = getPipeline();
      if (pipeline.steps.indexOf(step) === -1) return;
      var stepIndex = pipeline.steps.indexOf(step);
      for (var i = 0; i < stepIndex; i++) {
        var prev = pipeline.steps[i];
        if (state.statuses[prev] !== 'warn' && state.statuses[prev] !== 'fail') state.statuses[prev] = 'complete';
      }
      state.statuses[step] = status || 'running';
      state.current = step;
      if (detail) state.detail = detail;
      if (summary) state.summary = summary;
      render();
    }

    function begin(kind, opts) {
      clearDismissTimer();
      hasPresented = false;
      var pipeline = PIPELINES[kind] || PIPELINES.action;
      var statuses = {};
      for (var i = 0; i < pipeline.steps.length; i++) statuses[pipeline.steps[i]] = 'pending';
      state = {
        active: true,
        kind: PIPELINES[kind] ? kind : 'action',
        title: opts && opts.title || pipeline.title,
        detail: opts && opts.detail || '',
        current: pipeline.steps[0],
        statuses: statuses,
        summary: null,
        startedAt: Date.now(),
        finishedAt: 0,
        failed: false,
        done: false
      };
      setStep(pipeline.steps[0], 'running', state.detail || 'Gathering the story context.');
      startTimer();
    }

    function complete(detail, summary) {
      var pipeline = getPipeline();
      for (var i = 0; i < pipeline.steps.length; i++) state.statuses[pipeline.steps[i]] = 'complete';
      state.current = pipeline.steps[pipeline.steps.length - 1];
      state.done = true;
      state.failed = false;
      state.finishedAt = Date.now();
      if (detail) state.detail = detail;
      if (summary) state.summary = summary;
      stopTimer();
      render();
      scheduleAutoDismiss();
    }

    function fail(detail, summary) {
      clearDismissTimer();
      if (state.current) state.statuses[state.current] = 'fail';
      state.failed = true;
      state.done = false;
      state.finishedAt = Date.now();
      if (detail) state.detail = detail;
      if (summary) state.summary = summary;
      stopTimer();
      render();
    }

    function reset() {
      clearDismissTimer();
      stopTimer();
      state.active = false;
      hasPresented = false;
      render();
    }

    return {
      begin: begin,
      setStep: setStep,
      complete: complete,
      fail: fail,
      reset: reset,
      render: render
    };
  }

  window.aiPipeline = {
    create: create,
    PIPELINES: PIPELINES
  };

  console.log('[TellStory] ai-pipeline.js loaded');
})();
