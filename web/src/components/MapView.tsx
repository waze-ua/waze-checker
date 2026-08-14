import { useEffect, useRef } from 'react'
import {
  Map as MlMap,
  NavigationControl,
  type StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}

export interface MapViewProps {
  center?: [number, number]
  zoom?: number
  className?: string
  /** Called once when the map instance is ready. */
  onMap?: (map: MlMap) => void
  /** Called on every moveend with the current bbox. */
  onMoveEnd?: (bbox: [number, number, number, number], zoom: number) => void
}

export function MapView({
  center = [27.56, 53.9],
  zoom = 11,
  className,
  onMap,
  onMoveEnd,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const onMapRef = useRef(onMap)
  const onMoveEndRef = useRef(onMoveEnd)
  onMapRef.current = onMap
  onMoveEndRef.current = onMoveEnd

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = new MlMap({
      container: containerRef.current,
      style: OSM_STYLE,
      center,
      zoom,
    })
    map.addControl(new NavigationControl(), 'top-right')
    mapRef.current = map

    map.on('load', () => {
      onMapRef.current?.(map)
      emitMove()
    })
    const emitMove = () => {
      const b = map.getBounds()
      onMoveEndRef.current?.(
        [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
        map.getZoom(),
      )
    }
    map.on('moveend', emitMove)

    return () => {
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} className={className ?? 'h-96 w-full rounded-md border'} />
}
