import { db as defaultDb } from '../database/db.js'
import { createBoardRepository } from '../database/boardRepository.js'
import { createCanvasRepository } from '../database/canvasRepository.js'
import { createPageRepository } from '../database/pageRepository.js'
import { createPdfRepository } from '../database/pdfRepository.js'
import {
  BOARD_MODES,
  PAGE_FORMATS,
  createPage,
  createPageId,
  getPageFormat,
  isPagedNotebookMode,
} from '../utils/pageManager.js'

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
  const pdfs = createPdfRepository(database)

  return {
    async getAllBoards() {
      return boards.getAllBoards()
    },

    async getBoard(boardId) {
      return boards.getBoardById(boardId)
    },

    async createBoard({ mode, name, logicalWidth, logicalHeight } = {}) {
      const normalizedMode =
        mode === BOARD_MODES.NOTEBOOK
          ? BOARD_MODES.NOTEBOOK
          : mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
            ? BOARD_MODES.FULLSCREEN_NOTEBOOK
            : BOARD_MODES.CANVAS
      const now = Date.now()
      const boardId = createBoardId()
      const defaultName =
        normalizedMode === BOARD_MODES.NOTEBOOK
          ? 'Untitled Notebook'
          : normalizedMode === BOARD_MODES.FULLSCREEN_NOTEBOOK
            ? 'Untitled Full Screen Pages'
            : 'Untitled Canvas'
      const trimmedName =
        typeof name === 'string' && name.trim() ? name.trim() : defaultName

      if (isPagedNotebookMode(normalizedMode)) {
        const isFullScreenBoard =
          normalizedMode === BOARD_MODES.FULLSCREEN_NOTEBOOK
        const initialPage = {
          ...createPage({
            name: 'Page 1',
            order: 0,
            format: isFullScreenBoard ? PAGE_FORMATS.FULLSCREEN : PAGE_FORMATS.A4,
            orientation: 'portrait',
            logicalWidth: isFullScreenBoard ? logicalWidth : null,
            logicalHeight: isFullScreenBoard ? logicalHeight : null,
            backgroundColor: '#151515',
            paperPattern: 'lined',
            canvasData: null,
          }),
          boardId,
          updatedAt: now,
        }

        const board = {
          id: boardId,
          name: trimmedName,
          mode: normalizedMode,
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
        backgroundColor: '#151515',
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

    async createPdfBoard({
      pdfBlob,
      filename = 'Document.pdf',
      totalPages = 1,
      pageMetas = [],
      metadata = null,
      name,
    } = {}) {
      if (!pdfBlob) {
        throw new Error('Cannot create PDF board without a PDF file.')
      }

      const now = Date.now()
      const boardId = createBoardId()
      const defaultTitle =
        typeof filename === 'string' && filename.trim()
          ? filename.trim().replace(/\.pdf$/i, '')
          : 'Untitled PDF'
      const trimmedName =
        typeof name === 'string' && name.trim() ? name.trim() : defaultTitle

      const pageRecords = Array.from({ length: Math.max(1, totalPages) }, (_, i) => {
        const meta = pageMetas[i] ?? {}
        return {
          id: createPageId(),
          boardId,
          name: `Page ${i + 1}`,
          order: i,
          pageIndex: i,
          width: Number(meta.width) > 0 ? meta.width : 595.28,
          height: Number(meta.height) > 0 ? meta.height : 841.89,
          rotation: Number(meta.rotation) || 0,
          backgroundColor: '#FFFFFF',
          paperPattern: 'plain',
          canvasData: null,
          editOperations: [],
          updatedAt: now,
        }
      })

      const pdfDocument = {
        boardId,
        pdfBlob,
        filename,
        totalPages: pageRecords.length,
        metadata: metadata ?? null,
        updatedAt: now,
      }

      const board = {
        id: boardId,
        name: trimmedName,
        mode: BOARD_MODES.PDF,
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        currentPageId: pageRecords[0]?.id ?? null,
        totalPages: pageRecords.length,
      }

      await database.transaction(
        'rw',
        database.boards,
        database.pages,
        database.pdfDocuments,
        async () => {
          await boards.putBoard(board)
          await pdfs.savePdfDocument(pdfDocument)
          await pages.savePagesBulk(pageRecords)
        },
      )

      return {
        board,
        pages: pageRecords,
        canvasState: null,
        pdfDocument,
      }
    },

    async openBoard(boardId) {
      const board = await boards.getBoardById(boardId)
      if (!board) {
        return null
      }

      if (board.mode === BOARD_MODES.PDF) {
        const [pdfDocument, boardPages] = await Promise.all([
          pdfs.loadPdfDocument(boardId),
          pages.getPagesByBoard(boardId),
        ])
        const normalizedPages = boardPages.map((p, index) => ({
          ...p,
          pageIndex: typeof p.pageIndex === 'number' ? p.pageIndex : index,
          width: Number(p.width) > 0 ? p.width : 595.28,
          height: Number(p.height) > 0 ? p.height : 841.89,
          rotation: Number(p.rotation) || 0,
          backgroundColor: '#FFFFFF',
          paperPattern: 'plain',
          order: typeof p.order === 'number' ? p.order : index,
          canvasData: p.canvasData ?? null,
          editOperations: Array.isArray(p.editOperations) ? p.editOperations : [],
        }))
        const validCurrentId = normalizedPages.some(
          (p) => p.id === board.currentPageId,
        )
          ? board.currentPageId
          : (normalizedPages[0]?.id ?? null)

        return {
          board: { ...board, currentPageId: validCurrentId },
          pages: normalizedPages,
          canvasState: null,
          pdfDocument,
        }
      }

      if (isPagedNotebookMode(board.mode)) {
        const isFullScreenBoard =
          board.mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
        let boardPages = await pages.getPagesByBoard(boardId)
        if (boardPages.length === 0) {
          const fallbackPage = {
            ...createPage({
              name: 'Page 1',
              order: 0,
              format: isFullScreenBoard
                ? PAGE_FORMATS.FULLSCREEN
                : PAGE_FORMATS.A4,
            }),
            boardId,
            updatedAt: Date.now(),
          }
          await pages.savePage(fallbackPage)
          boardPages = [fallbackPage]
        } else {
          boardPages = boardPages.map((p, index) => ({
            ...p,
            format: isFullScreenBoard
              ? PAGE_FORMATS.FULLSCREEN
              : getPageFormat(p),
            orientation: p.orientation ?? 'portrait',
            backgroundColor: p.backgroundColor ?? '#151515',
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

      if (source.board.mode === BOARD_MODES.PDF) {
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
            editOperations: deepClone(p.editOperations ?? []),
            updatedAt: now,
          }
        })

        const newBoard = {
          id: newBoardId,
          name: newName,
          mode: BOARD_MODES.PDF,
          createdAt: now,
          updatedAt: now,
          isFavorite: false,
          currentPageId: newCurrentPageId ?? clonedPages[0]?.id ?? null,
          totalPages: source.board.totalPages ?? clonedPages.length,
        }

        const clonedPdfDoc = source.pdfDocument
          ? {
              ...source.pdfDocument,
              boardId: newBoardId,
              updatedAt: now,
            }
          : null

        await database.transaction(
          'rw',
          database.boards,
          database.pages,
          database.pdfDocuments,
          async () => {
            await boards.putBoard(newBoard)
            if (clonedPdfDoc) {
              await pdfs.savePdfDocument(clonedPdfDoc)
            }
            await pages.savePagesBulk(clonedPages)
          },
        )

        return newBoard
      }

      if (isPagedNotebookMode(source.board.mode)) {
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
          mode: source.board.mode,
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
        database.pdfDocuments,
        async () => {
          await boards.deleteBoardRecord(boardId)
          await pages.deletePagesByBoard(boardId)
          await canvases.deleteInfiniteCanvas(boardId)
          await pdfs.deletePdfDocument(boardId)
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

      if (
        isPagedNotebookMode(snapshot.mode) ||
        snapshot.mode === BOARD_MODES.PDF
      ) {
        if (!Array.isArray(snapshot.pages) || snapshot.pages.length === 0) {
          throw new Error('Cannot save board: page list is empty or invalid.')
        }
        const pageRecords = snapshot.pages.map((p) => ({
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
