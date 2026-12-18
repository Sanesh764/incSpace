import { useEffect, useRef, useState } from 'react'
import { LASER_IDLE_TIMEOUT_MS } from '../../utils/presentationHelper.js'

/**
 * Temporary non-persistent laser pointer spotlight overlay for Presentation Mode.
 * Never creates Fabric objects, never marks the board dirty, and disappears when idle.
 */
export function LaserPointerOverlay({ active }) {
  const containerRef = useRef(null)
  const idleTimerRef = useRef(null)
  const [pos, setPos] = useState(null)

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current)
      }
    }
  }, [])

  if (!active) {
    return null
  }

  function handlePointerMove(event) {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setPos({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    })

    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current)
    }
    idleTimerRef.current = window.setTimeout(() => {
      setPos(null)
    }, LASER_IDLE_TIMEOUT_MS)
  }

  function handlePointerLeave() {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current)
    }
    setPos(null)
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Laser pointer active"
      className="absolute inset-0 z-40 cursor-none touch-none"
    >
      {pos && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
        >
          <span className="block h-5 w-5 rounded-full bg-red-500/35 blur-[2px]" />
          <span className="absolute top-1/2 left-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 shadow-[0_0_10px_3px_rgba(239,68,68,0.85)] ring-1 ring-white" />
        </div>
      )}
    </div>
  )
}
