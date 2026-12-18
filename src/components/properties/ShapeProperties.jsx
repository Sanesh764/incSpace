import { SHAPE_TOOL_LABELS } from '../../canvas/tools/shapeBuilder.js'
import { ColorControl } from './ColorControl.jsx'

/**
 * Stroke and fill properties panel for Rectangle, Circle, Triangle, Line, and Arrow.
 */
export function ShapeProperties({
  activeTool,
  shapeSettings,
  recentColors,
  onShapeSettingsChange,
}) {
  const toolLabel = SHAPE_TOOL_LABELS[activeTool] ?? 'Shape'
  const supportsFill = activeTool !== 'line' && activeTool !== 'arrow'

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          {toolLabel} Settings
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          {toolLabel}
        </span>
      </div>

      {/* Stroke Color */}
      <ColorControl
        label="Stroke Color"
        color={shapeSettings.strokeColor}
        recentColors={recentColors}
        onChange={(strokeColor) => onShapeSettingsChange({ strokeColor })}
      />

      {/* Stroke Thickness (1px - 40px) */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label
            htmlFor="shape-stroke-width"
            className="font-medium text-[var(--color-text-secondary)]"
          >
            Stroke Width
          </label>
          <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
            {shapeSettings.strokeWidth} px
          </span>
        </div>
        <input
          id="shape-stroke-width"
          type="range"
          min="1"
          max="40"
          value={shapeSettings.strokeWidth}
          onChange={(e) =>
            onShapeSettingsChange({ strokeWidth: Number(e.target.value) })
          }
          className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
        />
      </div>

      {/* Stroke Opacity (10% - 100%) */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label
            htmlFor="shape-stroke-opacity"
            className="font-medium text-[var(--color-text-secondary)]"
          >
            Stroke Opacity
          </label>
          <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
            {shapeSettings.strokeOpacity}%
          </span>
        </div>
        <input
          id="shape-stroke-opacity"
          type="range"
          min="10"
          max="100"
          step="5"
          value={shapeSettings.strokeOpacity}
          onChange={(e) =>
            onShapeSettingsChange({ strokeOpacity: Number(e.target.value) })
          }
          className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
        />
      </div>

      {/* Fill settings for closed shapes */}
      {supportsFill && (
        <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="shape-fill-toggle"
              className="text-xs font-medium text-[var(--color-text-secondary)]"
            >
              Fill Shape
            </label>
            <input
              id="shape-fill-toggle"
              type="checkbox"
              checked={shapeSettings.fillEnabled}
              onChange={(e) =>
                onShapeSettingsChange({ fillEnabled: e.target.checked })
              }
              className="h-4 w-4 cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>

          {shapeSettings.fillEnabled && (
            <>
              <ColorControl
                label="Fill Color"
                color={shapeSettings.fillColor}
                onChange={(fillColor) => onShapeSettingsChange({ fillColor })}
                compact
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="shape-fill-opacity"
                    className="font-medium text-[var(--color-text-secondary)]"
                  >
                    Fill Opacity
                  </label>
                  <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                    {shapeSettings.fillOpacity}%
                  </span>
                </div>
                <input
                  id="shape-fill-opacity"
                  type="range"
                  min="10"
                  max="100"
                  step="5"
                  value={shapeSettings.fillOpacity}
                  onChange={(e) =>
                    onShapeSettingsChange({
                      fillOpacity: Number(e.target.value),
                    })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                />
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
