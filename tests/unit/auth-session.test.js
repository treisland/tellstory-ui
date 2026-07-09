import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../..');

function evalScript(win, rel) {
  win.eval(readFileSync(join(ROOT, rel), 'utf8'));
}

function loadAuthSession({ authMode = 'oidc', response } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="auth-session" hidden></div></body></html>', {
    url: 'https://tellstory-ui.lan/',
    runScripts: 'outside-only'
  });
  const win = dom.window;
  win.console = console;
  win.tellstoryRuntimeConfig = {
    ready: Promise.resolve({ authMode }),
    getAuthMode: () => authMode
  };
  win.fetch = vi.fn(() => Promise.resolve(response || {
    ok: true,
    headers: { get: () => 'application/json' },
    json: () => Promise.resolve({
      authenticated: true,
      user: { name: 'Alex Writer', email: 'alex@example.test' },
      provider: { type: 'oidc', issuer: 'https://authentik.lan/application/o/tellstory-ui/' }
    })
  }));
  evalScript(win, 'src/core/core.js');
  evalScript(win, 'src/core/auth-session.js');
  return win;
}

describe('tellstoryAuthSession', () => {
  it('shows the Authentik user and logout control when /auth/me returns a session', async () => {
    const win = loadAuthSession();
    await new Promise((resolve) => win.tellstoryAuthSession.load(resolve));

    const root = win.document.getElementById('auth-session');
    expect(root.hidden).toBe(false);
    expect(root.textContent).toContain('Alex Writer');
    expect(root.title).toContain('Signed in as Alex Writer');
    expect(win.document.getElementById('auth-session-logout')).toBeTruthy();
  });

  it('hides the chip for single mode static installs', async () => {
    const win = loadAuthSession({ authMode: 'single' });
    await new Promise((resolve) => win.tellstoryAuthSession.load(resolve));

    expect(win.fetch).not.toHaveBeenCalled();
    expect(win.document.getElementById('auth-session').hidden).toBe(true);
  });

  it('hides the chip when the gateway session is unavailable', async () => {
    const win = loadAuthSession({
      response: {
        ok: false,
        headers: { get: () => 'application/json' },
        json: () => Promise.resolve({ authenticated: false })
      }
    });
    await new Promise((resolve) => win.tellstoryAuthSession.load(resolve));

    expect(win.document.getElementById('auth-session').hidden).toBe(true);
  });
});
