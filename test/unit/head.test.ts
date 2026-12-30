import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const script = readFileSync('build/head.js', 'utf8');

function page(search = '') {
  const listeners: Record<string, (event: unknown) => void> = {};
  const box = { textContent: '', style: {} };
  const append = vi.fn();
  const context = createContext({
    location: { search },
    navigator: { userAgent: 'Chrome/85 Tizen 6.5' },
    console: { error: vi.fn() },
    document: { createElement: () => box, documentElement: { append } },
  });
  runInContext('var window = globalThis', context);
  context.addEventListener = (type: string, listener: (event: unknown) => void) => {
    listeners[type] = listener;
  };
  return { context, box, append, listeners, run: (code: string) => runInContext(code, context) };
}

describe('methods newer than Chromium 85', () => {
  const { run } = page();
  run(`delete Object.hasOwn; delete String.prototype.at;
    for (const name of ['at', 'findLast', 'toReversed', 'toSorted', 'toSpliced']) delete Array.prototype[name];`);
  run(script);

  it.each([
    ['Object.hasOwn({ a: 1 }, "a")', true],
    ['Object.hasOwn({ a: 1 }, "toString")', false],
    ['"abc".at(-1)', 'c'],
    ['[1, 2, 3].at(-1)', 3],
    ['[1, 2, 3].at(0)', 1],
    ['[].at(-1)', undefined],
    ['[1, 2, 3, 4].findLast(n => n % 2)', 3],
    ['[1].findLast(n => n > 1)', undefined],
    ['const a = [3, 1, 2]; [a.toSorted(), a.toReversed(), a.toSpliced(1, 1, 8, 9), a].join("|")', '1,2,3|2,1,3|3,8,9,2|3,1,2'],
    ['[3, 1, 2].toSorted((a, b) => b - a).join()', '3,2,1'],
    // A loop with `for...in` must not see them
    ['const seen = []; for (const key in [7]) seen.push(key); seen.join()', '0'],
  ])('%s', (code, expected) => {
    expect(run(`(() => { ${code.replace(/([^;]+)$/, 'return $1')} })()`)).toEqual(expected);
  });
});

describe('?compat', () => {
  it('shows nothing without it', () => {
    const { append, run } = page('?castdebug');
    run(script);
    expect(append).not.toHaveBeenCalled();
  });

  it('shows the browser and every error', () => {
    const { append, box, listeners, run } = page('?compat');
    run(script);
    expect(append).toHaveBeenCalledWith(box);

    listeners.error!({ target: run('window'), message: 'Boom', filename: 'a.js', lineno: 3 });
    listeners.error!({ target: { src: '/b.js' } });
    listeners.unhandledrejection!({ reason: new Error('No network') });
    run('console.error("[cast]", "failed")');
    expect(box.textContent.split('\n')).toEqual([
      'Chrome/85 Tizen 6.5',
      'Boom @a.js:3',
      'not loaded: /b.js',
      'rejected: Error: No network',
      '[cast] failed',
      '',
    ]);
  });

  it('shows what the remote sent last', () => {
    const { box, listeners, run } = page('?compat');
    run('innerWidth = 1536; innerHeight = 750');
    run(script);
    for (let x = 1; x < 9; x++) {
      listeners.mousemove!({ clientX: x, clientY: 5 });
    }
    listeners.keydown!({ key: 'Enter', keyCode: 13 });
    expect(box.textContent).toMatch(/^1536x750 mousemove 2,5 \| .* \| mousemove 8,5 \| keydown Enter\/13$/);
  });
});
