import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
  ROAD_TYPE_NAMES,
  wmeSegmentUrl,
  type CheckInfo,
  type Paged,
  type Problem,
  type ProblemSummaryRow,
} from '@/lib/api'
import i18n from '@/lib/i18n'

const PROBLEMS_SOURCE = 'problems'

export function checkLabel(code: string, fallback?: string): string {
  const key = `checks.${code}.label`
  return i18n.exists(key) ? i18n.t(key) : (fallback ?? code)
}

/** Human line about where the problem is and what is wrong there. */
function problemLocation(p: Problem): { place: string; info: string } {
  const d = p.details as Record<string, unknown>
  const place = [d.cityName, d.streetName]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(', ')
  switch (p.checkCode) {
    case 'speed-in-settlement':
    case 'without-speed':
      return {
        place,
        info: `${d.fwdMaxSpeed ?? '—'} / ${d.revMaxSpeed ?? '—'} ${i18n.t('problems.kmh')}`,
      }
    case 'unconnected-crossing': {
      const a = ROAD_TYPE_NAMES[Number(d.roadTypeA)] ?? d.roadTypeA
      const b = ROAD_TYPE_NAMES[Number(d.roadTypeB)] ?? d.roadTypeB
      return {
        place,
        info: `${a} × ${b}, ${i18n.t('problems.level')} ${d.level}`,
      }
    }
    case 'low-lock':
      return {
        place,
        info: `${ROAD_TYPE_NAMES[Number(d.roadType)] ?? d.roadType}: lock ${d.lockRank} < ${d.requiredLock}`,
      }
    case 'short-segment':
      return { place, info: `${d.lengthM} m` }
    case 'route-alternate-with-city':
      return {
        place,
        info: Array.isArray(d.alternates) ? d.alternates.join(', ') : '',
      }
    case 'avg-zone-not-flagged':
    case 'official-camera-missing':
      return { place, info: String(d.officialTitle ?? '') }
    case 'waze-camera-unofficial':
      return {
        place,
        info: `${d.cameraType ?? 'camera'} ${d.cameraSpeed ?? ''}`.trim(),
      }
    case 'street-id-fragmentation':
      return {
        place: (d.streetName as string) ?? place,
        info: `${d.cityName ?? '—'} · ID ${d.duplicateStreetId} (${d.duplicateSegments}) vs ${d.canonicalStreetId} (${d.canonicalSegments})`,
      }
    default:
      return { place, info: '' }
  }
}

export function ProblemsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [check, setCheck] = useState<string>('all')
  const [status, setStatus] = useState<string>('open')
  const [page, setPage] = useState(1)
  const [map, setMap] = useState<MlMap | null>(null)
  const [bbox, setBbox] = useState<[number, number, number, number] | null>(
    null,
  )

  const bboxParam = bbox ? bbox.map((v) => v.toFixed(5)).join(',') : ''

  const checks = useQuery({
    queryKey: ['checks'],
    queryFn: () => api<CheckInfo[]>('/checks'),
  })

  const summary = useQuery({
    queryKey: ['problems-summary', bboxParam],
    queryFn: () =>
      api<ProblemSummaryRow[]>(
        `/problems/summary${bboxParam ? `?bbox=${bboxParam}` : ''}`,
      ),
    refetchInterval: 60_000,
  })

  const problems = useQuery({
    queryKey: ['problems', check, status, page, bboxParam],
    queryFn: () =>
      api<Paged<Problem>>(
        `/problems?page=${page}&limit=50` +
          (check !== 'all' ? `&check=${check}` : '') +
          (status !== 'all' ? `&status=${status}` : '') +
          (bboxParam ? `&bbox=${bboxParam}` : ''),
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
               <b>${checkLabel(props.checkCode)}</b><br/>
               ${i18n.t('common.segment')} ${props.segmentId}${props.secondarySegmentId ? ' + ' + props.secondarySegmentId : ''}<br/>
               <a href="${wmeSegmentUrl(lon, lat, [props.segmentId, props.secondarySegmentId])}" target="_blank" rel="noreferrer">${i18n.t('common.openInWme')}</a>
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
      <h1 className="text-2xl font-semibold">{t('problems.title')}</h1>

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
                <CardTitle className="text-base">
                  {checkLabel(c.code, c.label)}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Badge variant={rec.open ? 'destructive' : 'outline'}>
                  {t('problems.open')}: {rec.open ?? 0}
                </Badge>
                <Badge variant="outline">
                  {t('problems.approved')}: {rec.approved ?? 0}
                </Badge>
                <Badge variant="outline">
                  {t('problems.resolved')}: {rec.resolved ?? 0}
                </Badge>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <MapView
        className="h-80 w-full rounded-md border"
        onMap={setMap}
        onMoveEnd={(b) => {
          setBbox(b)
          setPage(1)
        }}
      />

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
            <SelectItem value="all">{t('problems.allChecks')}</SelectItem>
            {(checks.data ?? []).map((c) => (
              <SelectItem key={c.code} value={c.code}>
                {checkLabel(c.code, c.label)}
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
            <SelectItem value="open">{t('status.open')}</SelectItem>
            <SelectItem value="approved">{t('status.approved')}</SelectItem>
            <SelectItem value="resolved">{t('status.resolved')}</SelectItem>
            <SelectItem value="all">{t('common.all')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('problems.check')}</TableHead>
            <TableHead>{t('problems.location')}</TableHead>
            <TableHead>{t('problems.segments')}</TableHead>
            <TableHead>{t('problems.statusCol')}</TableHead>
            <TableHead>{t('problems.detected')}</TableHead>
            <TableHead>{t('problems.actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(problems.data?.items ?? []).map((p) => {
            const [lon, lat] = p.geomPoint.coordinates
            return (
              <TableRow key={p.id}>
                <TableCell
                  title={Object.entries(p.details)
                    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
                    .join('\n')}
                >
                  {checkLabel(p.checkCode)}
                </TableCell>
                <TableCell className="max-w-64">
                  {(() => {
                    const loc = problemLocation(p)
                    return (
                      <div>
                        <div className="truncate">{loc.place || '—'}</div>
                        <div className="text-xs text-muted-foreground">
                          {loc.info}
                        </div>
                      </div>
                    )
                  })()}
                </TableCell>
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
                <TableCell>
                  <Badge
                    variant={p.status === 'open' ? 'destructive' : 'outline'}
                  >
                    {t(`status.${p.status}`)}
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
                      {t('common.approve')}
                    </Button>
                  )}
                  {p.status === 'approved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => patch.mutate({ id: p.id, status: 'open' })}
                    >
                      {t('common.reopen')}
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
          {t('common.prev')}
        </Button>
        <span className="text-sm">
          {t('common.page', { page, total: problems.data?.total ?? 0 })}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={(problems.data?.items.length ?? 0) < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          {t('common.next')}
        </Button>
      </div>
    </div>
  )
}
