/**
 * Small polyfills that PDF.js needs on older Android WebView versions.
 *
 * The legacy PDF.js build already bundles polyfills for most new APIs it uses, but it
 * still calls Promise.withResolvers, Promise.try, URL.parse and Math.sumPrecise
 * directly. Phones whose WebView is older than 2025 do not have them, and then opening
 * a textbook PDF fails with an error. Adding them here is harmless on new browsers.
 */

const PromiseExtra = Promise as unknown as Record<string, unknown>;

if (typeof PromiseExtra.withResolvers !== 'function') {
  PromiseExtra.withResolvers = function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

if (typeof PromiseExtra.try !== 'function') {
  PromiseExtra.try = function promiseTry<T>(fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) {
    return new Promise<T>((resolve) => resolve(fn(...args)));
  };
}

const URLWithParse = URL as unknown as { parse?: (url: string, base?: string) => URL | null };
if (typeof URLWithParse.parse !== 'function') {
  URLWithParse.parse = function parse(url: string, base?: string) {
    try {
      return base === undefined ? new URL(url) : new URL(url, base);
    } catch {
      return null;
    }
  };
}

const MathExtra = Math as unknown as { sumPrecise?: (items: Iterable<number>) => number };
if (typeof MathExtra.sumPrecise !== 'function') {
  MathExtra.sumPrecise = function sumPrecise(items: Iterable<number>) {
    let sum = 0;
    for (const value of items) sum += value;
    return sum;
  };
}

export {};
