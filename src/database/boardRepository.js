import { db as defaultDb } from './db.js'

export function createBoardRepository(database = defaultDb) {
  return {
    async getAllBoards() {
      const rows = await database.boards.orderBy('updatedAt').reverse().toArray()
      return rows.map((row) => ({
        ...row,
        isFavorite: Boolean(row.isFavorite),
      }))
    },

    async getBoardById(boardId) {
      const row = await database.boards.get(boardId)
      if (!row) {
        return null
      }
      return {
        ...row,
        isFavorite: Boolean(row.isFavorite),
      }
    },

    async putBoard(board) {
      await database.boards.put({
        ...board,
        isFavorite: board.isFavorite ? 1 : 0,
      })
      return board
    },

    async updateBoard(boardId, patch) {
      const normalized = { ...patch }
      if ('isFavorite' in normalized) {
        normalized.isFavorite = normalized.isFavorite ? 1 : 0
      }
      await database.boards.update(boardId, normalized)
      return this.getBoardById(boardId)
    },

    async deleteBoardRecord(boardId) {
      await database.boards.delete(boardId)
    },
  }
}

export const boardRepository = createBoardRepository()
