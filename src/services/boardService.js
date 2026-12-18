import { db as defaultDb } from '../database/db.js'
import { createBoardRepository } from '../database/boardRepository.js'
import { createCanvasRepository } from '../database/canvasRepository.js'
import { createPageRepository } from '../database/pageRepository.js'
import { createPage, createPageId } from '../utils/pageManager.js'

let boardCounter = 0

export function createBoardId() {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return `board-${globalThis.crypto.randomUUID()}`
  }
  boardCounter += 1
  return `board-${Date.now()}-${boardCounter}`
}

function deepClone(value) {
  if (value === null || value === undefined) {
    return value ?? null
  }
  return JSON.parse(JSON.stringify(value))
}

export function createBoardService(database = defaultDb) {
  const boards = createBoardRepository(database)
  const pages = createPageRepository(database)
  const canvases = createCanvasRepository(database)

  return {
    async getAllBoards() {
      return boards.getAllBoards()
    },

    async getBoard(boardId) {
      return boards.getBoardById(boardId)
    },

    async createBoard({ mode, name } = {}) {
      const normalizedMode = mode === 'notebook' ? 'notebook' : 'canvas'
      const now = Date.now()
      const boardId = createBoardId()
      const defaultName =
        normalizedMode === 'notebook' ? 'Untitled Notebook' : 'Untitled Canvas'
      const trimmedName =
        typeof name === 'string' && name.trim() ? name.trim() : defaultName

      if (normalizedMode === 'notebook') {
        const initialPage = {
          ...createPage({
            name: 'Page 1',
            order: 0,
            orientation: 'portrait',
            backgroundColor: '#FFFFFF',
            paperPattern: 'lined',
            canvasData: null,
          }),
          boardId,
          updatedAt: now,
        }

        const board = {
          id: boardId,
          name: trimmedName,
          mode: 'notebook',
          createdAt: now,
          updatedAt: now,
          isFavorite: false,
          currentPageId: initialPage.id,
        }

        await database.transaction(
          'rw',
          database.boards,
          database.pages,
          async () => {
            await boards.putBoard(board)
            await pages.savePage(initialPage)
          },
        )

        return { board, pages: [initialPage], canvasState: null }
      }

      const initialCanvas = {
        boardId,
        canvasData: null,
        backgroundColor: '#FFFFFF',
        paperPattern: 'dotted',
        viewportTransform: [1, 0, 0, 1, 0, 0],
        zoom: 1,
        updatedAt: now,
      }

      const board = {
        id: boardId,
        name: trimmedName,
        mode: 'canvas',
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        currentPageId: null,
      }

      await database.transaction(
        'rw',
        database.boards,
        database.canvasStates,
        async () => {
          await boards.putBoard(board)
          await canvases.saveInfiniteCanvas(initialCanvas)
        },
      )

      return { board, pages: [], canvasState: initialCanvas }
    },

    async openBoard(boardId) {
      const board = await boards.getBoardById(boardId)
      if (!board) {
        return null
      }

      if (board.mode === 'notebook') {
        let boardPages = await pages.getPagesByBoard(boardId)
        if (boardPages.length === 0) {
          const fallbackPage = {
            ...createPage({ name: 'Page 1', order: 0 }),
            boardId,
            updatedAt: Date.now(),
          }
          await pages.savePage(fallbackPage)
          boardPages = [fallbackPage]
        } else {
          boardPages = boardPages.map((p, index) => ({
            ...p,
            orientation: p.orientation ?? 'portrait',
            backgroundColor: p.backgroundColor ?? '#FFFFFF',
            paperPattern: p.paperPattern ?? 'lined',
            order: typeof p.order === 'number' ? p.order : index,
            canvasData: p.canvasData ?? null,
          }))
        }

        const validCurrentId = boardPages.some(
          (p) => p.id === board.currentPageId,
        )
          ? board.currentPageId
          : boardPages[0].id

        return {
          board: { ...board, currentPageId: validCurrentId },
          pages: boardPages,
          canvasState: null,
        }
      }

      const storedCanvas = await canvases.loadInfiniteCanvas(boardId)
      const canvasState = storedCanvas
        ? {
            ...storedCanvas,
            backgroundColor: storedCanvas.backgroundColor ?? '#FFFFFF',
            paperPattern: storedCanvas.paperPattern ?? 'dotted',
            viewportTransform: Array.isArray(storedCanvas.viewportTransform)
              ? storedCanvas.viewportTransform
              : [1, 0, 0, 1, 0, 0],
            zoom:
              typeof storedCanvas.zoom === 'number' ? storedCanvas.zoom : 1,
            canvasData: storedCanvas.canvasData ?? null,
          }
        : {
            boardId,
            canvasData: null,
            backgroundColor: '#FFFFFF',
            paperPattern: 'dotted',
            viewportTransform: [1, 0, 0, 1, 0, 0],
            zoom: 1,
            updatedAt: Date.now(),
          }

      return { board, pages: [], canvasState }
    },

    async updateBoard(boardId, patch) {
      return boards.updateBoard(boardId, {
        ...patch,
        updatedAt: Date.now(),
      })
    },

    async renameBoard(boardId, nextName) {
      const trimmed = typeof nextName === 'string' ? nextName.trim() : ''
      if (!trimmed) {
        return boards.getBoardById(boardId)
      }
      return boards.updateBoard(boardId, {
        name: trimmed,
        updatedAt: Date.now(),
      })
    },

    async toggleFavorite(boardId) {
      const existing = await boards.getBoardById(boardId)
      if (!existing) {
        return null
      }
      return boards.updateBoard(boardId, {
        isFavorite: !existing.isFavorite,
      })
    },

    async duplicateBoard(boardId) {
      const source = await this.openBoard(boardId)
      if (!source) {
        return null
      }

      const now = Date.now()
      const newBoardId = createBoardId()
      const newName = `${source.board.name} (Copy)`

      if (source.board.mode === 'notebook') {
        let newCurrentPageId = null
        const clonedPages = source.pages.map((p, index) => {
          const newPageId = createPageId()
          if (p.id === source.board.currentPageId || index === 0) {
            if (p.id === source.board.currentPageId || !newCurrentPageId) {
              newCurrentPageId = newPageId
            }
          }
          return {
            ...p,
            id: newPageId,
            boardId: newBoardId,
            canvasData: deepClone(p.canvasData),
            updatedAt: now,
          }
        })

        const newBoard = {
          id: newBoardId,
          name: newName,
          mode: 'notebook',
          createdAt: now,
          updatedAt: now,
          isFavorite: false,
          currentPageId: newCurrentPageId ?? clonedPages[0]?.id ?? null,
        }

        await database.transaction(
          'rw',
          database.boards,
          database.pages,
          async () => {
            await boards.putBoard(newBoard)
            await pages.savePagesBulk(clonedPages)
          },
        )

        return newBoard
      }

      const newBoard = {
        id: newBoardId,
        name: newName,
        mode: 'canvas',
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        currentPageId: null,
      }

      const clonedCanvas = {
        ...source.canvasState,
        boardId: newBoardId,
        canvasData: deepClone(source.canvasState?.canvasData),
        viewportTransform: [...(source.canvasState?.viewportTransform ?? [1, 0, 0, 1, 0, 0])],
        updatedAt: now,
      }

      await database.transaction(
        'rw',
        database.boards,
        database.canvasStates,
        async () => {
          await boards.putBoard(newBoard)
          await canvases.saveInfiniteCanvas(clonedCanvas)
        },
      )

      return newBoard
    },

    async deleteBoard(boardId) {
      await database.transaction(
        'rw',
        database.boards,
        database.pages,
        database.canvasStates,
        async () => {
          await boards.deleteBoardRecord(boardId)
          await pages.deletePagesByBoard(boardId)
          await canvases.deleteInfiniteCanvas(boardId)
        },
      )
    },

    async savePage(boardId, page) {
      const now = Date.now()
      const record = { ...page, boardId, updatedAt: now }
      await database.transaction(
        'rw',
        database.boards,
        database.pages,
        async () => {
          await pages.savePage(record)
          await boards.updateBoard(boardId, { updatedAt: now })
        },
      )
      return record
    },

    async saveBoardSnapshot(snapshot) {
      if (!snapshot || !snapshot.boardId) {
        return
      }
      const now = Date.now()

      if (snapshot.mode === 'notebook') {
        const pageRecords = (snapshot.pages ?? []).map((p) => ({
          ...p,
          boardId: snapshot.boardId,
          updatedAt: now,
        }))

        await database.transaction(
          'rw',
          database.boards,
          database.pages,
          async () => {
            await boards.updateBoard(snapshot.boardId, {
              name: snapshot.title,
              currentPageId: snapshot.currentPageId,
              updatedAt: now,
            })
            await pages.deletePagesByBoard(snapshot.boardId)
            await pages.savePagesBulk(pageRecords)
          },
        )
        return
      }

      const canvasRecord = {
        boardId: snapshot.boardId,
        canvasData: snapshot.canvasData ?? null,
        backgroundColor: snapshot.backgroundColor ?? '#FFFFFF',
        paperPattern: snapshot.paperPattern ?? 'dotted',
        viewportTransform: snapshot.viewportTransform ?? [1, 0, 0, 1, 0, 0],
        zoom: snapshot.zoom ?? 1,
        updatedAt: now,
      }

      await database.transaction(
        'rw',
        database.boards,
        database.canvasStates,
        async () => {
          await boards.updateBoard(snapshot.boardId, {
            name: snapshot.title,
            updatedAt: now,
          })
          await canvases.saveInfiniteCanvas(canvasRecord)
        },
      )
    },
  }
}

export const boardService = createBoardService()
