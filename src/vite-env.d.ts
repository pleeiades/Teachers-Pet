/// <reference types="vite/client" />
import 'react'

declare module 'react' {
  interface CSSProperties {
    /** CSS variables set from a tool's colour. */
    [name: `--${string}`]: string | undefined
  }
}

declare global {
  /** Folder of extra files for pdf.js, from build/pdf-reader-files.ts. */
  const __PDF_READER_FILES__: string
}
