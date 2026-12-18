import { db as defaultDb } from './db.js'

export function createCanvasRepository(database = defaultDb) {
  return {
    async loadInfiniteCanvas(boardId) {
      return (await database.canvasStates.get(boardId)) ?? null
    },

    async saveInfiniteCanvas(canvasState) {
      await database.canvasStates.put(canvasState)
      return canvasState
    },

    async deleteInfiniteCanvas(boardId) {
      await database.canvasStates.delete(boardId)
    },
  }
}

export const canvasRepository = createCanvasRepository()
