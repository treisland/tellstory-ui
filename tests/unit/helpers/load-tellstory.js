import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const ROOT = join(import.meta.dirname, '../../..');

export function loadCoreGlobals() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    runScripts: 'outside-only'
  });

  dom.window.console = console;

  for (const file of [
    'src/core/core.js',
    'src/core/parser.js',
    'src/core/validator.js'
  ]) {
    dom.window.eval(readFileSync(join(ROOT, file), 'utf8'));
  }

  return dom.window;
}
