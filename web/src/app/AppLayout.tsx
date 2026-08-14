import { NavLink, Outlet, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { api, getApiKey, type SessionStatus } from '@/lib/api'

const nav = [
  { to: '/problems', label: 'Problems' },
  { to: '/segments', label: 'Segments' },
  { to: '/settings', label: 'Settings' },
]

function SessionBanner() {
  const session = useQuery({
    queryKey: ['session'],
    queryFn: () => api<SessionStatus>('/session/status'),
    refetchInterval: 60_000,
    enabled: !!getApiKey(),
  })
  const s = session.data
  if (!s || s.status === 'active') return null
  return (
    <div className="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
      Waze session is {s.status} — scanning is paused.{' '}
      <Link to="/settings" className="font-medium underline">
        Paste a fresh cookie in Settings
      </Link>
    </div>
  )
}

export function AppLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
          <span className="text-lg font-semibold">Waze Checker</span>
          <nav className="flex gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <SessionBanner />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
