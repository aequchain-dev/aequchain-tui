/**
 * aequchain-tui — src/components/T.tsx
 *
 * Thin wrapper around `<text>` that exposes the convenient `color` / `bold`
 * / `dim` / `underline` props we're used to from Ink, while underneath using
 * OpenTUI's `fg` + `attributes` semantics.
 *
 * OpenTUI's TextNodeRenderable only accepts strings, TextNodeRenderable
 * instances, or StyledText. So we coerce ReactNode children to strings:
 * numbers → String(n), booleans → "", null/undefined → "", arrays → join.
 */

import { isValidElement, type ReactNode } from "react"

export interface TProps {
  children?: ReactNode
  color?: string           // foreground color (hex or named)
  bg?: string              // background color
  bold?: boolean
  italic?: boolean
  underline?: boolean
  dim?: boolean
  inverse?: boolean
  strikethrough?: boolean
}

// OpenTUI attribute flags (from @opentui/core :: text-buffer.ts :: TextAttribute)
const ATTR = {
  BOLD:          1 << 0,
  ITALIC:        1 << 1,
  UNDERLINE:     1 << 2,
  STRIKETHROUGH: 1 << 3,
  INVERSE:       1 << 4,
  DIM:           1 << 5,
} as const

/** Coerce a ReactNode to a plain string that `<text>` will accept. */
function nodeToString(node: ReactNode): string {
  if (node === null || node === undefined || node === false || node === true) return ""
  if (typeof node === "string") return node
  if (typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(nodeToString).join("")
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode }
    return nodeToString(props.children)
  }
  return String(node)
}

export function T({
  children,
  color,
  bg,
  bold,
  italic,
  underline,
  dim,
  inverse,
  strikethrough,
}: TProps) {
  let attr = 0
  if (bold) attr |= ATTR.BOLD
  if (italic) attr |= ATTR.ITALIC
  if (underline) attr |= ATTR.UNDERLINE
  if (strikethrough) attr |= ATTR.STRIKETHROUGH
  if (inverse) attr |= ATTR.INVERSE
  if (dim) attr |= ATTR.DIM

  // Coerce children to a single string — TextNodeRenderable only accepts
  // strings / TextNodeRenderable / StyledText. Without this, passing a
  // number or array of mixed types throws "only accepts strings".
  const text = nodeToString(children)

  return (
    <text fg={color} bg={bg} attributes={attr}>
      {text}
    </text>
  )
}
