import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Popup, type Map as MlMap, type GeoJSONSource } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
  type Paged,
  type SegmentListItem,
} from '@/lib/api'

const SEGMENTS_SOURCE = 'segments'
/** segments.geojson is capped server-side at 0.3 deg bbox span. */
const MIN_RENDER_ZOOM = 12

const ROAD_TYPE_COLORS: Record<number, string> = {
  2: '#f59e0b',
  3: '#ef4444',
  4: '#a78bfa',
  6: '#f97316',
  7: '#eab308',
}

export function SegmentsPage() {
  const [map, setMap] = useState<MlMap | null>(null)
  const [bbox, setBbox] = useState<[number, number, number, number] | null>(
    null,
  )
  const [zoom, setZoom] = useState(0)
  const [roadType, setRoadType] = useState<string>('all')
  const [page, setPage] = useState(1)

  const bboxParam = bbox ? bbox.map((v) => v.toFixed(5)).join(',') : ''

  const geojson = useQuery({
    queryKey: ['segments-geojson', bboxParam],
    queryFn: () =>
      api<FeatureCollection>(`/segments.geojson?bbox=${bboxParam}`),
    enabled: !!map && !!bbox && zoom >= MIN_RENDER_ZOOM,
  })

  const list = useQuery({
    queryKey: ['segments', bboxParam, roadType, page],
    queryFn: () =>
      api<Paged<SegmentListItem>>(
        `/segments?page=${page}&limit=50` +
          (bboxParam ? `&bbox=${bboxParam}` : '') +
          (roadType !== 'all' ? `&roadType=${roadType}` : ''),
      ),
    enabled: !!bbox,
  })

  useEffect(() => {
    if (!map) return
    if (!map.getSource(SEGMENTS_SOURCE)) {
      map.addSource(SEGMENTS_SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'segments-lines',
        type: 'line',
        source: SEGMENTS_SOURCE,
        paint: {
          'line-width': 2.5,
          'line-color': [
            'match',
            ['get', 'roadType'],
            ...Object.entries(ROAD_TYPE_COLORS).flatMap(([t, c]) => [
              Number(t),
              c,
            ]),
            '#3b82f6',
          ] as never,
        },
      })
      map.on('click', 'segments-lines', (e) => {
        const f = e.features?.[0]
        if (!f) return
        const props = f.properties as Record<string, string>
        new Popup()
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font: 12px sans-serif">
               segment <b>${props.id}</b><br/>
               ${ROAD_TYPE_NAMES[Number(props.roadType)] ?? props.roadType} ·
               fwd ${props.fwdMaxSpeed ?? '—'} / rev ${props.revMaxSpeed ?? '—'} km/h<br/>
               <a href="${wmeSegmentUrl(e.lngLat.lng, e.lngLat.lat, [props.id])}" target="_blank" rel="noreferrer">Open in WME</a>
             </div>`,
          )
          .addTo(map)
      })
    }
  }, [map])

  useEffect(() => {
    if (!map || !geojson.data) return
    const src = map.getSource(SEGMENTS_SOURCE) as GeoJSONSource | undefined
    src?.setData(geojson.data)
  }, [map, geojson.data])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Segments</h1>

      <MapView
        className="h-96 w-full rounded-md border"
        onMap={setMap}
        onMoveEnd={(b, z) => {
          setBbox(b)
          setZoom(z)
          setPage(1)
        }}
      />
      {zoom < MIN_RENDER_ZOOM && (
        <p className="text-xs text-muted-foreground">
          Zoom in to see segment geometry on the map (min zoom {MIN_RENDER_ZOOM}
          ).
        </p>
      )}

      <div className="flex gap-2">
        <Select
          value={roadType}
          onValueChange={(v) => {
            if (typeof v === 'string') setRoadType(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-56" data-testid="road-type-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All road types</SelectItem>
            {Object.entries(ROAD_TYPE_NAMES).map(([t, name]) => (
              <SelectItem key={t} value={t}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>Road type</TableHead>
            <TableHead>Speed fwd/rev</TableHead>
            <TableHead>Length</TableHead>
            <TableHead>Lock</TableHead>
            <TableHead>Level</TableHead>
            <TableHead>Last seen</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(list.data?.items ?? []).map((s) => (
            <TableRow key={s.id}>
              <TableCell>{s.id}</TableCell>
              <TableCell>
                <Badge variant="outline">
                  {ROAD_TYPE_NAMES[s.roadType] ?? s.roadType}
                </Badge>
              </TableCell>
              <TableCell>
                {s.fwdMaxSpeed ?? '—'} / {s.revMaxSpeed ?? '—'}
              </TableCell>
              <TableCell>{s.lengthM} m</TableCell>
              <TableCell>{s.lockRank ?? 0}</TableCell>
              <TableCell>{s.level}</TableCell>
              <TableCell className="text-xs">
                {new Date(s.lastSeenAt).toLocaleDateString()}
              </TableCell>
            </TableRow>
          ))}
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
          page {page} · total {list.data?.total ?? 0}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={(list.data?.items.length ?? 0) < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
