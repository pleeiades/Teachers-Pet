/// <reference types="vite/client" />
import 'react'

declare module 'react' {
  interface CSSProperties {
    /** CSS variables set from a tool's colour. */
    [name: `--${string}`]: string | undefined
  }
}
