import { useEffect, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import {
  CODE_LANGUAGES,
  getCodeThemePalette,
  highlightCode,
} from '../../canvas/tools/codeHighlighter.js'
import { DEFAULT_CODE_BLOCK_SETTINGS } from '../../canvas/tools/codeBlockBuilder.js'

const SAMPLE_CODE = {
  cpp: `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint binarySearch(const vector<int>& arr, int target) {\n  int lo = 0, hi = (int)arr.size() - 1;\n  while (lo <= hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (arr[mid] == target) return mid;\n    if (arr[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}`,
  javascript: `function mergeSort(arr) {\n  if (arr.length <= 1) return arr;\n  const mid = Math.floor(arr.length / 2);\n  const left = mergeSort(arr.slice(0, mid));\n  const right = mergeSort(arr.slice(mid));\n  return merge(left, right);\n}`,
  python: `def dfs(node, visited):\n    if node in visited:\n        return\n    visited.add(node)\n    for nxt in graph[node]:\n        dfs(nxt, visited)`,
}

/**
 * Interactive Code Block editor dialog supporting C++, JavaScript, and Python
 * with live syntax-highlighted preview and full indentation/newline preservation.
 */
export function CodeBlockModal({
  initialData = null,
  onSave,
  onClose,
}) {
  const isEditingExisting = Boolean(initialData?.isEditing)
  const [language, setLanguage] = useState(
    initialData?.language ?? DEFAULT_CODE_BLOCK_SETTINGS.language,
  )
  const [code, setCode] = useState(
    initialData?.code ?? SAMPLE_CODE[initialData?.language ?? 'cpp'],
  )
  const [fontSize, setFontSize] = useState(
    initialData?.fontSize ?? DEFAULT_CODE_BLOCK_SETTINGS.fontSize,
  )
  const [lineHeight, setLineHeight] = useState(
    initialData?.lineHeight ?? DEFAULT_CODE_BLOCK_SETTINGS.lineHeight,
  )
  const [padding, setPadding] = useState(
    initialData?.padding ?? DEFAULT_CODE_BLOCK_SETTINGS.padding,
  )
  const [wordWrap, setWordWrap] = useState(
    initialData?.wordWrap ?? DEFAULT_CODE_BLOCK_SETTINGS.wordWrap,
  )
  const [codeTheme, setCodeTheme] = useState(
    initialData?.codeTheme ?? DEFAULT_CODE_BLOCK_SETTINGS.codeTheme,
  )
  const [previewLines, setPreviewLines] = useState([])
  const [copied, setCopied] = useState(false)

  const palette = getCodeThemePalette(codeTheme)

  useEffect(() => {
    let active = true
    highlightCode(code, language, codeTheme).then(({ lines }) => {
      if (active) {
        setPreviewLines(lines)
      }
    })
    return () => {
      active = false
    }
  }, [code, language, codeTheme])

  function handleTabKey(event) {
    if (event.key !== 'Tab') {
      return
    }
    event.preventDefault()
    const el = event.currentTarget
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = `${code.slice(0, start)}  ${code.slice(end)}`
    setCode(next)
    window.requestAnimationFrame(() => {
      el.selectionStart = start + 2
      el.selectionEnd = start + 2
    })
  }

  function handleCopyCode() {
    navigator.clipboard?.writeText?.(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  const rawLines = code.split('\n')

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Code Block Editor"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] shadow-[var(--shadow-md)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              {isEditingExisting ? 'Edit Code Block' : 'Insert Code Block'}
            </h2>
            <select
              aria-label="Programming language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-primary)]"
            >
              {CODE_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Code block theme"
              value={codeTheme}
              onChange={(e) => setCodeTheme(e.target.value)}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1 text-xs text-[var(--color-text-secondary)]"
            >
              <option value="dark">Dark Block</option>
              <option value="light">Light Block</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close code editor"
              className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Formatting Controls */}
        <div className="flex flex-wrap items-center gap-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-4 py-2 text-xs text-[var(--color-text-secondary)]">
          <label className="flex items-center gap-1.5">
            <span>Font Size</span>
            <input
              type="number"
              min="10"
              max="28"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value) || 14)}
              className="w-14 rounded border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Line Height</span>
            <input
              type="number"
              min="1.1"
              max="2.2"
              step="0.05"
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value) || 1.45)}
              className="w-16 rounded border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Padding</span>
            <input
              type="number"
              min="8"
              max="36"
              value={padding}
              onChange={(e) => setPadding(Number(e.target.value) || 16)}
              className="w-14 rounded border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={wordWrap}
              onChange={(e) => setWordWrap(e.target.checked)}
              className="accent-[var(--color-accent-primary)]"
            />
            <span>Word Wrap</span>
          </label>
        </div>

        {/* Editor + Live Syntax Preview */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-4 md:grid-cols-2">
          <div className="flex min-h-[260px] flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[#14181F]">
            <div className="border-b border-[#2A313C] px-3 py-1.5 text-[11px] font-medium text-[#8B949E]">
              Source Code
            </div>
            <textarea
              aria-label="Code source input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleTabKey}
              spellCheck={false}
              className="flex-1 resize-none bg-transparent p-3 font-mono text-[13px] leading-relaxed text-[#E6EDF3] outline-none"
              style={{ tabSize: 2 }}
            />
          </div>

          <div
            className="flex min-h-[260px] flex-col overflow-hidden rounded-[var(--radius-md)] border"
            style={{
              backgroundColor: palette.background,
              borderColor: palette.border,
            }}
          >
            <div
              className="flex items-center justify-between border-b px-3 py-1.5 text-[11px] font-medium"
              style={{
                backgroundColor: palette.headerBg,
                borderColor: palette.border,
                color: palette.badgeText,
              }}
            >
              <span>Live Preview</span>
              <span>{CODE_LANGUAGES.find((l) => l.id === language)?.label}</span>
            </div>
            <div
              className="flex-1 overflow-auto font-mono"
              style={{
                padding: `${padding}px`,
                fontSize: `${fontSize}px`,
                lineHeight,
              }}
            >
              {rawLines.map((_, lineIdx) => {
                const spans = previewLines[lineIdx] ?? []
                return (
                  <div
                    key={lineIdx}
                    className={wordWrap ? 'flex whitespace-pre-wrap break-words' : 'flex whitespace-pre'}
                  >
                    <span
                      className="mr-3 inline-block w-7 shrink-0 select-none text-right"
                      style={{ color: palette.lineNumber }}
                    >
                      {lineIdx + 1}
                    </span>
                    <span className="flex-1">
                      {spans.length > 0 ? (
                        spans.map((span, sIdx) => (
                          <span key={sIdx} style={{ color: span.color }}>
                            {span.text}
                          </span>
                        ))
                      ) : (
                        <span>{' '}</span>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border-subtle)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                code,
                language,
                fontSize,
                lineHeight,
                padding,
                wordWrap,
                codeTheme,
              })
            }
            className="rounded-[var(--radius-md)] bg-[var(--color-accent-primary)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            {isEditingExisting ? 'Apply Changes' : 'Insert Code Block'}
          </button>
        </div>
      </div>
    </div>
  )
}
