/* ============================================================
   Firebase Configuration
   Initializes Firebase app with compat SDK (ES5-safe).
   Must load AFTER firebase-app-compat.js CDN script.
   Exposes: window.firebaseConfig
   ============================================================ */
(function () {
  'use strict';

  // ── Firebase project configuration ──────────────────────
  // These are public client-side keys (not secrets).
  // Replace with your Firebase project values.
  var config = {
    apiKey: 'AIzaSyDNIo6Vb24sJqsrjH4UevgynSDtMfNyKOs',
    authDomain: 'tellstory-ui.firebaseapp.com',
    projectId: 'tellstory-ui',
    storageBucket: 'tellstory-ui.firebasestorage.app',
    messagingSenderId: '170348826888',
    appId: '1:170348826888:web:a4a883591915d9e6119cbd'
  };

  var app = null;

  if (window.firebase) {
    try {
      app = firebase.initializeApp(config);
      console.log('[TellStory] Firebase initialized');
    } catch (e) {
      // Already initialized (hot reload) or config error
      if (e.code === 'app/duplicate-app') {
        app = firebase.app();
      } else {
        console.error('[TellStory] Firebase init error:', e);
      }
    }
  } else {
    console.warn('[TellStory] Firebase SDK not loaded — cloud features disabled');
  }

  // ── Cloudflare Worker URL for asset storage ──────────────
  // Replace with your deployed Worker URL after running: cd worker && wrangler deploy
  var WORKER_URL = 'https://tellstory-assets.techtimefly.workers.dev';

  window.firebaseConfig = {
    app: app,
    isAvailable: function () { return !!window.firebase && !!app; },
    workerUrl: WORKER_URL
  };
})();
