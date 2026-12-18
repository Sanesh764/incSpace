export const DB_NAME = 'InkSpaceDB'
export const DB_VERSION = 1

export const SCHEMA_V1 = {
  boards: 'id, mode, updatedAt, createdAt, isFavorite',
  pages: 'id, boardId, [boardId+order], updatedAt',
  canvasStates: 'boardId, updatedAt',
  preferences: 'key',
}
