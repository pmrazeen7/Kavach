import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import CommandPalette from '../ui/CommandPalette'
import EasterEggs from '../EasterEggs'
import Onboarding from '../Onboarding'
import { useWebSocket } from '../../hooks/useWebSocket'
import { PALETTE_EVENT } from '../../lib/palette'

function readCollapsed() {
  try {
    return localStorage.getItem('netrika_sidebar') === '1'
  } catch {
    return false
  }
}

export default function Layout() {
  const location = useLocation()
  const authenticated = Boolean(localStorage.getItem('netrika_token'))
  useWebSocket(authenticated)

  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)
  // The welcome tour no longer opens by itself after login; it can still be replayed from the command palette.
  const [tour, setTour] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    const onOpen = () => setPalette(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(PALETTE_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(PALETTE_EVENT, onOpen)
    }
  }, [])

  useEffect(() => setDrawer(false), [location.pathname])

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try { localStorage.setItem('netrika_sidebar', c ? '0' : '1') } catch { /* ignore */ }
      return !c
    })

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <div className="flex h-[100dvh] gap-3 bg-bg p-3 font-sans text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-on">
        Skip to content
      </a>

      <div className="hidden lg:block">
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </div>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-[80] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setDrawer(false)} aria-hidden="true" />
            <motion.div className="absolute inset-y-3 left-3" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
              <Sidebar collapsed={false} isDrawer onToggleCollapsed={() => setDrawer(false)} onNavigate={() => setDrawer(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <TopBar onOpenPalette={() => setPalette(true)} onOpenDrawer={() => setDrawer(true)} />
        <main id="main" className="min-h-0 flex-1 overflow-y-auto rounded-2xl">
          {/* Fade in only. An exit animation with mode="wait" could stall and leave the new page invisible. */}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="pb-4"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onReplayTour={() => setTour(true)} />
      <Onboarding open={tour} onClose={() => setTour(false)} />
      <EasterEggs />
    </div>
  )
}
