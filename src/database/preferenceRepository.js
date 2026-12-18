import { db as defaultDb } from './db.js'

export function createPreferenceRepository(database = defaultDb) {
  return {
    async getPreference(key, fallback = null) {
      const row = await database.preferences.get(key)
      return row ? row.value : fallback
    },

    async setPreference(key, value) {
      await database.preferences.put({ key, value })
      return value
    },
  }
}

export const preferenceRepository = createPreferenceRepository()
