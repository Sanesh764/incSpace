export const DB_NAME = 'InkSpaceDB'
export const DB_VERSION = 2

export const SCHEMA_V1 = {
  boards: 'id, mode, updatedAt, createdAt, isFavorite',
  pages: 'id, boardId, [boardId+order], updatedAt',
  canvasStates: 'boardId, updatedAt',
  preferences: 'key',
}

export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  pdfDocuments: 'boardId, updatedAt',
}
