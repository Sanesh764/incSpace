import Dexie from 'dexie'
import { DB_NAME, DB_VERSION, SCHEMA_V1, SCHEMA_V2 } from './schema.js'

/**
 * Creates a configured Dexie instance for InkSpaceDB.
 */
export function createDatabase(name = DB_NAME, options = undefined) {
  const instance = options ? new Dexie(name, options) : new Dexie(name)
  instance.version(1).stores(SCHEMA_V1)
  instance.version(DB_VERSION).stores(SCHEMA_V2)
  return instance
}

export const db = createDatabase()

/**
 * Converts storage / IndexedDB errors into clear user-facing messages.
 */
export function formatStorageError(error) {
  if (!error) {
    return 'Unable to save to local browser storage.'
  }

  const name = error.name || ''
  const message = error.message || ''

  if (
    name === 'QuotaExceededError' ||
    message.toLowerCase().includes('quota')
  ) {
    return 'Browser storage is full (QuotaExceededError). Delete unused boards or free disk space to continue saving.'
  }

  if (
    name === 'SecurityError' ||
    name === 'InvalidStateError' ||
    message.toLowerCase().includes('indexeddb')
  ) {
    return 'Local browser storage (IndexedDB) is unavailable in this browsing context.'
  }

  if (name === 'AbortError' || name === 'TransactionInactiveError') {
    return 'The save transaction was interrupted. Your changes remain in memory — please click Save again.'
  }

  return message || 'Failed to save changes to local storage.'
}

/**
 * Returns browser storage usage/quota estimates when supported, or null.
 */
export async function getStorageEstimate() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.estimate === 'function'
    ) {
      const estimate = await navigator.storage.estimate()
      return {
        usage: estimate.usage ?? 0,
        quota: estimate.quota ?? 0,
      }
    }
  } catch {
    // Ignore unsupported storage estimate API
  }
  return null
}
