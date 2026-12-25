import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { pdfReaderFiles } from './build/pdf-reader-files.ts'
import { pictureLibrary } from './build/picture-library.ts'
import { serviceWorker } from './build/service-worker.ts'
import { securityHeaders } from './security-headers.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), pdfReaderFiles(), serviceWorker(), pictureLibrary()],
  build: {
    // Inlined files become data: URLs, which the Content Security Policy blocks for fonts.
    assetsInlineLimit: 0,
    target: 'es2022',
  },
  preview: { headers: securityHeaders },
  test: { include: ['tests/**/*.test.ts'] },
})
