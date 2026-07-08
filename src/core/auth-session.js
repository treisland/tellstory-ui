/* ============================================================
   TellStory Auth Session
   Displays the self-hosted Authentik/OIDC session exposed by the gateway.
   Exposes: window.tellstoryAuthSession
   ============================================================ */
(function () {
  'use strict';

  var state = {
    loaded: false,
    authenticated: false,
    user: null,
    provider: null
  };

  function escapeHtml(value) {
    if (window.TSCore && window.TSCore.escapeHtml) return window.TSCore.escapeHtml(value);
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function initials(name, email) {
    var source = (name || email || 'U').trim();
    if (!source) return 'U';
    var parts = source.split(/\s+/).filter(Boolean);
    if (parts.length > 1) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    return source.charAt(0).toUpperCase();
  }

  function authMode() {
    return window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.getAuthMode
      ? window.tellstoryRuntimeConfig.getAuthMode()
      : 'single';
  }

  function render(data) {
    var root = document.getElementById('auth-session');
    if (!root) return;
    data = data || state;
    if (!data.authenticated || !data.user) {
      root.hidden = true;
      root.innerHTML = '';
      return;
    }
    var name = data.user.name || data.user.email || 'Authenticated user';
    var email = data.user.email || '';
    var title = email ? name + ' <' + email + '>' : name;
    root.hidden = false;
    root.title = 'Signed in with Authentik';
    root.innerHTML =
      '<div class="auth-session-badge">' +
        '<span class="auth-session-avatar" aria-hidden="true">' + escapeHtml(initials(name, email)) + '</span>' +
        '<span class="auth-session-text">' +
          '<span class="auth-session-name">' + escapeHtml(name) + '</span>' +
          '<span class="auth-session-provider">Authentik</span>' +
        '</span>' +
        '<button class="btn btn-icon btn-small auth-session-logout" id="auth-session-logout" title="Log out" aria-label="Log out">' +
          '<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2.5A1.5 1.5 0 013.5 1h5A1.5 1.5 0 0110 2.5v1a.5.5 0 01-1 0v-1a.5.5 0 00-.5-.5h-5a.5.5 0 00-.5.5v11a.5.5 0 00.5.5h5a.5.5 0 00.5-.5v-1a.5.5 0 011 0v1A1.5 1.5 0 018.5 15h-5A1.5 1.5 0 012 13.5v-11zm10.146 3.146a.5.5 0 01.708 0l2 2a.5.5 0 010 .708l-2 2a.5.5 0 01-.708-.708L13.293 8.5H6.5a.5.5 0 010-1h6.793l-1.147-1.146a.5.5 0 010-.708z"/></svg>' +
        '</button>' +
      '</div>';
    var logout = document.getElementById('auth-session-logout');
    if (logout) {
      logout.addEventListener('click', function () {
        window.location.href = '/auth/logout';
      });
    }
    root.setAttribute('aria-label', title);
  }

  function load(callback) {
    callback = callback || function () {};
    if (!window.fetch || authMode() === 'single') {
      state.loaded = true;
      render(null);
      callback(null, state);
      return;
    }
    window.fetch('/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' }
    }).then(function (resp) {
      if (!resp.ok) throw new Error('not authenticated');
      var type = resp.headers && resp.headers.get ? (resp.headers.get('content-type') || '') : '';
      if (type && type.indexOf('application/json') === -1) throw new Error('auth endpoint unavailable');
      return resp.json();
    }).then(function (data) {
      state.loaded = true;
      state.authenticated = !!data.authenticated;
      state.user = data.user || null;
      state.provider = data.provider || null;
      render(state);
      callback(null, state);
    }).catch(function (err) {
      state.loaded = true;
      state.authenticated = false;
      state.user = null;
      state.provider = null;
      render(null);
      callback(err, state);
    });
  }

  function init() {
    var ready = window.tellstoryRuntimeConfig && window.tellstoryRuntimeConfig.ready;
    if (ready && ready.then) {
      ready.then(function () { load(); });
    } else {
      load();
    }
  }

  window.tellstoryAuthSession = {
    load: load,
    render: render,
    getState: function () {
      return JSON.parse(JSON.stringify(state));
    },
    _test: {
      initials: initials,
      escapeHtml: escapeHtml
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  console.log('[TellStory] auth-session.js loaded');
})();
