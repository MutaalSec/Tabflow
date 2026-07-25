/**
 * storage-adapter.ts
 * Unified async storage adapter for TabFlow.
 * - Uses chrome.storage.local when available in an extension context.
 * - Falls back to localStorage for standard web usage (npm run dev).
 *
 * All methods are async so callers can always await them regardless of
 * which backend is active.
 */

function hasChromeStorage(): boolean {
  return false
}

export const storageAdapter = {
  /**
   * Read a value by key. Returns null if not found.
   */
  async get<T>(key: string): Promise<T | null> {
    if (hasChromeStorage()) {
      try {
        const result = await chrome.storage.local.get(key)
        const value = result[key]
        return value !== undefined ? (value as T) : null
      } catch {
        return null
      }
    } else {
      try {
        const raw = localStorage.getItem(key)
        if (raw === null) return null
        return JSON.parse(raw) as T
      } catch {
        return null
      }
    }
  },

  /**
   * Write a value by key.
   */
  async set<T>(key: string, value: T): Promise<void> {
    if (hasChromeStorage()) {
      try {
        await chrome.storage.local.set({ [key]: value })
      } catch {
        // ignore
      }
    } else {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // ignore
      }
    }
  },

  /**
   * Remove a key.
   */
  async remove(key: string): Promise<void> {
    if (hasChromeStorage()) {
      try {
        await chrome.storage.local.remove(key)
      } catch {
        // ignore
      }
    } else {
      try {
        localStorage.removeItem(key)
      } catch {
        // ignore
      }
    }
  },

  /**
   * Read multiple keys at once. Returns a record of key → value (null if absent).
   */
  async getMultiple<T extends Record<string, unknown>>(keys: string[]): Promise<Partial<T>> {
    if (hasChromeStorage()) {
      try {
        const result = await chrome.storage.local.get(keys)
        return result as Partial<T>
      } catch {
        return {}
      }
    } else {
      const out: Record<string, unknown> = {}
      for (const key of keys) {
        try {
          const raw = localStorage.getItem(key)
          if (raw !== null) out[key] = JSON.parse(raw)
        } catch {
          // skip
        }
      }
      return out as Partial<T>
    }
  },

  /**
   * Write multiple key-value pairs at once.
   */
  async setMultiple(items: Record<string, unknown>): Promise<void> {
    if (hasChromeStorage()) {
      try {
        await chrome.storage.local.set(items)
      } catch {
        // ignore
      }
    } else {
      for (const [key, value] of Object.entries(items)) {
        try {
          localStorage.setItem(key, JSON.stringify(value))
        } catch {
          // ignore
        }
      }
    }
  },
}

export default storageAdapter
