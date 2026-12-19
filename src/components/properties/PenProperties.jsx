import { Suspense, lazy, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import {
  DRAWING_TOOL_DEFAULTS,
  HIGHLIGHTER_PRESETS,
} from '../../canvas/tools/brushPresets.js'
import {
  BARREL_BUTTON_ACTIONS,
  DEFAULT_STYLUS_SETTINGS,
  PRESSURE_CURVES,
} from '../../canvas/tools/stylusHelper.js'
import { ColorControl } from './ColorControl.jsx'

const StylusCalibrationModal = lazy(() =>
  import('./StylusCalibrationModal.jsx').then((m) => ({
    default: m.StylusCalibrationModal,
  })),
)

/**
 * Functional stroke properties panel for Pen, Pencil, and Highlighter.
 */
export function PenProperties({
  activeTool,
  color,
  thickness,
  opacity,
  recentColors,
  onColorChange,
  onThicknessChange,
  onOpacityChange,
  stylusSettings = DEFAULT_STYLUS_SETTINGS,
  stylusTelemetry = null,
  onStylusSettingsChange,
  shapeAssistEnabled = false,
  onToggleShapeAssist,
}) {
  const [isStylusOpen, setIsStylusOpen] = useState(false)
  const [isCalibrationOpen, setIsCalibrationOpen] = useState(false)
  const toolConfig = activeTool ? DRAWING_TOOL_DEFAULTS[activeTool] : null
  const isDisabled = !toolConfig
  const isPenDetected = stylusTelemetry?.pointerType === 'pen'
  const hasPressure = Boolean(stylusTelemetry?.hasPressure)

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          {toolConfig ? `${toolConfig.label} Settings` : 'Stroke Settings'}
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          {toolConfig ? toolConfig.label : 'Off'}
        </span>
      </div>

      {isDisabled ? (
        <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-4 text-center text-xs text-[var(--color-text-muted)]">
          Select a drawing or shape tool to customize properties.
        </p>
      ) : (
        <>
          {activeTool === 'highlighter' && (
            <div>
              <span className="mb-2 block text-xs font-medium text-[var(--color-text-secondary)]">
                Highlighter Presets
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {HIGHLIGHTER_PRESETS.map((preset) => {
                  const active = color === preset.value
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => onColorChange(preset.value)}
                      title={preset.name}
                      aria-label={`Highlighter ${preset.name}`}
                      aria-pressed={active}
                      className={[
                        'h-6 w-6 rounded-full border transition-transform',
                        active
                          ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                          : 'border-[var(--color-border-strong)] hover:scale-105',
                      ].join(' ')}
                      style={{ backgroundColor: preset.value }}
                    />
                  )
                })}
              </div>
            </div>
          )}

          <ColorControl
            label="Color"
            color={color}
            recentColors={recentColors}
            onChange={onColorChange}
          />

          {/* Thickness slider (1px - 40px) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="pen-thickness"
                className="font-medium text-[var(--color-text-secondary)]"
              >
                Thickness
              </label>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {thickness} px
              </span>
            </div>
            <input
              id="pen-thickness"
              type="range"
              min="1"
              max="40"
              value={thickness}
              onChange={(e) => onThicknessChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>

          {/* Opacity slider (10% - 100%) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="pen-opacity"
                className="font-medium text-[var(--color-text-secondary)]"
              >
                Opacity
              </label>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {opacity}%
              </span>
            </div>
            <input
              id="pen-opacity"
              type="range"
              min="10"
              max="100"
              step="5"
              value={opacity}
              onChange={(e) => onOpacityChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>

          {onToggleShapeAssist && (
            <label className="flex cursor-pointer items-center justify-between border-t border-[var(--color-border-subtle)] pt-3 text-xs">
              <div>
                <span className="block font-medium text-[var(--color-text-secondary)]">
                  Smart Shape Assist
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  Draw &amp; hold to snap lines/shapes
                </span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(shapeAssistEnabled)}
                onChange={(e) => onToggleShapeAssist(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer accent-[var(--color-accent-primary)]"
              />
            </label>
          )}

          {/* Collapsible Stylus & Tablet Settings */}
          {onStylusSettingsChange && (
            <div className="border-t border-[var(--color-border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setIsStylusOpen((v) => !v)}
                aria-expanded={isStylusOpen}
                className="flex w-full items-center justify-between text-left text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase hover:text-[var(--color-text-primary)]"
              >
                <span>Stylus Settings</span>
                {isStylusOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {isStylusOpen && (
                <div className="mt-3 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                      {isPenDetected ? 'Pen Input' : 'Mouse Input'}
                    </span>
                    <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]">
                      {hasPressure ? 'Pressure Available' : 'Pressure Unavailable'}
                    </span>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between">
                    <span className="font-medium text-[var(--color-text-secondary)]">
                      Pressure Sensitivity
                    </span>
                    <input
                      type="checkbox"
                      checked={stylusSettings.pressureEnabled}
                      onChange={(e) =>
                        onStylusSettingsChange({ pressureEnabled: e.target.checked })
                      }
                      className="h-3.5 w-3.5 cursor-pointer accent-[var(--color-accent-primary)]"
                    />
                  </label>

                  <div>
                    <span className="mb-1.5 block font-medium text-[var(--color-text-secondary)]">
                      Pressure Response
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: PRESSURE_CURVES.SOFT, label: 'Soft' },
                        { id: PRESSURE_CURVES.NATURAL, label: 'Natural' },
                        { id: PRESSURE_CURVES.FIRM, label: 'Firm' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onStylusSettingsChange({ pressureCurve: opt.id })
                          }
                          className={[
                            'rounded-[var(--radius-sm)] border py-1 text-[11px] font-medium transition-colors',
                            stylusSettings.pressureCurve === opt.id
                              ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                              : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                          ].join(' ')}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--color-text-secondary)]">
                        Min / Max Width
                      </span>
                      <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                        {stylusSettings.minWidth}–{stylusSettings.maxWidth} px
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="range"
                        aria-label="Minimum stylus width"
                        min="0.5"
                        max="10"
                        step="0.5"
                        value={stylusSettings.minWidth}
                        onChange={(e) =>
                          onStylusSettingsChange({ minWidth: Number(e.target.value) })
                        }
                        className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                      />
                      <input
                        type="range"
                        aria-label="Maximum stylus width"
                        min="2"
                        max="36"
                        step="1"
                        value={stylusSettings.maxWidth}
                        onChange={(e) =>
                          onStylusSettingsChange({ maxWidth: Number(e.target.value) })
                        }
                        className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--color-text-secondary)]">
                        Stroke Smoothing
                      </span>
                      <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                        {Math.round(stylusSettings.smoothing * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Stroke smoothing"
                      min="0"
                      max="1"
                      step="0.05"
                      value={stylusSettings.smoothing}
                      onChange={(e) =>
                        onStylusSettingsChange({ smoothing: Number(e.target.value) })
                      }
                      className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="barrel-button-action"
                      className="mb-1 block font-medium text-[var(--color-text-secondary)]"
                    >
                      Barrel Button
                    </label>
                    <select
                      id="barrel-button-action"
                      value={stylusSettings.barrelButtonAction}
                      onChange={(e) =>
                        onStylusSettingsChange({ barrelButtonAction: e.target.value })
                      }
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1 text-xs text-[var(--color-text-primary)]"
                    >
                      <option value={BARREL_BUTTON_ACTIONS.NONE}>Disabled</option>
                      <option value={BARREL_BUTTON_ACTIONS.ERASER}>Hold for Eraser</option>
                      <option value={BARREL_BUTTON_ACTIONS.PAN}>Hold for Pan</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCalibrationOpen(true)}
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
                  >
                    Test &amp; Calibrate Stylus
                  </button>
                </div>
              )}
            </div>
          )}

          {isCalibrationOpen && onStylusSettingsChange && (
            <Suspense fallback={null}>
              <StylusCalibrationModal
                stylusSettings={stylusSettings}
                baseThickness={thickness}
                onStylusSettingsChange={onStylusSettingsChange}
                onClose={() => setIsCalibrationOpen(false)}
              />
            </Suspense>
          )}
        </>
      )}
    </section>
  )
}
