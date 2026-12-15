import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { onCaughtError } from './caughtError'
import './i18n'
import './styles/tokens.css'
import './styles/base.css'

createRoot(document.getElementById('root')!, { onCaughtError }).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
