import { useState } from 'react'
import { CopyPlus, GitBranch, GitFork, Link2, List, MousePointer2, Plus } from 'lucide-react'

/**
 * Contextual properties and interactive builder controls for Graph, Binary Tree,
 * and Linked List DSA diagrams.
 */
export function DsaProperties({
  activeTool,
  selectedObject,
  onRunDsaAction,
}) {
  const [connectMode, setConnectMode] = useState(false)
  const [nodeLabelInput, setNodeLabelInput] = useState('')
  const [edgeWeightInput, setEdgeWeightInput] = useState('')

  const isDsaSelection =
    selectedObject?.type === 'dsa-node' || selectedObject?.type === 'dsa-edge'
  const kind = isDsaSelection
    ? selectedObject.diagramKind
    : activeTool === 'dsa-graph'
      ? 'graph'
      : activeTool === 'dsa-tree'
        ? 'tree'
        : 'linked-list'

  const heading =
    kind === 'graph'
      ? 'Graph Builder'
      : kind === 'tree'
        ? 'Binary Tree Builder'
        : 'Linked List Builder'

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          {heading}
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--color-text-muted)]">
          {kind}
        </span>
      </div>

      {/* Node Value Editor */}
      {selectedObject?.type === 'dsa-node' && (
        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-2.5">
          <span className="block text-[11px] font-medium text-[var(--color-text-secondary)]">
            Node Value ({selectedObject.nodeLabel})
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={nodeLabelInput}
              onChange={(e) => setNodeLabelInput(e.target.value)}
              placeholder={selectedObject.nodeLabel}
              aria-label="Node value"
              className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 font-mono text-xs text-[var(--color-text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                if (nodeLabelInput.trim()) {
                  onRunDsaAction?.('update-node-label', { label: nodeLabelInput })
                  setNodeLabelInput('')
                }
              }}
              className="rounded-[var(--radius-sm)] bg-[var(--color-accent-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
            >
              Set
            </button>
          </div>
        </div>
      )}

      {/* Edge Weight Editor */}
      {selectedObject?.type === 'dsa-edge' && (
        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-2.5">
          <span className="block text-[11px] font-medium text-[var(--color-text-secondary)]">
            Edge Weight
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={edgeWeightInput}
              onChange={(e) => setEdgeWeightInput(e.target.value)}
              placeholder={selectedObject.weight || 'e.g. 5'}
              aria-label="Edge weight"
              className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 font-mono text-xs text-[var(--color-text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                onRunDsaAction?.('update-edge-weight', {
                  weight: edgeWeightInput,
                  showWeight: true,
                })
                setEdgeWeightInput('')
              }}
              className="rounded-[var(--radius-sm)] bg-[var(--color-accent-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
            >
              Set
            </button>
          </div>
        </div>
      )}

      {/* Graph Controls */}
      {kind === 'graph' && (
        <div className="space-y-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              const next = !connectMode
              setConnectMode(next)
              onRunDsaAction?.('set-connect-mode', { enabled: next })
            }}
            className={[
              'flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border py-1.5 font-medium transition-colors',
              connectMode
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{connectMode ? 'Connecting Nodes (Click 2 Nodes)' : 'Connect Nodes'}</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onRunDsaAction?.('toggle-graph-directed', { directed: true })}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
            >
              Directed
            </button>
            <button
              type="button"
              onClick={() => onRunDsaAction?.('toggle-graph-directed', { directed: false })}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
            >
              Undirected
            </button>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-[var(--color-text-muted)]">
              Graph Layout
            </span>
            <div className="grid grid-cols-3 gap-1">
              {[
                { id: 'circular', label: 'Circle' },
                { id: 'horizontal', label: 'Row' },
                { id: 'vertical', label: 'Column' },
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onRunDsaAction?.('apply-graph-layout', { layoutType: l.id })}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Binary Tree Controls */}
      {kind === 'tree' && (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={selectedObject?.type !== 'dsa-node'}
              onClick={() => onRunDsaAction?.('add-tree-child', { side: 'left' })}
              className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>Left Child</span>
            </button>
            <button
              type="button"
              disabled={selectedObject?.type !== 'dsa-node'}
              onClick={() => onRunDsaAction?.('add-tree-child', { side: 'right' })}
              className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Right Child</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!selectedObject?.diagramId}
              onClick={() =>
                onRunDsaAction?.('apply-tree-layout', { direction: 'vertical' })
              }
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              Auto Layout (V)
            </button>
            <button
              type="button"
              disabled={!selectedObject?.diagramId}
              onClick={() =>
                onRunDsaAction?.('apply-tree-layout', { direction: 'horizontal' })
              }
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              Horizontal
            </button>
          </div>
        </div>
      )}

      {/* Linked List Controls */}
      {kind === 'linked-list' && (
        <div className="space-y-2.5 text-xs">
          <button
            type="button"
            disabled={selectedObject?.type !== 'dsa-node'}
            onClick={() => onRunDsaAction?.('insert-list-node', {})}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Insert Node After</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!selectedObject?.diagramId}
              onClick={() =>
                onRunDsaAction?.('toggle-list-mode', { listMode: 'singly' })
              }
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              Singly Linked
            </button>
            <button
              type="button"
              disabled={!selectedObject?.diagramId}
              onClick={() =>
                onRunDsaAction?.('toggle-list-mode', { listMode: 'doubly' })
              }
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              Doubly Linked
            </button>
          </div>

          <button
            type="button"
            disabled={!selectedObject?.diagramId}
            onClick={() => onRunDsaAction?.('apply-list-layout', {})}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
          >
            <List className="h-3.5 w-3.5" />
            <span>Auto Horizontal Layout</span>
          </button>
        </div>
      )}

      {/* Select & Duplicate Entire Diagram */}
      {selectedObject?.diagramId && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onRunDsaAction?.('select-diagram', {})}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            <span>Select Entire Diagram</span>
          </button>
          <button
            type="button"
            onClick={() => onRunDsaAction?.('duplicate-diagram', {})}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
          >
            <CopyPlus className="h-3.5 w-3.5" />
            <span>Duplicate Diagram</span>
          </button>
        </div>
      )}
    </section>
  )
}
