import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// The noise meter measures loudness and must never keep or interpret sound. Browsers'
// speech recognition is banned too, because it can send sound to a company.
const soundTools = ['MediaRecorder', 'SpeechRecognition', 'webkitSpeechRecognition']
const restrictedProperties = [
  { object: 'navigator', property: 'sendBeacon' },
  ...soundTools.map((property) => ({ property })),
]

export default defineConfig([
  globalIgnores(['dist', 'test-results', 'playwright-report']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: { globals: globals.browser },
  },
  {
    // Student data must not leave the device, so app code has no reason to
    // open a connection. The Content Security Policy is the second lock.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', ...soundTools],
      'no-restricted-properties': ['error', ...restrictedProperties, { property: 'getUserMedia' }],
    },
  },
  {
    // The only exceptions: a message the teacher typed and chose to send, and
    // copying a public picture by its number from the app's own address.
    files: ['src/feedback/send.ts', 'src/library/download.ts'],
    rules: { 'no-restricted-globals': ['error', 'XMLHttpRequest', 'WebSocket', 'EventSource', ...soundTools] },
  },
  {
    // The only file that may open the microphone.
    files: ['src/whiteboard/noise/microphone.ts'],
    rules: { 'no-restricted-properties': ['error', ...restrictedProperties] },
  },
])
