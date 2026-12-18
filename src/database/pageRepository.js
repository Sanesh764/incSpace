import { db as defaultDb } from './db.js'

export function createPageRepository(database = defaultDb) {
  return {
    async getPagesByBoard(boardId) {
      return database.pages
        .where('[boardId+order]')
        .between([boardId, -Infinity], [boardId, Infinity])
        .toArray()
    },

    async savePage(page) {
      await database.pages.put(page)
      return page
    },

    async savePagesBulk(pages) {
      if (!Array.isArray(pages) || pages.length === 0) {
        return
      }
      await database.pages.bulkPut(pages)
    },

    async deletePageRecord(pageId) {
      await database.pages.delete(pageId)
    },

    async deletePagesByBoard(boardId) {
      await database.pages.where('boardId').equals(boardId).delete()
    },
  }
}

export const pageRepository = createPageRepository()
