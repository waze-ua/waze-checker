import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Popup, type Map as MlMap, type GeoJSONSource } from 'maplibre-gl'
import type { FeatureCollection, Point } from 'geojson'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { MapView } from '@/components/MapView'
import {
  api,
  wmeSegmentUrl,
  type CheckInfo,
  type Paged,
  type Problem,
  type ProblemSummaryRow,
} from '@/lib/api'

const PROBLEMS_SOURCE = 'problems'

export function ProblemsPage() {
  const queryClient = useQueryClient()
  const [check, setCheck] = useState<string>('all')
  const [status, setStatus] = useState<string>('open')
  const [page, setPage] = useState(1)
  const [map, setMap] = useState<MlMap | null>(null)

  const checks = useQuery({
    queryKey: ['checks'],
    queryFn: () => api<CheckInfo[]>('/checks'),
  })

  const summary = useQuery({
    queryKey: ['problems-summary'],
    queryFn: () => api<ProblemSummaryRow[]>('/problems/summary'),
    refetchInterval: 60_000,
  })

  const problems = useQuery({
    queryKey: ['problems', check, status, page],
    queryFn: () =>
      api<Paged<Problem>>(
        `/problems?page=${page}&limit=50` +
          (check !== 'all' ? `&check=${check}` : '') +
          (status !== 'all' ? `&status=${status}` : ''),
      ),
  })

  const geojson = useQuery({
    queryKey: ['problems-geojson', check, status],
    queryFn: () =>
      api<FeatureCollection>(
        `/problems.geojson?status=${status === 'all' ? 'open' : status}` +
          (check !== 'all' ? `&check=${check}` : ''),
      ),
    enabled: !!map,
  })

  useMemo(() => {
    if (!map || !geojson.data) return
    const src = map.getSource(PROBLEMS_SOURCE) as GeoJSONSource | undefined
    if (src) {
      src.setData(geojson.data)
    } else {
      map.addSource(PROBLEMS_SOURCE, { type: 'geojson', data: geojson.data })
      map.addLayer({
        id: 'problems-circles',
        type: 'circle',
        source: PROBLEMS_SOURCE,
        paint: {
          'circle-radius': 6,
          'circle-color': '#dc2626',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      })
      map.on('click', 'problems-circles', (e) => {
        const f = e.features?.[0]
        if (!f) return
        const props = f.properties as Record<string, string>
        const [lon, lat] = (f.geometry as Point).coordinates
        new Popup()
          .setLngLat([lon, lat])
          .setHTML(
            `<div style="font: 12px sans-serif">
               <b>${props.checkCode}</b><br/>
               segment ${props.segmentId}${props.secondarySegmentId ? ' + ' + props.secondarySegmentId : ''}<br/>
               <a href="${wmeSegmentUrl(lon, lat, [props.segmentId, props.secondarySegmentId])}" target="_blank" rel="noreferrer">Open in WME</a>
             </div>`,
          )
          .addTo(map)
      })
    }
  }, [map, geojson.data])

  const patch = useMutation({
    mutationFn: ({ id, status: st }: { id: string; status: string }) =>
      api(`/problems/${id}`, { method: 'PATCH', json: { status: st } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problems'] })
      void queryClient.invalidateQueries({ queryKey: ['problems-summary'] })
      void queryClient.invalidateQueries({ queryKey: ['problems-geojson'] })
    },
  })

  const summaryByCheck = new Map<string, Record<string, number>>()
  for (const row of summary.data ?? []) {
    const rec = summaryByCheck.get(row.checkCode) ?? {}
    rec[row.status] = row.count
    summaryByCheck.set(row.checkCode, rec)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Problems</h1>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(checks.data ?? []).map((c) => {
          const rec = summaryByCheck.get(c.code) ?? {}
          return (
            <Card
              key={c.code}
              className="cursor-pointer"
              onClick={() => {
                setCheck(c.code)
                setPage(1)
              }}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{c.label}</CardTitle>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Badge variant={rec.open ? 'destructive' : 'outline'}>
                  open: {rec.open ?? 0}
                </Badge>
                <Badge variant="outline">approved: {rec.approved ?? 0}</Badge>
                <Badge variant="outline">resolved: {rec.resolved ?? 0}</Badge>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <MapView className="h-80 w-full rounded-md border" onMap={setMap} />

      <div className="flex gap-2">
        <Select
          value={check}
          onValueChange={(v) => {
            if (typeof v === 'string') setCheck(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-64" data-testid="check-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All checks</SelectItem>
            {(checks.data ?? []).map((c) => (
              <SelectItem key={c.code} value={c.code}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(v) => {
            if (typeof v === 'string') setStatus(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-40" data-testid="status-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">open</SelectItem>
            <SelectItem value="approved">approved</SelectItem>
            <SelectItem value="resolved">resolved</SelectItem>
            <SelectItem value="all">all</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Check</TableHead>
            <TableHead>Segments</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Detected</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(problems.data?.items ?? []).map((p) => {
            const [lon, lat] = p.geomPoint.coordinates
            return (
              <TableRow key={p.id}>
                <TableCell>{p.checkCode}</TableCell>
                <TableCell>
                  <a
                    className="text-primary underline"
                    href={wmeSegmentUrl(lon, lat, [
                      p.segmentId,
                      p.secondarySegmentId,
                    ])}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {p.segmentId}
                    {p.secondarySegmentId && ` + ${p.secondarySegmentId}`}
                  </a>
                </TableCell>
                <TableCell className="max-w-xs truncate text-xs">
                  {JSON.stringify(p.details)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={p.status === 'open' ? 'destructive' : 'outline'}
                  >
                    {p.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">
                  {new Date(p.firstDetectedAt).toLocaleDateString()}
                </TableCell>
                <TableCell className="space-x-1">
                  {p.status !== 'approved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        patch.mutate({ id: p.id, status: 'approved' })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {p.status === 'approved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => patch.mutate({ id: p.id, status: 'open' })}
                    >
                      Reopen
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
        >
          Prev
        </Button>
        <span className="text-sm">
          page {page} · total {problems.data?.total ?? 0}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={(problems.data?.items.length ?? 0) < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
