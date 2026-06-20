/**
 * aequchain-tui — src/components/Panel.tsx
 *
 * The boxed-panel primitive used across all 8 screens. Built on `<box>` with
 * a title, optional focus state, and consistent padding.
 */

import type { ReactNode } from "react"
import { COLORS } from "../lib/theme.ts"

export interface PanelProps {
  title?: string
  children: ReactNode
  width?: number | `${number}%`
  height?: number | `${number}%`
  flex?: number
  focused?: boolean
  borderColor?: string
  titleColor?: string
  padding?: number | `${number}%`
  paddingX?: number | `${number}%`
  paddingY?: number | `${number}%`
  borderStyle?: "single" | "double" | "rounded" | "heavy"
  backgroundColor?: string
}

export function Panel({
  title,
  children,
  width,
  height,
  flex,
  focused = false,
  borderColor,
  titleColor,
  padding = 1,
  paddingX,
  paddingY,
  borderStyle = "rounded",
  backgroundColor,
}: PanelProps) {
  const bc = borderColor ?? (focused ? COLORS.borderHi : COLORS.border)
  const tc = titleColor ?? (focused ? COLORS.accent : COLORS.textLabel)
  return (
    <box
      width={width}
      height={height}
      flexGrow={flex}
      borderStyle={borderStyle}
      border={true}
      borderColor={bc}
      title={title}
      titleColor={tc}
      titleAlignment="left"
      backgroundColor={backgroundColor ?? COLORS.bgPanel}
      padding={padding}
      paddingX={paddingX}
      paddingY={paddingY}
      flexDirection="column"
    >
      {children}
    </box>
  )
}
