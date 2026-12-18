import { useEffect, useState } from 'react'
import { Dashboard } from './components/dashboard/Dashboard.jsx'
import { Editor } from './components/editor/Editor.jsx'
import { applyTheme, getInitialTheme } from './utils/theme.js'

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme)
  const [activeBoardData, setActiveBoardData] = useState(null)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  if (activeBoardData) {
    return (
      <Editor
        key={activeBoardData.board.id}
        initialBoardData={activeBoardData}
        theme={theme}
        onThemeChange={setTheme}
        onBack={() => setActiveBoardData(null)}
      />
    )
  }

  return (
    <Dashboard
      theme={theme}
      onThemeChange={setTheme}
      onOpenBoardData={(data) => setActiveBoardData(data)}
    />
  )
}
