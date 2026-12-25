import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { registerServiceWorker } from './app/updates.ts'
import './index.css'
import { removeUnusedAssets } from './storage/assets.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

void registerServiceWorker()
removeUnusedAssets().catch((error: unknown) => console.error('Clean-up will try again next time.', error))
