import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Compass, Globe, Minus, Plus } from 'lucide-react';
import { MACRO_REGIONS } from '../data/regions';
import type { CustomPortraitStore, MacroRegionId, RegionProfile } from '../types/atlas';
import { resolvePortraitUrl } from '../utils/atlasUtils';

interface AtlasMapProps {
  regions: RegionProfile[];
  selectedRegionId: string;
  activeMacroFilter: MacroRegionId | 'all';
  customPortraits: CustomPortraitStore;
  onMacroFilterChange: (macro: MacroRegionId | 'all') => void;
  onSelectRegion: (regionId: string) => void;
}

export function AtlasMap({
  regions,
  selectedRegionId,
  activeMacroFilter,
  customPortraits,
  onMacroFilterChange,
  onSelectRegion,
}: AtlasMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectRegion);
  const hasMountedRef = useRef(false);
  onSelectRef.current = onSelectRegion;

  // Mount Leaflet with keyless Dark Gray Canvas basemap + automatic dark OSM fallback
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [26.0, 76.0],
      zoom: 3,
      minZoom: 2,
      maxZoom: 12,
      zoomControl: false,
      worldCopyJump: true,
    });

    const darkBaseLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
        maxZoom: 16,
        className: 'atlas-dark-tiles',
      }
    ).addTo(map);

    const darkLabelLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
        opacity: 0.72,
        className: 'atlas-dark-labels',
      }
    ).addTo(map);

    let fallbackApplied = false;
    darkBaseLayer.on('tileerror', () => {
      if (fallbackApplied) return;
      fallbackApplied = true;
      map.removeLayer(darkBaseLayer);
      map.removeLayer(darkLabelLayer);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
        className: 'atlas-osm-dark-fallback',
      }).addTo(map);
    });

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    // Ensure proper tile sizing after flex container layout settles
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      hasMountedRef.current = false;
    };
  }, []);

  // Sync markers whenever filtered regions, selection, or portrait state changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    for (const region of regions) {
      const isSelected = region.id === selectedRegionId;
      const hasPhoto = Boolean(resolvePortraitUrl(region, 1, customPortraits));

      const icon = L.divIcon({
        className: 'atlas-marker-pin',
        iconSize: isSelected ? [28, 28] : [20, 20],
        iconAnchor: isSelected ? [14, 14] : [10, 10],
        html: isSelected
          ? `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;position:relative;">
               <span style="position:absolute;inset:0;border-radius:9999px;border:1.5px solid #C8A26A;background:rgba(200,162,106,0.22);"></span>
               <span style="width:10px;height:10px;border-radius:9999px;background:#C8A26A;border:2px solid #0B0C0E;"></span>
             </div>`
          : `<div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
               <span style="width:${hasPhoto ? 10 : 8}px;height:${hasPhoto ? 10 : 8}px;border-radius:9999px;background:${
                 hasPhoto ? '#EFE6D2' : '#9AA3B2'
               };border:1.5px solid #0B0C0E;box-shadow:0 0 0 1px rgba(200,162,106,0.45);"></span>
             </div>`,
      });

      const marker = L.marker([region.lat, region.lng], {
        icon,
        title: `${region.nameZh} (${region.id})`,
        zIndexOffset: isSelected ? 500 : hasPhoto ? 100 : 0,
      });

      marker.bindTooltip(
        `<div style="line-height:1.35;">
           <div style="font-weight:600;color:#F3F1EC;">${region.nameZh}</div>
           <div style="font-family:monospace;font-size:10px;color:#C8A26A;">${region.id} · ~${(
             region.areaKm2 / 10000
           ).toFixed(1)}万 km²</div>
         </div>`,
        {
          direction: 'top',
          offset: [0, -10],
          className: 'atlas-tooltip',
        }
      );

      marker.on('click', () => {
        onSelectRef.current(region.id);
      });

      marker.addTo(layer);
    }
  }, [regions, selectedRegionId, customPortraits]);

  // Smooth fly to selected region after initial mount
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const target = regions.find((r) => r.id === selectedRegionId);
    if (!target) return;

    const currentZoom = map.getZoom();
    const targetZoom =
      target.macroRegionId === 'guangdong_quad'
        ? Math.max(currentZoom, 6)
        : Math.max(currentZoom, 5);
    map.flyTo([target.lat, target.lng], Math.min(targetZoom, 7), {
      duration: 0.7,
    });
  }, [selectedRegionId, regions]);

  const handleResetWorld = () => {
    mapRef.current?.flyTo([24, 38], 2, { duration: 0.65 });
  };

  const handleFocusGuangdong = () => {
    onMacroFilterChange('guangdong_quad');
    onSelectRegion('gd_guangfu');
    mapRef.current?.flyTo([23.0, 113.8], 7, { duration: 0.65 });
  };

  return (
    <section
      aria-label="全球 24 区交互式暗色地图"
      className="relative flex min-h-[380px] flex-1 flex-col bg-[#090A0C] lg:min-h-0"
    >
      {/* Top-left Macro-Region Filter Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[450] flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="按大区筛选地图点位"
          className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-white/10 bg-[#0B0C0E]/90 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMacroFilter === 'all'}
            onClick={() => onMacroFilterChange('all')}
            className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeMacroFilter === 'all'
                ? 'bg-[#C8A26A] text-[#0B0C0E]'
                : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
            }`}
          >
            全部 24 区
          </button>
          {MACRO_REGIONS.map((macro) => {
            const active = activeMacroFilter === macro.id;
            return (
              <button
                key={macro.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onMacroFilterChange(macro.id)}
                className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#C8A26A] text-[#0B0C0E]'
                    : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
                }`}
              >
                {macro.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Leaflet Canvas */}
      <div
        ref={containerRef}
        data-testid="atlas-leaflet-map"
        className="h-full min-h-[380px] w-full flex-1 lg:min-h-0"
      />

      {/* Bottom-left Scale Legend & Region Quick Strip */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[450] hidden flex-col gap-1.5 sm:flex">
        <div className="pointer-events-auto rounded border border-white/10 bg-[#0B0C0E]/90 px-3 py-2 text-xs text-[#A1A6B0] backdrop-blur-md">
          <span className="text-[#F3F1EC]">文化区粒度基准</span>
          <span aria-hidden="true" className="mx-2 text-white/25">
            ·
          </span>
          <span className="font-mono-tabular">~4.5 万 km²（1/4 广东）</span>
          <span aria-hidden="true" className="mx-2 text-white/25">
            ·
          </span>
          <span className="font-mono-tabular">当前显示 {regions.length} 区</span>
        </div>
      </div>

      {/* Bottom-right Map Controls */}
      <div className="absolute bottom-8 right-3 z-[450] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleFocusGuangdong}
          title="聚焦 1/4 广东 4 连块"
          aria-label="聚焦 1/4 广东 4 连块"
          className="flex h-9 items-center gap-1.5 rounded border border-white/15 bg-[#0B0C0E]/92 px-2.5 text-xs font-medium text-[#F3F1EC] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
        >
          <Compass className="h-3.5 w-3.5 text-[#C8A26A]" />
          <span className="whitespace-nowrap">广东四连块</span>
        </button>

        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={handleResetWorld}
            title="重置全球视图"
            aria-label="重置全球视图"
            className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-[#0B0C0E]/92 text-[#F3F1EC] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <Globe className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="放大地图"
            aria-label="放大地图"
            className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-[#0B0C0E]/92 text-[#F3F1EC] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="缩小地图"
            aria-label="缩小地图"
            className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-[#0B0C0E]/92 text-[#F3F1EC] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
