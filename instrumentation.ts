/**
 * Next.js instrumentation file — runs before any server code.
 * Fixes: Node.js 22 exposes `localStorage` as a global but without a valid
 * storage file it's non-functional. Next.js 15 uses it internally (HMR state),
 * causing `TypeError: localStorage.getItem is not a function`.
 */

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Only patch when localStorage exists but is broken (Node.js 22 + no --localstorage-file)
  if (
    typeof globalThis.localStorage === "undefined" ||
    typeof globalThis.localStorage.getItem === "function"
  ) {
    return;
  }

  const store = new Map<string, string>();

  const polyfill: Storage = {
    getItem:    (key) => store.get(key) ?? null,
    setItem:    (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); },
    clear:      () => { store.clear(); },
    key:        (i) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable:     true,
    value:        polyfill,
  });
}
