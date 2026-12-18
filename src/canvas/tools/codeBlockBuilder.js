import { FabricText, Group, Rect, Textbox } from 'fabric'
import { getCodeThemePalette, highlightCode } from './codeHighlighter.js'

export const DEFAULT_CODE_BLOCK_SETTINGS = {
  language: 'cpp',
  fontSize: 14,
  lineHeight: 1.45,
  padding: 16,
  wordWrap: false,
  codeTheme: 'dark',
}

const LANGUAGE_LABELS = {
  cpp: 'C++',
  javascript: 'JavaScript',
  python: 'Python',
}

function expandTabsForDisplay(lineText) {
  return lineText.replace(/\t/g, '  ')
}

function buildFabricTextboxStyles(highlightedLines) {
  const styles = {}
  for (let lineIdx = 0; lineIdx < highlightedLines.length; lineIdx += 1) {
    const spans = highlightedLines[lineIdx]
    const lineStyle = {}
    let charIdx = 0
    for (const span of spans) {
      const display = expandTabsForDisplay(span.text)
      for (let k = 0; k < display.length; k += 1) {
        lineStyle[charIdx] = { fill: span.color }
        charIdx += 1
      }
    }
    if (Object.keys(lineStyle).length > 0) {
      styles[lineIdx] = lineStyle
    }
  }
  return styles
}

/**
 * Creates a selectable, editable, syntax-highlighted Fabric.js Code Block Group.
 * Stores exact raw code & formatting metadata on the Group for roundtrip editing and persistence.
 */
export async function createCodeBlockObject({
  code,
  language = DEFAULT_CODE_BLOCK_SETTINGS.language,
  fontSize = DEFAULT_CODE_BLOCK_SETTINGS.fontSize,
  lineHeight = DEFAULT_CODE_BLOCK_SETTINGS.lineHeight,
  padding = DEFAULT_CODE_BLOCK_SETTINGS.padding,
  wordWrap = DEFAULT_CODE_BLOCK_SETTINGS.wordWrap,
  codeTheme = DEFAULT_CODE_BLOCK_SETTINGS.codeTheme,
  left = 80,
  top = 80,
  maxWidth = 680,
} = {}) {
  const rawCode = typeof code === 'string' ? code : ''
  const safeFontSize = Math.max(10, Math.min(28, Number(fontSize) || 14))
  const safeLineHeight = Math.max(1.1, Math.min(2.2, Number(lineHeight) || 1.45))
  const safePadding = Math.max(8, Math.min(36, Number(padding) || 16))
  const palette = getCodeThemePalette(codeTheme)

  const { lines } = await highlightCode(rawCode, language, codeTheme)
  const rawLines = rawCode.split('\n')
  const displayLines = rawLines.map(expandTabsForDisplay)
  const displayCode = displayLines.join('\n')
  const styles = buildFabricTextboxStyles(lines)

  const charWidth = safeFontSize * 0.62
  const longestLineChars = displayLines.reduce(
    (max, l) => Math.max(max, l.length),
    12,
  )
  const gutterWidth = Math.max(24, String(rawLines.length).length * charWidth + 10)
  const headerHeight = 30

  const naturalCodeWidth = Math.ceil(longestLineChars * charWidth + 16)
  const codeAreaWidth = wordWrap
    ? Math.max(220, Math.min(maxWidth - safePadding * 2 - gutterWidth, naturalCodeWidth))
    : Math.max(220, Math.min(Math.max(maxWidth, naturalCodeWidth), naturalCodeWidth))

  const lineNumberText = rawLines.map((_, idx) => String(idx + 1)).join('\n')
  const lineNumbersObj = new FabricText(lineNumberText, {
    left: safePadding,
    top: headerHeight + safePadding,
    originX: 'left',
    originY: 'top',
    fontSize: safeFontSize,
    lineHeight: safeLineHeight,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fill: palette.lineNumber,
    textAlign: 'right',
    selectable: false,
    evented: false,
  })

  const codeObj = new Textbox(displayCode || ' ', {
    left: safePadding + gutterWidth + 8,
    top: headerHeight + safePadding,
    originX: 'left',
    originY: 'top',
    width: codeAreaWidth,
    fontSize: safeFontSize,
    lineHeight: safeLineHeight,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fill: palette.text,
    styles,
    splitByGrapheme: wordWrap,
    selectable: false,
    evented: false,
  })

  const contentHeight = Math.max(
    safeFontSize * safeLineHeight,
    codeObj.height || rawLines.length * safeFontSize * safeLineHeight,
  )
  const totalWidth = Math.ceil(
    safePadding * 2 + gutterWidth + 8 + Math.max(codeAreaWidth, codeObj.width || 0),
  )
  const totalHeight = Math.ceil(headerHeight + safePadding * 2 + contentHeight)

  const containerRect = new Rect({
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    width: totalWidth,
    height: totalHeight,
    rx: 10,
    ry: 10,
    fill: palette.background,
    stroke: palette.border,
    strokeWidth: 1.5,
    selectable: false,
    evented: false,
  })

  const headerRect = new Rect({
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    width: totalWidth,
    height: headerHeight,
    rx: 10,
    ry: 10,
    fill: palette.headerBg,
    stroke: palette.border,
    strokeWidth: 1,
    selectable: false,
    evented: false,
  })

  const langLabel = new FabricText(LANGUAGE_LABELS[language] ?? language, {
    left: safePadding,
    top: 8,
    originX: 'left',
    originY: 'top',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
    fill: palette.badgeText,
    selectable: false,
    evented: false,
  })

  const group = new Group(
    [containerRect, headerRect, langLabel, lineNumbersObj, codeObj],
    {
      left,
      top,
      selectable: true,
      evented: true,
      erasable: false,
      lockScalingFlip: true,
      inkspaceType: 'code-block',
      code: rawCode,
      language,
      fontSize: safeFontSize,
      lineHeight: safeLineHeight,
      padding: safePadding,
      wordWrap: Boolean(wordWrap),
      codeTheme,
    },
  )

  group.setCoords?.()
  return group
}
