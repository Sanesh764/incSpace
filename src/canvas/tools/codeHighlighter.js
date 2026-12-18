let hljsPromise = null

const CODE_THEMES = {
  dark: {
    background: '#1B2028',
    headerBg: '#14181F',
    border: '#343B46',
    text: '#E6EDF3',
    lineNumber: '#6E7681',
    badgeBg: '#262C36',
    badgeText: '#71D6A3',
    tokens: {
      keyword: '#FF7B72',
      built_in: '#79C0FF',
      type: '#FFA657',
      literal: '#79C0FF',
      number: '#79C0FF',
      string: '#A5D6FF',
      regexp: '#A5D6FF',
      comment: '#8B949E',
      meta: '#D2A8FF',
      'title.function': '#D2A8FF',
      'title.class': '#FFA657',
      function: '#D2A8FF',
      operator: '#FF7B72',
      variable: '#E6EDF3',
      params: '#E6EDF3',
      property: '#79C0FF',
    },
  },
  light: {
    background: '#F6F8FA',
    headerBg: '#EAECEF',
    border: '#D0D7DE',
    text: '#1F2328',
    lineNumber: '#6E7781',
    badgeBg: '#FFFFFF',
    badgeText: '#0F766E',
    tokens: {
      keyword: '#CF222E',
      built_in: '#0550AE',
      type: '#953800',
      literal: '#0550AE',
      number: '#0550AE',
      string: '#0A3069',
      regexp: '#0A3069',
      comment: '#6E7781',
      meta: '#8250DF',
      'title.function': '#8250DF',
      'title.class': '#953800',
      function: '#8250DF',
      operator: '#CF222E',
      variable: '#1F2328',
      params: '#1F2328',
      property: '#0550AE',
    },
  },
}

export const CODE_LANGUAGES = [
  { id: 'cpp', label: 'C++' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
]

export function getCodeThemePalette(themeName = 'dark') {
  return CODE_THEMES[themeName] ?? CODE_THEMES.dark
}

export async function getHighlighter() {
  if (!hljsPromise) {
    hljsPromise = Promise.all([
      import('highlight.js/lib/core'),
      import('highlight.js/lib/languages/cpp'),
      import('highlight.js/lib/languages/javascript'),
      import('highlight.js/lib/languages/python'),
    ]).then(([coreMod, cppMod, jsMod, pyMod]) => {
      const hljs = coreMod.default ?? coreMod
      hljs.registerLanguage('cpp', cppMod.default ?? cppMod)
      hljs.registerLanguage('javascript', jsMod.default ?? jsMod)
      hljs.registerLanguage('python', pyMod.default ?? pyMod)
      return hljs
    })
  }
  return hljsPromise
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function resolveClassColor(className, palette) {
  if (!className) {
    return palette.text
  }
  const clean = className.replace(/hljs-/g, '').trim()
  if (palette.tokens[clean]) {
    return palette.tokens[clean]
  }
  const parts = clean.split(/\s+/)
  for (const part of parts) {
    if (palette.tokens[part]) {
      return palette.tokens[part]
    }
    const base = part.split('.')[0]
    if (palette.tokens[base]) {
      return palette.tokens[base]
    }
  }
  return palette.text
}

/**
 * Parses highlight.js HTML output into per-line colored text spans while
 * preserving every space, tab, blank line, and Unicode character verbatim.
 */
export function parseHighlightedHtmlToLines(html, palette) {
  const lines = [[]]
  const colorStack = [palette.text]
  const tokenRegex = /(<span\s+class="([^"]*)">|<\/span>|[^<]+)/g

  let match
  while ((match = tokenRegex.exec(html)) !== null) {
    const token = match[0]
    if (token.startsWith('<span')) {
      const cls = match[2] || ''
      colorStack.push(resolveClassColor(cls, palette))
    } else if (token === '</span>') {
      if (colorStack.length > 1) {
        colorStack.pop()
      }
    } else {
      const decoded = decodeHtmlEntities(token)
      const currentColor = colorStack[colorStack.length - 1]
      const segments = decoded.split('\n')
      for (let i = 0; i < segments.length; i += 1) {
        if (i > 0) {
          lines.push([])
        }
        if (segments[i].length > 0) {
          lines[lines.length - 1].push({
            text: segments[i],
            color: currentColor,
          })
        }
      }
    }
  }

  return lines
}

/**
 * Lazily highlights source code for C++, JavaScript, or Python and returns
 * per-line colored spans plus raw highlighted HTML for modal preview.
 */
export async function highlightCode(
  code = '',
  language = 'javascript',
  themeName = 'dark',
) {
  const safeCode = typeof code === 'string' ? code : String(code ?? '')
  const safeLang = ['cpp', 'javascript', 'python'].includes(language)
    ? language
    : 'javascript'
  const palette = getCodeThemePalette(themeName)
  const hljs = await getHighlighter()
  const { value: html } = hljs.highlight(safeCode, {
    language: safeLang,
    ignoreIllegals: true,
  })
  const lines = parseHighlightedHtmlToLines(html, palette)
  return { html, lines, palette }
}
