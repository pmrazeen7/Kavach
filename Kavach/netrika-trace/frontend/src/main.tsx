import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import App from './App'
import './index.css'

// After an update, an already-open tab may ask for a page chunk that no longer exists.
// Reload once to pick up the new build instead of leaving a blank screen.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    if (sessionStorage.getItem('kavach_chunk_reload') === '1') return
    sessionStorage.setItem('kavach_chunk_reload', '1')
  } catch { /* ignore */ }
  window.location.reload()
})
// Allow another automatic reload only after the app has stayed up for a while, so a chunk that is
// genuinely missing can never cause a reload loop.
window.setTimeout(() => {
  try { sessionStorage.removeItem('kavach_chunk_reload') } catch { /* ignore */ }
}, 15000)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
)
