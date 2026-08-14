import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  api,
  getApiKey,
  setApiKey,
  type ScannerStatus,
  type SessionStatus,
} from '@/lib/api'

const statusVariant: Record<
  SessionStatus['status'],
  'default' | 'destructive' | 'secondary' | 'outline'
> = {
  active: 'default',
  expired: 'destructive',
  invalid: 'destructive',
  missing: 'secondary',
}

function SessionCard() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [cookie, setCookie] = useState('')

  const session = useQuery({
    queryKey: ['session'],
    queryFn: () => api<SessionStatus>('/session/status'),
    refetchInterval: 60_000,
  })

  const setSession = useMutation({
    mutationFn: (value: string) =>
      api<SessionStatus>('/session', {
        method: 'POST',
        json: { cookie: value },
      }),
    onSuccess: () => {
      setOpen(false)
      setCookie('')
      void queryClient.invalidateQueries({ queryKey: ['session'] })
    },
  })

  const s = session.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.session')}</CardTitle>
        <CardDescription>{t('settings.sessionDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {s && (
          <div className="flex items-center gap-3">
            <Badge variant={statusVariant[s.status]}>{s.status}</Badge>
            {s.username && (
              <span className="text-sm">
                {s.username} · {t('settings.rank')} {s.rank}
              </span>
            )}
            {s.lastValidatedAt && (
              <span className="text-xs text-muted-foreground">
                {t('settings.validated', {
                  date: new Date(s.lastValidatedAt).toLocaleString(),
                })}
              </span>
            )}
          </div>
        )}
        {s?.lastError && (
          <p className="text-xs break-all text-destructive">{s.lastError}</p>
        )}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={<Button>{t('settings.pasteCookie')}</Button>}
          />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('settings.cookieTitle')}</DialogTitle>
              <DialogDescription>{t('settings.cookieDesc')}</DialogDescription>
            </DialogHeader>
            <Input
              value={cookie}
              onChange={(e) => setCookie(e.target.value)}
              placeholder={t('settings.cookiePlaceholder')}
              data-testid="session-cookie-input"
            />
            {setSession.isError && (
              <p className="text-sm text-destructive">
                {String(setSession.error)}
              </p>
            )}
            <DialogFooter>
              <Button
                onClick={() => setSession.mutate(cookie)}
                disabled={!cookie.trim() || setSession.isPending}
              >
                {setSession.isPending
                  ? t('settings.validating')
                  : t('common.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

function ScannerCard() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const scanner = useQuery({
    queryKey: ['scanner'],
    queryFn: () => api<ScannerStatus>('/scanner/status'),
    refetchInterval: 30_000,
  })
  const reseed = useMutation({
    mutationFn: () => api('/scanner/reseed', { method: 'POST' }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['scanner'] }),
  })
  const tick = useMutation({
    mutationFn: () => api('/scanner/tick', { method: 'POST' }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['scanner'] }),
  })

  const st = scanner.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.scanner')}</CardTitle>
        <CardDescription>{t('settings.scannerDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {st && (
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap gap-2">
              {Object.entries(st.tileCounts).map(([k, v]) => (
                <Badge key={k} variant="outline">
                  {k}: {v}
                </Badge>
              ))}
              <Badge variant="outline">
                {t('settings.disabled')}: {st.disabledTiles}
              </Badge>
            </div>
            {st.lastTickResult && (
              <p className="text-xs text-muted-foreground">
                {t('settings.lastTick')}: {st.lastTickResult}
                {st.lastTickAt &&
                  ` (${new Date(st.lastTickAt).toLocaleTimeString()})`}
              </p>
            )}
          </div>
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => reseed.mutate()}
            disabled={reseed.isPending}
          >
            {reseed.isPending ? t('settings.seeding') : t('settings.reseed')}
          </Button>
          <Button
            variant="outline"
            onClick={() => tick.mutate()}
            disabled={tick.isPending}
          >
            {tick.isPending ? t('settings.scanning') : t('settings.runTick')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function ApiKeyCard() {
  const { t } = useTranslation()
  const [key, setKey] = useState(getApiKey())
  const queryClient = useQueryClient()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.apiKey')}</CardTitle>
        <CardDescription>{t('settings.apiKeyDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={t('settings.apiKeyPlaceholder')}
          data-testid="api-key-input"
        />
        <Button
          onClick={() => {
            setApiKey(key)
            void queryClient.invalidateQueries()
          }}
        >
          {t('common.save')}
        </Button>
      </CardContent>
    </Card>
  )
}

export function SettingsPage() {
  const { t } = useTranslation()
  return (
    <div className="grid max-w-3xl gap-4">
      <h1 className="text-2xl font-semibold">{t('settings.title')}</h1>
      <ApiKeyCard />
      <SessionCard />
      <ScannerCard />
    </div>
  )
}
