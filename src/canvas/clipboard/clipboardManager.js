import { util } from 'fabric'
import {
  cloneClipboardData,
  computePastePosition,
  serializeSelectionForClipboard,
} from './clipboardHelpers.js'

/**
 * Creates an internal session clipboard controller that lives above individual
 * Fabric canvas instances so copied objects survive Notebook page switches.
 */
export function createInternalClipboard(onClipboardChange) {
  let entry = null

  function hasContent() {
    return Boolean(entry && Array.isArray(entry.objects) && entry.objects.length > 0)
  }

  function notify() {
    onClipboardChange?.(hasContent())
  }

  function copyFromCanvas(canvas) {
    if (!canvas) {
      return false
    }
    const active = canvas.getActiveObject?.()
    if (!active) {
      return false
    }
    if (active.isEditing && typeof active.exitEditing === 'function') {
      active.exitEditing()
    }
    const serialized = serializeSelectionForClipboard(active)
    if (!serialized) {
      return false
    }
    entry = serialized
    notify()
    return true
  }

  function cutFromCanvas(canvas, onModified) {
    if (!canvas) {
      return false
    }
    const active = canvas.getActiveObject?.()
    if (!active) {
      return false
    }
    const copied = copyFromCanvas(canvas)
    if (!copied) {
      return false
    }
    canvas.remove(active)
    canvas.discardActiveObject()
    canvas.requestRenderAll()
    onModified?.()
    return true
  }

  async function pasteSerializedObjects(
    canvas,
    serializedObjects,
    pasteIndex,
    { mode = 'notebook', onModified, onSelectionSynced } = {},
  ) {
    if (!canvas || !Array.isArray(serializedObjects) || serializedObjects.length === 0) {
      return []
    }

    const clonedPayload = cloneClipboardData(serializedObjects)
    const enlivened = await util.enlivenObjects(clonedPayload)
    if (!enlivened || enlivened.length === 0) {
      return []
    }

    const zoom = typeof canvas.getZoom === 'function' ? canvas.getZoom() : 1
    const rawW = typeof canvas.getWidth === 'function' ? canvas.getWidth() : 640
    const rawH = typeof canvas.getHeight === 'function' ? canvas.getHeight() : 905
    const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
    const canvasWidth = mode === 'notebook' ? Math.round(rawW / safeZoom) : rawW
    const canvasHeight = mode === 'notebook' ? Math.round(rawH / safeZoom) : rawH

    const added = []
    for (const obj of enlivened) {
      const width =
        typeof obj.getScaledWidth === 'function'
          ? obj.getScaledWidth()
          : (obj.width ?? 0)
      const height =
        typeof obj.getScaledHeight === 'function'
          ? obj.getScaledHeight()
          : (obj.height ?? 0)

      const pos = computePastePosition(
        { left: obj.left, top: obj.top, width, height },
        pasteIndex,
        { mode, canvasWidth, canvasHeight, zoom },
      )

      obj.set({
        left: pos.left,
        top: pos.top,
        selectable: true,
        evented: true,
      })
      obj.setCoords?.()
      canvas.add(obj)
      added.push(obj)
    }

    if (added.length === 1) {
      canvas.setActiveObject(added[0])
    }

    canvas.requestRenderAll()
    onSelectionSynced?.(added[0] ?? null)
    onModified?.()
    return added
  }

  async function pasteToCanvas(canvas, options = {}) {
    if (!hasContent()) {
      return []
    }
    entry.pasteCount += 1
    return pasteSerializedObjects(canvas, entry.objects, entry.pasteCount, options)
  }

  async function pastePayload(canvas, payload, options = {}) {
    if (!payload || !Array.isArray(payload.objects) || payload.objects.length === 0) {
      return []
    }
    const serializedIncoming = JSON.stringify(payload.objects)
    const serializedCurrent = entry ? JSON.stringify(entry.objects) : null
    if (serializedIncoming === serializedCurrent) {
      entry.pasteCount += 1
    } else {
      entry = {
        objects: cloneClipboardData(payload.objects),
        pasteCount: 1,
      }
      notify()
    }
    return pasteSerializedObjects(canvas, entry.objects, entry.pasteCount, options)
  }

  async function duplicateOnCanvas(canvas, options = {}) {
    if (!canvas) {
      return []
    }
    const active = canvas.getActiveObject?.()
    if (!active) {
      return []
    }
    if (active.isEditing && typeof active.exitEditing === 'function') {
      active.exitEditing()
    }
    const serialized = serializeSelectionForClipboard(active)
    if (!serialized) {
      return []
    }
    return pasteSerializedObjects(canvas, serialized.objects, 1, options)
  }

  function clear() {
    entry = null
    notify()
  }

  return {
    copyFromCanvas,
    cutFromCanvas,
    pasteToCanvas,
    pastePayload,
    duplicateOnCanvas,
    hasContent,
    getEntry: () => (entry ? cloneClipboardData(entry) : null),
    clear,
  }
}
