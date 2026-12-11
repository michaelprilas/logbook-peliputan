import React, { useMemo, useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, AttributionControl, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Maximize2, ArrowRight } from 'lucide-react';
import { resolveLocation } from '../data/geo';
import GlassCard from './GlassCard';

const INDONESIA_BOUNDS = [[-10.5, 95.0], [5.8, 141.0]];
// Marker colour by number of coverages at a location
const LEVELS = [
  { min: 100, color: '#1e3a8a', label: '100+' },
  { min: 20, color: '#2563eb', label: '20–99' },
  { min: 5, color: '#3b82f6', label: '5–19' },
  { min: 1, color: '#0ea5e9', label: '1–4' },
];
const levelColor = (n) => (LEVELS.find(l => n >= l.min) || LEVELS[LEVELS.length - 1]).color;

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Moves the map when the user picks a location from the list below it.
function FlyTo({ target }) {
  const map = useMap();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (target) map.flyTo(target.coords, Math.max(map.getZoom(), 9), { duration: 0.8 });
    else map.flyToBounds(INDONESIA_BOUNDS, { duration: 0.8 });
  }, [target, map]);
  return null;
}

export default function CoverageMap({ activities, onOpenProvince, onOpenActivity }) {
  const [period, setPeriod] = useState('all'); // 'all' | 'month'
  const [focus, setFocus] = useState(null);

  const points = useMemo(() => {
    const monthName = MONTHS[new Date().getMonth()];
    const source = period === 'month' ? activities.filter(a => a.bulan === monthName) : activities;
    const map = new Map();
    let unplaced = 0;
    source.forEach(a => {
      const loc = resolveLocation(a.kota, a.provinsi);
      if (!loc) { unplaced++; return; }
      const key = loc.coords.join(',');
      if (!map.has(key)) map.set(key, { key, coords: loc.coords, label: loc.label, provinsi: a.provinsi || loc.label, items: [] });
      map.get(key).items.push(a);
    });
    // Merge near-identical spots (e.g. a province fallback sitting on its capital city)
    const merged = [];
    [...map.values()].sort((x, y) => y.items.length - x.items.length).forEach(p => {
      const near = merged.find(m => Math.abs(m.coords[0] - p.coords[0]) < 0.05 && Math.abs(m.coords[1] - p.coords[1]) < 0.05);
      if (near) near.items.push(...p.items);
      else merged.push({ ...p, items: [...p.items] });
    });
    const list = merged.map(p => ({
      ...p,
      count: p.items.length,
      latest: [...p.items].sort((x, y) => (y.tanggal || '').localeCompare(x.tanggal || '')).slice(0, 3),
    })).sort((x, y) => y.count - x.count);
    return { list, unplaced, provinces: new Set(list.map(p => p.provinsi)).size };
  }, [activities, period]);

  const maxCount = points.list[0]?.count || 1;
  const compact = typeof window !== 'undefined' && window.innerWidth < 640;
  const radius = (n) => (compact ? 4 : 6) + Math.sqrt(n / maxCount) * (compact ? 13 : 22);

  return (
    <GlassCard className="invo-card p-5 flex flex-col gap-3 h-full">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-extrabold text-[#0f172a] text-sm sm:text-base">Peta sebaran liputan</h4>
          <p className="text-xs text-[#64748b] mt-0.5">
            {points.list.length} lokasi di {points.provinces} provinsi
            {points.unplaced > 0 && ` · ${points.unplaced} tanpa lokasi`}
            <span className="hidden sm:inline"> · Scroll untuk zoom, klik titik untuk detail</span>
            <span className="sm:hidden"> · Cubit dua jari untuk zoom</span>
          </p>
        </div>
        <div className="flex items-center gap-1 bg-[#f1f5f9] p-1 rounded-full">
          {[['all', 'Semua'], ['month', 'Bulan ini']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setPeriod(id); setFocus(null); }}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                period === id ? 'bg-white text-[#1e40af] shadow-xs' : 'text-[#64748b] hover:text-[#0f172a]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative isolate rounded-2xl overflow-hidden border border-[#e2e8f0] h-[360px] sm:h-[440px] lg:h-[520px]">
        <MapContainer
          bounds={INDONESIA_BOUNDS}
          maxBounds={[[-16, 88], [11, 147]]}
          minZoom={2.5}
          zoomSnap={0.25}
          zoomDelta={0.5}
          scrollWheelZoom
          wheelPxPerZoomLevel={90}
          doubleClickZoom
          touchZoom
          boxZoom
          bounceAtZoomLimits={false}
          attributionControl={false}
          className="w-full h-full"
          style={{ background: '#aad3df' }}
        >
          <TileLayer
            attribution="Tiles &copy; Esri — Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
            maxZoom={18}
          />
          <AttributionControl prefix='<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>' />
          <FlyTo target={focus} />
          {points.list.map(p => {
            const active = focus?.key === p.key;
            return (
              <CircleMarker
                key={p.key}
                center={p.coords}
                radius={radius(p.count)}
                pathOptions={{
                  color: active ? '#f59e0b' : '#ffffff',
                  weight: active ? 4 : 2,
                  fillColor: levelColor(p.count),
                  fillOpacity: active ? 0.95 : 0.8,
                }}
                eventHandlers={{ click: () => setFocus(p) }}
              >
                <Tooltip direction="top" offset={[0, -4]}>
                  <span className="font-bold">{p.label}</span> · {p.count} liputan
                </Tooltip>
                <Popup>
                  <div className="min-w-[220px] font-sans">
                    <div className="text-sm font-extrabold text-[#0f172a]">{p.label}</div>
                    <div className="text-xs text-[#64748b] mb-2">{p.provinsi} · {p.count} liputan</div>
                    <div className="space-y-1.5 mb-2">
                      {p.latest.map(a => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onOpenActivity?.(a)}
                          className="block w-full text-left text-xs leading-snug text-[#0f172a] hover:text-[#2563eb] cursor-pointer"
                        >
                          <span className="text-[#94a3b8]">{a.tanggal_formatted}</span><br />
                          <span className="font-semibold">{a.kegiatan}</span>
                        </button>
                      ))}
                    </div>
                    {p.provinsi && (
                      <button
                        type="button"
                        onClick={() => onOpenProvince?.(p.provinsi)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
                      >
                        Lihat semua di {p.provinsi} <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        <div className="hidden sm:block absolute left-3 bottom-8 z-[500] bg-white/95 border border-[#e2e8f0] rounded-xl px-3 py-2 shadow-xs">
          <div className="text-[11px] font-bold text-[#0f172a] mb-1">Jumlah liputan</div>
          <div className="flex flex-col gap-1">
            {LEVELS.map(l => (
              <span key={l.label} className="inline-flex items-center gap-1.5 text-[11px] text-[#334155]">
                <span className="w-3 h-3 rounded-full border-2 border-white shadow-xs" style={{ background: l.color }} aria-hidden="true" />
                {l.label}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFocus(null)}
          className="absolute top-3 right-3 z-[500] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 border border-[#e2e8f0] text-xs font-bold text-[#0f172a] shadow-xs hover:bg-white cursor-pointer"
          title="Tampilkan seluruh Indonesia"
        >
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" /> Seluruh Indonesia
        </button>
      </div>

      {/* Legend (mobile, below map) */}
      <div className="sm:hidden flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#334155]">
        <span className="font-bold text-[#0f172a]">Jumlah liputan:</span>
        {LEVELS.map(l => (
          <span key={l.label} className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} aria-hidden="true" />
            {l.label}
          </span>
        ))}
      </div>

      {/* Top locations: quick jump */}
      <div className="flex flex-wrap gap-1.5">
        {points.list.slice(0, 10).map(p => (
          <button
            key={p.key}
            type="button"
            onClick={() => setFocus(p)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              focus?.key === p.key ? 'bg-[#2563eb] text-white' : 'bg-[#f1f5f9] text-[#334155] hover:bg-[#dbeafe] hover:text-[#1e40af]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: levelColor(p.count) }} aria-hidden="true" />
            {p.label}
            <span className="opacity-70">{p.count}</span>
          </button>
        ))}
      </div>
    </GlassCard>
  );
}
