import { db as defaultDb } from './db.js'

export function createPdfRepository(database = defaultDb) {
  return {
    async savePdfDocument(record) {
      await database.pdfDocuments.put(record)
      return record
    },

    async loadPdfDocument(boardId) {
      return (await database.pdfDocuments.get(boardId)) ?? null
    },

    async deletePdfDocument(boardId) {
      await database.pdfDocuments.delete(boardId)
    },
  }
}

export const pdfRepository = createPdfRepository()
