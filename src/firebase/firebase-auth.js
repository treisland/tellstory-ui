/* ============================================================
   Firebase Authentication
   Google + GitHub OAuth via popup. Emits auth:changed on TSCore.
   Must load AFTER firebase-config.js.
   Exposes: window.firebaseAuth
   ============================================================ */
(function () {
  'use strict';

  var AUTH_CACHE_KEY = 'tellstory_auth_user';
  var currentUser = null;
  var ready = false;

  // ── Cached user for instant UI on reload ────────────────
  function getCachedUser() {
    try {
      var data = localStorage.getItem(AUTH_CACHE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) { return null; }
  }

  function setCachedUser(user) {
    try {
      if (user) {
        localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({
          uid: user.uid,
          displayName: user.displayName || '',
          email: user.email || '',
          photoURL: user.photoURL || ''
        }));
      } else {
        localStorage.removeItem(AUTH_CACHE_KEY);
      }
    } catch (e) { /* ignore */ }
  }

  // ── Auth state listener ─────────────────────────────────
  function initAuthListener() {
    if (!window.firebase || !firebase.auth) return;

    firebase.auth().onAuthStateChanged(function (user) {
      currentUser = user;
      ready = true;
      setCachedUser(user);
      TSCore.emit('auth:changed', { user: user });
      if (user) {
        console.log('[TellStory] Signed in as', user.displayName || user.email);
      } else {
        console.log('[TellStory] Signed out');
      }
    });
  }

  // ── Sign-in methods ─────────────────────────────────────
  function signInWithGoogle() {
    if (!window.firebase || !firebase.auth) {
      console.warn('[TellStory] Firebase Auth not available');
      return Promise.reject(new Error('Firebase Auth not loaded'));
    }
    var provider = new firebase.auth.GoogleAuthProvider();
    return firebase.auth().signInWithPopup(provider).catch(function (err) {
      if (err.code === 'auth/popup-blocked') {
        // Fallback to redirect
        return firebase.auth().signInWithRedirect(provider);
      }
      if (err.code === 'auth/popup-closed-by-user') return null;
      console.error('[TellStory] Google sign-in error:', err);
      throw err;
    });
  }

  function signInWithGithub() {
    if (!window.firebase || !firebase.auth) {
      console.warn('[TellStory] Firebase Auth not available');
      return Promise.reject(new Error('Firebase Auth not loaded'));
    }
    var provider = new firebase.auth.GithubAuthProvider();
    return firebase.auth().signInWithPopup(provider).catch(function (err) {
      if (err.code === 'auth/popup-blocked') {
        return firebase.auth().signInWithRedirect(provider);
      }
      if (err.code === 'auth/popup-closed-by-user') return null;
      console.error('[TellStory] GitHub sign-in error:', err);
      throw err;
    });
  }

  function signOut() {
    if (!window.firebase || !firebase.auth) return Promise.resolve();
    return firebase.auth().signOut();
  }

  // ── Public API ──────────────────────────────────────────
  window.firebaseAuth = {
    signInWithGoogle: signInWithGoogle,
    signInWithGithub: signInWithGithub,
    signOut: signOut,
    getUser: function () { return currentUser; },
    getCachedUser: getCachedUser,
    isReady: function () { return ready; },
    isAuthenticated: function () { return !!currentUser; }
  };

  // Initialize listener
  initAuthListener();

  console.log('[TellStory] firebase-auth.js loaded');
})();
