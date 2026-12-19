# InkSpace V1

Local-first digital notebook, infinite whiteboard, PDF annotation workspace, and classroom presentation application built with React, JavaScript (ES6+), Vite, Tailwind CSS, Fabric.js, Dexie (IndexedDB), PDF.js, pdf-lib, highlight.js, and fflate.

Works completely offline in the browser with no login, no backend, and no cloud account required.

## Implemented Features

### Four Independent Board Types
- **A4 Notebook**: Multi-page A4 (Portrait & Landscape) with Plain, Lined, Grid, and Dotted backgrounds.
- **Full Screen Pages**: Multi-page finite writing surfaces sized to the editor workspace.
- **Infinite Canvas**: Unbounded 2D workspace with cursor-centered zoom (10%–400%), Pan tool, `Space + Drag`, and Fit to Content.
- **PDF Workspace**: Local PDF import (up to 100 MB / 300 pages), **Read & Select** text layer with search & copy, **Annotate** layer (pen, highlighter, shapes, code blocks, DSA diagrams), and **Edit PDF** operations (insert text, replace text, redaction).

### Drawing, Teaching & Diagram Tools
- **Writing & Drawing**: Pen, Pencil, Highlighter, partial-stroke Eraser (`@erase2d/fabric`), Rectangle, Circle, Triangle, Line, Arrow, Textbox, Sticky Notes, and Colored Blocks.
- **Graphics Tablet & Stylus**: W3C Pointer Events (`pointerType === 'pen'`) pressure sensitivity (Soft / Natural / Firm curves), `getCoalescedEvents()` smoothing, active-pen palm rejection, optional tilt/barrel-button support, and isolated calibration pad. *(Physical tablet behavior depends on OS/browser driver support.)*
- **Code Block Tool**: Syntax-highlighted blocks for **C++**, **JavaScript**, and **Python** (lazy-loaded `highlight.js`), preserving tabs, blank lines, and indentation, with double-click editing and Copy Code.
- **Interactive DSA Diagram Builders**: **Graph Builder** (directed/undirected, edge weights, layouts), **Binary Tree Builder** (left/right child enforcement, auto-layout), and **Linked List Builder** (singly/doubly, insert/delete relinking) with live edge-to-node synchronization.
- **Advanced Selection & Alignment**: Freeform Lasso, `Shift+Click` and marquee multi-selection, `Ctrl+A`, Group (`Ctrl+G`) / Ungroup (`Ctrl+Shift+G`), Select Entire Diagram, Align & Distribute, Snap to Grid, and Smart Alignment Guides.
- **Classroom Presentation Mode**: Browser Fullscreen API (with CSS immersive fallback), draggable floating dock, Laser Pointer spotlight, Blackboard / Deep Green backdrops, and integrated Pages & Undo/Redo controls.

### Persistence, Backup & Export
- **Manual Save & IndexedDB**: Explicit Save (`Ctrl/Cmd+S` or Save button) backed by Dexie atomic transactions and `QuotaExceededError` protection.
- **Undo & Redo**: Per-page canvas history + chronological page-structure history (Add, Delete, Duplicate, Rename, Reorder) for Notebook & Full Screen boards.
- **Backup & Restore (`.zip`)**: Export All, Selected, or Single boards (preserving PDF Blobs, images, Code Blocks, and DSA relationships) with manifest checksums, restore preview, and conflict-safe restoration.
- **Exports**: Multi-page Notebook PDF, PNG, SVG, and Annotated PDF (with flattened redactions/replacements).

## Known Limitations & Hardware Dependencies
- **Session-scoped Undo/Redo**: History lives in memory for the current editing session; refreshing a board starts a new history session from the last saved IndexedDB state.
- **Hardware-dependent Stylus Features**: Pressure sensitivity, tilt, barrel buttons, and palm rejection depend on browser Pointer Events forwarded by your OS/tablet driver (e.g., Windows Ink).
- **Local Storage Limits**: All boards and PDFs are stored in browser IndexedDB and subject to browser origin storage quotas. Use **Backup & Restore** to archive important boards externally.

## Development & Build Commands

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Run linter
npm run lint

# Run automated unit and integration test suite
npm test

# Build production bundle (outputs to dist/)
npm run build
```

## AWS Amplify Deployment
InkSpace is a static client-side SPA (`dist/`). The included `amplify.yml` builds with `npm ci` and `npm run build` and serves `dist/`. Ensure your Amplify rewrite rule routes `</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|mjs|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>` to `/index.html` (`200`) if custom subpaths are used.
