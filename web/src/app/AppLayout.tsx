import { NavLink, Outlet, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { api, ApiError, getApiKey, type SessionStatus } from '@/lib/api'

const LANGS = [
  { code: 'en', label: 'EN' },
  { code: 'ru', label: 'RU' },
  { code: 'uk', label: 'UK' },
]

function SessionBanner() {
  const { t } = useTranslation()
  const hasKey = !!getApiKey()
  const session = useQuery({
    queryKey: ['session'],
    queryFn: () => api<SessionStatus>('/session/status'),
    refetchInterval: 60_000,
    enabled: hasKey,
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 401) && count < 2,
  })
  const badKey =
    !hasKey ||
    (session.error instanceof ApiError && session.error.status === 401)
  if (badKey) {
    return (
      <div className="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
        {t('banner.badApiKey')}{' '}
        <Link to="/settings" className="font-medium underline">
          {t('banner.goSettingsKey')}
        </Link>
      </div>
    )
  }
  const s = session.data
  if (!s || s.status === 'active') return null
  return (
    <div className="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
      {t('banner.sessionDead', { status: s.status })}{' '}
      <Link to="/settings" className="font-medium underline">
        {t('banner.goSettings')}
      </Link>
    </div>
  )
}

export function AppLayout() {
  const { t, i18n } = useTranslation()
  const nav = [
    { to: '/problems', label: t('nav.problems') },
    { to: '/segments', label: t('nav.segments') },
    { to: '/settings', label: t('nav.settings') },
  ]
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
          <div className="ml-auto">
            <Select
              value={i18n.resolvedLanguage ?? 'en'}
              onValueChange={(v) => {
                if (typeof v === 'string') void i18n.changeLanguage(v)
              }}
            >
              <SelectTrigger
                className="w-20"
                size="sm"
                data-testid="lang-switcher"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGS.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>
      <SessionBanner />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
