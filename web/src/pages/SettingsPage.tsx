import { useState } from 'react'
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
      api<SessionStatus>('/session', { method: 'POST', json: { cookie: value } }),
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
        <CardTitle>Waze session</CardTitle>
        <CardDescription>
          The scanner talks to Waze with your editor session (_web_session
          cookie). WME login is passwordless, so the cookie is the only way in:
          waze.com → DevTools → Application → Cookies → _web_session.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {s && (
          <div className="flex items-center gap-3">
            <Badge variant={statusVariant[s.status]}>{s.status}</Badge>
            {s.username && (
              <span className="text-sm">
                {s.username} · rank {s.rank}
              </span>
            )}
            {s.lastValidatedAt && (
              <span className="text-xs text-muted-foreground">
                validated {new Date(s.lastValidatedAt).toLocaleString()}
              </span>
            )}
          </div>
        )}
        {s?.lastError && (
          <p className="text-xs break-all text-destructive">{s.lastError}</p>
        )}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button>Paste session cookie</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Waze session cookie</DialogTitle>
              <DialogDescription>
                Paste the value of the _web_session cookie from www.waze.com.
                The server validates it via /login/get and keeps it alive.
              </DialogDescription>
            </DialogHeader>
            <Input
              value={cookie}
              onChange={(e) => setCookie(e.target.value)}
              placeholder="_web_session value"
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
                {setSession.isPending ? 'Validating…' : 'Save'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

function ScannerCard() {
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
        <CardTitle>Scanner</CardTitle>
        <CardDescription>
          Tile queue over the country polygon; a full pass is spread over days.
        </CardDescription>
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
              <Badge variant="outline">disabled: {st.disabledTiles}</Badge>
            </div>
            {st.lastTickResult && (
              <p className="text-xs text-muted-foreground">
                last tick: {st.lastTickResult}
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
            {reseed.isPending ? 'Seeding…' : 'Reseed tiles'}
          </Button>
          <Button
            variant="outline"
            onClick={() => tick.mutate()}
            disabled={tick.isPending}
          >
            {tick.isPending ? 'Scanning…' : 'Run tick now'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function ApiKeyCard() {
  const [key, setKey] = useState(getApiKey())
  const queryClient = useQueryClient()
  return (
    <Card>
      <CardHeader>
        <CardTitle>API key</CardTitle>
        <CardDescription>
          The admin key of this instance (X-Api-Key). Stored in your browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="admin API key"
          data-testid="api-key-input"
        />
        <Button
          onClick={() => {
            setApiKey(key)
            void queryClient.invalidateQueries()
          }}
        >
          Save
        </Button>
      </CardContent>
    </Card>
  )
}

export function SettingsPage() {
  return (
    <div className="grid max-w-3xl gap-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <ApiKeyCard />
      <SessionCard />
      <ScannerCard />
    </div>
  )
}
