/**
 * Shared full-viewport shell for both Notebook and Infinite Canvas editors.
 */
export function EditorLayout({
  header,
  toolbar,
  canvas,
  properties,
  statusBar,
  presentationBackdropColor = null,
}) {
  return (
    <div
      className="flex h-screen flex-col overflow-hidden bg-[var(--color-bg-app)] text-[var(--color-text-primary)]"
      style={
        presentationBackdropColor
          ? {
              backgroundColor: presentationBackdropColor,
              '--color-bg-canvas': presentationBackdropColor,
            }
          : undefined
      }
    >
      {header}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {toolbar}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {canvas}
        </main>
        {properties}
      </div>

      {statusBar}
    </div>
  )
}
