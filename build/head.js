/* eslint-disable unicorn/no-array-callback-reference, unicorn/no-array-reverse, unicorn/no-array-sort, unicorn/no-this-outside-of-class, unicorn/prefer-array-last-methods */
// Runs in the page before anything else, also in browsers older than the app
// supports, so it keeps to ES2015
(function() {
  // `?compat` shows the browser version and all errors, for a device without a
  // console and for an app that does not start
  if (/\bcompat/.test(location.search)) {
    const box = document.createElement('pre');
    const log = line => {
      box.textContent += `${line}\n`;
    };
    box.style.cssText = 'position:fixed;top:0;right:0;z-index:20000;max-width:100%;max-height:100%;overflow:auto;margin:0;padding:8px;background:#000;color:#fff;font:15px monospace;white-space:pre-wrap;word-break:break-all';
    log(navigator.userAgent);
    window.addEventListener('error', ({ target, message, filename, lineno }) => {
      log(target === window ? `${message} @${filename}:${lineno}` : `not loaded: ${target.src || target.href}`);
    }, true);
    window.addEventListener('unhandledrejection', ({ reason }) => log(`rejected: ${reason}`));
    const { error } = console;
    console.error = function(...args) {
      log(args.join(' '));
      error.apply(console, args);
    };
    document.documentElement.append(box);
  }

  // Methods newer than Chromium 85 that the app or its packages call
  function add(owner, methods) {
    for (const name of Object.keys(methods)) {
      if (!owner[name]) {
        Object.defineProperty(owner, name, { value: methods[name], configurable: true, writable: true });
      }
    }
  }

  function at(index) {
    return this[index < 0 ? this.length + index : index];
  }

  add(Object, {
    hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key),
  });
  add(String.prototype, { at });
  add(Array.prototype, {
    at,
    findLast(test) {
      return this.slice().reverse().find(test);
    },
    toReversed() {
      return this.slice().reverse();
    },
    toSorted(compare) {
      return this.slice().sort(compare);
    },
    toSpliced(...args) {
      const copy = this.slice();
      copy.splice(...args);
      return copy;
    },
  });
})();
