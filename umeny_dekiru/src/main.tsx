import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './context/AuthContext'
import { DineInProvider } from './context/DineInContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DineInProvider>
    <AuthProvider>
    <App />
    </AuthProvider>
    </DineInProvider>
  </StrictMode>,
)
