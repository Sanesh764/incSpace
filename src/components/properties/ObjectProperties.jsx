import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Code2,
  Copy,
  CopyPlus,
  Group,
  MousePointer2,
  Scissors,
  Trash2,
  Ungroup,
} from 'lucide-react'
import { STICKY_NOTE_PRESETS } from '../../canvas/tools/annotationBuilder.js'
import { ColorControl } from './ColorControl.jsx'
import { TextFormatControls } from './TextProperties.jsx'

/**
 * Displays and edits properties of the currently selected canvas object, or an empty state.
 */
export function ObjectProperties({
  selectedObject,
  onDeleteSelected,
  onCopySelected,
  onCutSelected,
  onDuplicateSelected,
  onUpdateAppearance,
  onEditCodeBlock,
  onUpdateLibraryShape,
  onGroupSelected,
  onUngroupSelected,
  onAlignSelected,
  onApplyBulkOpacity,
}) {
  function updateShapeOrBlock(patch) {
    if (!selectedObject || !onUpdateAppearance) {
      return
    }
    if (selectedObject.type === 'colored-block') {
      onUpdateAppearance({
        fillEnabled: selectedObject.fillEnabled,
        fillColor: selectedObject.fillColor,
        fillOpacity: selectedObject.fillOpacity ?? 100,
        borderColor: selectedObject.strokeColor ?? '#94A3B8',
        borderWidth: selectedObject.strokeWidth ?? 0,
        ...patch,
      })
      return
    }
    onUpdateAppearance({
      strokeColor: selectedObject.strokeColor,
      strokeWidth: selectedObject.strokeWidth ?? 2,
      strokeOpacity: selectedObject.strokeOpacity ?? 100,
      fillEnabled: selectedObject.fillEnabled,
      fillColor: selectedObject.fillColor,
      fillOpacity: selectedObject.fillOpacity ?? 25,
      ...patch,
    })
  }

  function updateTextLike(patch) {
    if (!selectedObject || !onUpdateAppearance) {
      return
    }
    onUpdateAppearance({
      textColor: selectedObject.textColor,
      fontSize: selectedObject.fontSize,
      fontFamily: selectedObject.fontFamily,
      fontWeight: selectedObject.fontWeight,
      fontStyle: selectedObject.fontStyle,
      underline: selectedObject.underline,
      textAlign: selectedObject.textAlign,
      backgroundColor: selectedObject.backgroundColor,
      ...patch,
    })
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Selection
        </h3>
        {selectedObject && (
          <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--color-text-muted)]">
            {selectedObject.type}
          </span>
        )}
      </div>

      {selectedObject ? (
        <div className="space-y-3.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                Pos
              </span>
              <p className="font-mono text-[11px] text-[var(--color-text-primary)]">
                {selectedObject.left},{selectedObject.top}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                Size
              </span>
              <p className="font-mono text-[11px] text-[var(--color-text-primary)]">
                {selectedObject.width}×{selectedObject.height}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                Angle
              </span>
              <p className="font-mono text-[11px] text-[var(--color-text-primary)]">
                {selectedObject.angle}°
              </p>
            </div>
          </div>

          {selectedObject.isTextLike && (
            <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
              {selectedObject.type === 'sticky-note' && (
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Note Color
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STICKY_NOTE_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() =>
                          updateTextLike({ backgroundColor: preset.value })
                        }
                        title={preset.name}
                        aria-label={preset.name}
                        className="h-5 w-5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)]"
                        style={{ backgroundColor: preset.value }}
                      />
                    ))}
                  </div>
                  <ColorControl
                    label="Custom Note Color"
                    color={selectedObject.backgroundColor}
                    onChange={(backgroundColor) =>
                      updateTextLike({ backgroundColor })
                    }
                    compact
                  />
                </div>
              )}

              <TextFormatControls
                settings={selectedObject}
                onChange={updateTextLike}
                compact
              />
            </div>
          )}

          {!selectedObject.isTextLike &&
            selectedObject.strokeWidth !== null &&
            selectedObject.type !== 'colored-block' && (
              <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
                <ColorControl
                  label="Stroke Color"
                  color={selectedObject.strokeColor}
                  onChange={(strokeColor) =>
                    updateShapeOrBlock({ strokeColor })
                  }
                  compact
                />

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="selected-stroke-width"
                      className="font-medium text-[var(--color-text-secondary)]"
                    >
                      Stroke Width
                    </label>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                      {selectedObject.strokeWidth} px
                    </span>
                  </div>
                  <input
                    id="selected-stroke-width"
                    type="range"
                    min="1"
                    max="40"
                    value={selectedObject.strokeWidth}
                    onChange={(e) =>
                      updateShapeOrBlock({
                        strokeWidth: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label
                      htmlFor="selected-stroke-opacity"
                      className="font-medium text-[var(--color-text-secondary)]"
                    >
                      Stroke Opacity
                    </label>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                      {selectedObject.strokeOpacity}%
                    </span>
                  </div>
                  <input
                    id="selected-stroke-opacity"
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={selectedObject.strokeOpacity}
                    onChange={(e) =>
                      updateShapeOrBlock({
                        strokeOpacity: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                  />
                </div>
              </div>
            )}

          {selectedObject.supportsFill && (
            <div className="space-y-2.5 border-t border-[var(--color-border-subtle)] pt-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="selected-fill-toggle"
                  className="text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Fill
                </label>
                <input
                  id="selected-fill-toggle"
                  type="checkbox"
                  checked={selectedObject.fillEnabled}
                  onChange={(e) =>
                    updateShapeOrBlock({ fillEnabled: e.target.checked })
                  }
                  className="h-4 w-4 cursor-pointer accent-[var(--color-accent-primary)]"
                />
              </div>

              {selectedObject.fillEnabled && (
                <>
                  <ColorControl
                    label="Fill Color"
                    color={selectedObject.fillColor}
                    onChange={(fillColor) => updateShapeOrBlock({ fillColor })}
                    compact
                  />
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label
                        htmlFor="selected-fill-opacity"
                        className="font-medium text-[var(--color-text-secondary)]"
                      >
                        Fill Opacity
                      </label>
                      <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                        {selectedObject.fillOpacity}%
                      </span>
                    </div>
                    <input
                      id="selected-fill-opacity"
                      type="range"
                      min="10"
                      max="100"
                      step="5"
                      value={selectedObject.fillOpacity}
                      onChange={(e) =>
                        updateShapeOrBlock({
                          fillOpacity: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                    />
                  </div>
                </>
              )}

              {selectedObject.type === 'colored-block' && (
                <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="selected-block-border-width"
                      className="font-medium text-[var(--color-text-secondary)]"
                    >
                      Border Width
                    </label>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                      {selectedObject.strokeWidth ?? 0} px
                    </span>
                  </div>
                  <input
                    id="selected-block-border-width"
                    type="range"
                    min="0"
                    max="20"
                    value={selectedObject.strokeWidth ?? 0}
                    onChange={(e) =>
                      updateShapeOrBlock({
                        borderWidth: Number(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                  />
                  {(selectedObject.strokeWidth ?? 0) > 0 && (
                    <ColorControl
                      label="Border Color"
                      color={selectedObject.strokeColor ?? '#94A3B8'}
                      onChange={(borderColor) =>
                        updateShapeOrBlock({ borderColor })
                      }
                      compact
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {selectedObject.isMultiSelection && (
            <div className="space-y-2.5 border-t border-[var(--color-border-subtle)] pt-2.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-secondary)]">
                <span>Selected Items</span>
                <span className="font-mono">{selectedObject.count}</span>
              </div>

              {selectedObject.canGroup && (
                <button
                  type="button"
                  onClick={onGroupSelected}
                  title="Group (Ctrl+G)"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
                >
                  <Group className="h-3.5 w-3.5" />
                  <span>Group Selected (Ctrl+G)</span>
                </button>
              )}

              <div>
                <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                  Align &amp; Distribute
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'left', label: 'Align Left', icon: AlignStartVertical },
                    { id: 'center', label: 'Align Center', icon: AlignCenterVertical },
                    { id: 'right', label: 'Align Right', icon: AlignEndVertical },
                    { id: 'distribute-h', label: 'Distribute Horizontally', icon: AlignHorizontalDistributeCenter },
                    { id: 'top', label: 'Align Top', icon: AlignStartHorizontal },
                    { id: 'middle', label: 'Align Middle', icon: AlignCenterHorizontal },
                    { id: 'bottom', label: 'Align Bottom', icon: AlignEndHorizontal },
                    { id: 'distribute-v', label: 'Distribute Vertically', icon: AlignVerticalDistributeCenter },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => onAlignSelected?.(item.id)}
                        className="inline-flex h-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-[var(--color-text-muted)]">Bulk Opacity</span>
                  <span className="font-mono text-[var(--color-text-secondary)]">
                    {selectedObject.opacity ?? 100}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Bulk opacity"
                  min="10"
                  max="100"
                  step="5"
                  value={selectedObject.opacity ?? 100}
                  onChange={(e) => onApplyBulkOpacity?.(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                />
              </div>
            </div>
          )}

          {selectedObject.type === 'user-group' && selectedObject.canUngroup && (
            <button
              type="button"
              onClick={onUngroupSelected}
              title="Ungroup (Ctrl+Shift+G)"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
            >
              <Ungroup className="h-3.5 w-3.5" />
              <span>Ungroup (Ctrl+Shift+G)</span>
            </button>
          )}

          {(selectedObject.type === 'library-shape' ||
            selectedObject.type === 'uml-class' ||
            selectedObject.type === 'smart-connector') &&
            onUpdateLibraryShape && (
              <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-2.5 text-xs">
                {selectedObject.type === 'library-shape' && (
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                      Shape Label
                    </span>
                    <input
                      type="text"
                      value={selectedObject.shapeLabel ?? ''}
                      onChange={(e) =>
                        onUpdateLibraryShape({ shapeLabel: e.target.value })
                      }
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 text-xs text-[var(--color-text-primary)]"
                    />
                  </label>
                )}
                {selectedObject.type === 'uml-class' && (
                  <>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                        Class Name
                      </span>
                      <input
                        type="text"
                        value={selectedObject.umlClassName ?? ''}
                        onChange={(e) =>
                          onUpdateLibraryShape({ umlClassName: e.target.value })
                        }
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 text-xs text-[var(--color-text-primary)]"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                        Attributes
                      </span>
                      <textarea
                        rows={2}
                        value={selectedObject.umlAttributes ?? ''}
                        onChange={(e) =>
                          onUpdateLibraryShape({ umlAttributes: e.target.value })
                        }
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 font-mono text-[11px] text-[var(--color-text-primary)]"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                        Methods
                      </span>
                      <textarea
                        rows={2}
                        value={selectedObject.umlMethods ?? ''}
                        onChange={(e) =>
                          onUpdateLibraryShape({ umlMethods: e.target.value })
                        }
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 font-mono text-[11px] text-[var(--color-text-primary)]"
                      />
                    </label>
                  </>
                )}
                {selectedObject.type === 'smart-connector' && (
                  <>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[var(--color-text-muted)]">
                        Connector Label
                      </span>
                      <input
                        type="text"
                        value={selectedObject.connectorLabel ?? ''}
                        onChange={(e) =>
                          onUpdateLibraryShape({ connectorLabel: e.target.value })
                        }
                        placeholder="e.g. HTTP, 1:N, Yes"
                        className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1 text-xs text-[var(--color-text-primary)]"
                      />
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {['straight', 'elbow', 'curved'].map((styleId) => (
                        <button
                          key={styleId}
                          type="button"
                          onClick={() =>
                            onUpdateLibraryShape({ connectorStyle: styleId })
                          }
                          className={[
                            'rounded-[var(--radius-sm)] border py-1 text-[11px] capitalize',
                            selectedObject.connectorStyle === styleId
                              ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                              : 'border-[var(--color-border-default)] bg-[var(--color-surface-primary)] text-[var(--color-text-secondary)]',
                          ].join(' ')}
                        >
                          {styleId}
                        </button>
                      ))}
                    </div>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-[var(--color-text-secondary)]">Dashed Line</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedObject.dashed)}
                        onChange={(e) =>
                          onUpdateLibraryShape({ dashed: e.target.checked })
                        }
                        className="accent-[var(--color-accent-primary)]"
                      />
                    </label>
                  </>
                )}
              </div>
            )}

          {selectedObject.type === 'code-block' && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onEditCodeBlock?.(selectedObject)}
                className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Edit Code</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard?.writeText?.(selectedObject.code ?? '')
                }
                className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Code</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onCopySelected}
              title="Copy (Ctrl+C)"
              className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            >
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={onCutSelected}
              title="Cut (Ctrl+X)"
              className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            >
              <Scissors className="h-3 w-3" />
              <span>Cut</span>
            </button>
            <button
              type="button"
              onClick={onDuplicateSelected}
              title="Duplicate (Ctrl+D)"
              className="inline-flex items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            >
              <CopyPlus className="h-3 w-3" />
              <span>Dup</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onDeleteSelected}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Selected</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-4 py-6 text-center">
          <MousePointer2
            className="mb-2 h-4 w-4 text-[var(--color-text-muted)]"
            strokeWidth={1.8}
          />
          <p className="text-xs font-medium text-[var(--color-text-secondary)]">
            Nothing selected
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            Click an object on the canvas to move, resize, rotate, or edit it.
          </p>
        </div>
      )}
    </section>
  )
}
