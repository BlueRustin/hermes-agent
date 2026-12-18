import { type RefObject, useLayoutEffect, useState } from 'react'

import { Kbd } from '@/components/ui/kbd'
import { useI18n } from '@/i18n'

import type { PromptSuggestion } from './hooks/use-prompt-suggestion'

interface PromptSuggestionHintProps {
  editorRef: RefObject<HTMLDivElement | null>
  suggestion: PromptSuggestion
}

interface HintPlacement {
  /** Just past the ghost text on its line, or null to sit at the line's end (no measurer, RTL). */
  left: null | number
  lineHeight: number
  top: number
}

let measureContext: null | OffscreenCanvasRenderingContext2D = null

function measureTextWidth(editor: HTMLDivElement, style: CSSStyleDeclaration, text: string): null | number {
  const doc = editor.ownerDocument
  const body = doc?.body

  // Real DOM measurement matches `::before` identically (loaded @font-face variable fonts,
  // font-feature-settings, optical sizing, letter-spacing, and Electron zoom).
  if (body) {
    const probe = doc.createElement('span')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.position = 'fixed'
    probe.style.left = '-9999px'
    probe.style.top = '-9999px'
    probe.style.visibility = 'hidden'
    probe.style.pointerEvents = 'none'
    probe.style.whiteSpace = 'pre'
    probe.style.margin = '0'
    probe.style.padding = '0'
    probe.style.border = '0'
    probe.style.font = style.font
    probe.style.fontFamily = style.fontFamily
    probe.style.fontSize = style.fontSize
    probe.style.fontWeight = style.fontWeight
    probe.style.fontStyle = style.fontStyle
    probe.style.fontStretch = style.fontStretch
    probe.style.lineHeight = style.lineHeight
    probe.style.letterSpacing = style.letterSpacing
    probe.style.fontFeatureSettings = style.fontFeatureSettings
    probe.style.fontVariationSettings = style.fontVariationSettings
    probe.style.fontKerning = style.fontKerning
    probe.textContent = text
    body.appendChild(probe)
    try {
      const width = probe.getBoundingClientRect().width
      if (width > 0) {
        return width
      }
    } finally {
      probe.remove()
    }
  }

  if (typeof OffscreenCanvas === 'undefined') {
    return null
  }

  measureContext ??= new OffscreenCanvas(1, 1).getContext('2d')

  if (!measureContext) {
    return null
  }

  // Fallback for non-layout test environments (e.g. jsdom). Construct explicit shorthand if
  // computed `style.font` is empty so Canvas does not silently keep its 10px sans-serif default.
  const canvasFont =
    style.font || `${style.fontStyle || 'normal'} ${style.fontWeight || '400'} ${style.fontSize || '14px'} ${style.fontFamily || 'sans-serif'}`
  measureContext.font = canvasFont
  measureContext.letterSpacing = style.letterSpacing
  return measureContext.measureText(text).width
}

/** The ghost is the editor's own ::before, so the hint is placed by measuring that line once per
 *  suggestion and whenever webfonts finish loading; CSS clamps it inside the field as it resizes. */
export function placeHint(editor: HTMLDivElement, text: string): HintPlacement {
  const style = getComputedStyle(editor)
  const fontSize = Number.parseFloat(style.fontSize) || 14
  const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.5
  const top = editor.offsetTop + (Number.parseFloat(style.paddingTop) || 0)

  if (style.direction === 'rtl') {
    return { left: null, lineHeight, top }
  }

  const width = measureTextWidth(editor, style, text)
  if (width == null) {
    return { left: null, lineHeight, top }
  }

  const start = editor.offsetLeft + (Number.parseFloat(style.paddingLeft) || 0)

  return { left: start + width, lineHeight, top }
}

/** The key hint after a painted next-prompt suggestion; clicking it accepts, like Tab. */
export function PromptSuggestionHint({ editorRef, suggestion }: PromptSuggestionHintProps) {
  const { t } = useI18n()
  const { accept, text } = suggestion
  const [placement, setPlacement] = useState<HintPlacement | null>(null)

  useLayoutEffect(() => {
    const editor = editorRef.current

    if (!editor || !text) {
      setPlacement(null)
      return
    }

    let cancelled = false
    const measure = () => {
      if (!cancelled) {
        setPlacement(placeHint(editor, text))
      }
    }

    measure()

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(editor)

    const fonts = editor.ownerDocument?.fonts
    fonts?.ready?.then(measure).catch(() => {})
    fonts?.addEventListener?.('loadingdone', measure)

    return () => {
      cancelled = true
      observer?.disconnect()
      fonts?.removeEventListener?.('loadingdone', measure)
    }
  }, [editorRef, text])

  if (!text) {
    return null
  }

  const left = placement?.left

  return (
    <button
      aria-label={t.composer.useSuggestion}
      className="absolute flex cursor-pointer items-center bg-transparent p-0 ps-1.5 text-muted-foreground"
      data-slot="composer-prompt-suggestion-hint"
      onClick={accept}
      // Keep the caret in the editor: the accept refocuses it at the end of the filled draft.
      onMouseDown={event => event.preventDefault()}
      style={{
        height: placement?.lineHeight,
        insetInlineEnd: left == null ? 0 : undefined,
        left: left == null ? undefined : `min(${left}px, calc(100% - 2.5rem))`,
        top: placement?.top ?? 0
      }}
      tabIndex={-1}
      type="button"
    >
      <Kbd size="sm" variant="ghost">
        Tab
      </Kbd>
    </button>
  )
}
