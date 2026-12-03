const PREFIX = "bioassist.mock.";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Reads a seeded mock collection from localStorage, writing defaults on first load. */
export function loadMockState(key, seed) {
  const fallback = clone(seed);
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${key}`);
    if (!raw) {
      window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Persists a mock collection back to localStorage. */
export function saveMockState(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

const resetters = [];

/** Registers a reset callback so resetDemoData() restores in-memory + stored fixtures. */
export function registerMockReset(fn) {
  resetters.push(fn);
}

/** Clears all persisted mock data in localStorage and restores seeded defaults. */
export function resetDemoData() {
  if (typeof window !== "undefined") {
    try {
      const toRemove = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(PREFIX)) toRemove.push(key);
      }
      toRemove.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      /* storage unavailable */
    }
  }
  resetters.forEach((fn) => fn());
}
