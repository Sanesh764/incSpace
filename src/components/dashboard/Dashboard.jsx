import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import {
  PDF_FILE_ACCEPT,
  checkStorageQuotaForPdf,
  formatPdfError,
  validatePdfFile,
} from '../../canvas/pdf/pdfValidation.js'
import { formatStorageError } from '../../database/db.js'
import { boardService } from '../../services/boardService.js'
import {
  BOARD_MODES,
  computeFullScreenLogicalSize,
} from '../../utils/pageManager.js'
import { CreateBoardSection } from './CreateBoardSection.jsx'
import { DashboardHeader } from './DashboardHeader.jsx'
import { DeleteBoardDialog } from './DeleteBoardDialog.jsx'
import { RecentBoards } from './RecentBoards.jsx'
import { Sidebar } from './Sidebar.jsx'

const BackupRestoreModal = lazy(() =>
  import('./BackupRestoreModal.jsx').then((m) => ({
    default: m.BackupRestoreModal,
  })),
)

const SECTION_TITLES = {
  all: 'All Boards',
  recent: 'Recent',
  favorites: 'Favorites',
}

/**
 * Main InkSpace dashboard home screen backed by IndexedDB.
 */
export function Dashboard({ theme, onThemeChange, onOpenBoardData }) {
  const [activeSection, setActiveSection] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [boards, setBoards] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [storageError, setStorageError] = useState(null)
  const [pendingDeleteBoardId, setPendingDeleteBoardId] = useState(null)
  const [isImportingPdf, setIsImportingPdf] = useState(false)
  const [isBackupOpen, setIsBackupOpen] = useState(false)
  const pdfInputRef = useRef(null)

  async function refreshBoards() {
    try {
      const list = await boardService.getAllBoards()
      setBoards(list)
      setStorageError(null)
    } catch (error) {
      setStorageError(formatStorageError(error))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    boardService
      .getAllBoards()
      .then((list) => {
        if (active) {
          setBoards(list)
          setStorageError(null)
        }
      })
      .catch((error) => {
        if (active) {
          setStorageError(formatStorageError(error))
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  async function handleCreateBoard(mode) {
    try {
      setStorageError(null)
      let logicalSize = null
      if (
        mode === BOARD_MODES.FULLSCREEN_NOTEBOOK &&
        typeof window !== 'undefined'
      ) {
        logicalSize = computeFullScreenLogicalSize(
          Math.max(640, window.innerWidth - 344),
          Math.max(400, window.innerHeight - 104),
        )
      }
      const created = await boardService.createBoard({
        mode,
        logicalWidth: logicalSize?.width,
        logicalHeight: logicalSize?.height,
      })
      onOpenBoardData(created)
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handleOpenBoard(boardId) {
    try {
      setStorageError(null)
      const loaded = await boardService.openBoard(boardId)
      if (loaded) {
        onOpenBoardData(loaded)
      }
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handleRenameBoard(boardId, nextName) {
    try {
      setStorageError(null)
      await boardService.renameBoard(boardId, nextName)
      await refreshBoards()
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handleDuplicateBoard(boardId) {
    try {
      setStorageError(null)
      await boardService.duplicateBoard(boardId)
      await refreshBoards()
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handleConfirmDeleteBoard() {
    if (!pendingDeleteBoardId) {
      return
    }
    const targetId = pendingDeleteBoardId
    setPendingDeleteBoardId(null)
    try {
      setStorageError(null)
      await boardService.deleteBoard(targetId)
      await refreshBoards()
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handleToggleFavorite(boardId) {
    try {
      setStorageError(null)
      await boardService.toggleFavorite(boardId)
      await refreshBoards()
    } catch (error) {
      setStorageError(formatStorageError(error))
    }
  }

  async function handlePdfFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || isImportingPdf) {
      return
    }

    const fileCheck = validatePdfFile(file)
    if (!fileCheck.valid) {
      setStorageError(fileCheck.error)
      return
    }

    const quotaCheck = await checkStorageQuotaForPdf(file.size)
    if (!quotaCheck.ok) {
      setStorageError(quotaCheck.error)
      return
    }

    setIsImportingPdf(true)
    setStorageError(null)
    let loadedDoc = null
    try {
      const { loadPdfDocument } = await import('../../canvas/pdf/pdfEngine.js')
      loadedDoc = await loadPdfDocument(file)
      const created = await boardService.createPdfBoard({
        pdfBlob: file,
        filename: file.name,
        totalPages: loadedDoc.numPages,
        pageMetas: loadedDoc.pageMetas,
        metadata: loadedDoc.metadata,
      })
      onOpenBoardData(created)
    } catch (error) {
      setStorageError(formatPdfError(error) || formatStorageError(error))
    } finally {
      if (loadedDoc?.pdfDoc) {
        await loadedDoc.pdfDoc.cleanup?.().catch(() => {})
      }
      setIsImportingPdf(false)
    }
  }

  const pendingDeleteBoard = pendingDeleteBoardId
    ? boards.find((b) => b.id === pendingDeleteBoardId)
    : null

  return (
    <div className="flex min-h-screen bg-[var(--color-bg-app)] text-[var(--color-text-primary)]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenBackup={() => setIsBackupOpen(true)}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          sectionTitle={SECTION_TITLES[activeSection] ?? 'All Boards'}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          theme={theme}
          onThemeChange={onThemeChange}
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="space-y-10">
            {storageError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{storageError}</span>
              </div>
            )}

            {/* Welcome header */}
            <section>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
                Welcome to InkSpace
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
                A quiet, distraction-free workspace for handwritten notes,
                structured multi-page notebooks, and freeform diagrams.
              </p>
            </section>

            {/* Create New Board */}
            <input
              ref={pdfInputRef}
              type="file"
              accept={PDF_FILE_ACCEPT}
              onChange={handlePdfFileChange}
              aria-label="Import PDF file"
              className="hidden"
            />
            <CreateBoardSection
              onOpenBoard={handleCreateBoard}
              onImportPdf={() => pdfInputRef.current?.click()}
              isImportingPdf={isImportingPdf}
            />

            {/* Saved Boards / Empty State */}
            <RecentBoards
              boards={boards}
              isLoading={isLoading}
              activeSection={activeSection}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onOpenBoard={handleOpenBoard}
              onRenameBoard={handleRenameBoard}
              onDuplicateBoard={handleDuplicateBoard}
              onRequestDeleteBoard={setPendingDeleteBoardId}
              onToggleFavorite={handleToggleFavorite}
            />
          </div>
        </main>
      </div>

      {pendingDeleteBoard && (
        <DeleteBoardDialog
          boardName={pendingDeleteBoard.name}
          onConfirm={handleConfirmDeleteBoard}
          onCancel={() => setPendingDeleteBoardId(null)}
        />
      )}

      {isBackupOpen && (
        <Suspense fallback={null}>
          <BackupRestoreModal
            boards={boards}
            onRestored={refreshBoards}
            onClose={() => setIsBackupOpen(false)}
          />
        </Suspense>
      )}
    </div>
  )
}
