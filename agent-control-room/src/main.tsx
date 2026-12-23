import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { createAdapter } from './lib/adapter'
import './styles/tokens.css'
import './styles/base.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

void createAdapter().then((adapter) => {
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <App adapter={adapter} />
      </BrowserRouter>
    </StrictMode>,
  )
})
