import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Globe, Minus, Plus } from 'lucide-react';
import { MACRO_REGIONS } from '../data/regions';
import type { CustomPortraitStore, MacroRegionId, RegionProfile } from '../types/atlas';
import { resolvePortraitUrl } from '../utils/atlasUtils';
import {
  CHINA_STANDARD_MAP_META,
  type GeoJsonFeature,
  type GeoJsonFeatureCollection,
} from '../utils/chinaMapCompliance';
import { SouthChinaSeaInset } from './SouthChinaSeaInset';

interface AtlasMapProps {
  regions: RegionProfile[];
  totalRegions: number;
  selectedRegionId: string;
  activeMacroFilter: MacroRegionId | 'all';
  customPortraits: CustomPortraitStore;
  onMacroFilterChange: (macro: MacroRegionId | 'all') => void;
  onSelectRegion: (regionId: string) => void;
}

export function AtlasMap({
  regions,
  totalRegions,
  selectedRegionId,
  activeMacroFilter,
  customPortraits,
  onMacroFilterChange,
  onSelectRegion,
}: AtlasMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectRegion);
  const hasMountedRef = useRef(false);
  const skipNextAutoFlyRef = useRef(false);
  const prevMacroFilterRef = useRef<MacroRegionId | 'all'>(activeMacroFilter);
  const [chinaGeoData, setChinaGeoData] = useState<GeoJsonFeatureCollection | null>(null);
  onSelectRef.current = onSelectRegion;

  // Mount Leaflet with official Chinese standard basemap (AutoNavi zh_cn) + official GS(2024)0650号 boundaries
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [32.0, 102.0],
      zoom: 3,
      minZoom: 3,
      maxZoom: 12,
      zoomControl: false,
      worldCopyJump: true,
    });

    // Dedicated non-interactive pane for official China standard borders & ten-dash line
    const boundaryPane = map.createPane('chinaBoundaryPane');
    boundaryPane.style.zIndex = '350';
    boundaryPane.style.pointerEvents = 'none';

    const amapLayer = L.tileLayer(
      'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
      {
        subdomains: ['1', '2', '3', '4'],
        attribution: CHINA_STANDARD_MAP_META.sourceLabel,
        minZoom: 3,
        maxZoom: 14,
        className: 'atlas-amap-dark',
      }
    ).addTo(map);

    // Borderless physical relief fallback (never shows foreign-drawn disputed borders)
    let fallbackApplied = false;
    amapLayer.on('tileerror', () => {
      if (fallbackApplied) return;
      fallbackApplied = true;
      map.removeLayer(amapLayer);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: `自然地形底图 · 中国标准国界（${CHINA_STANDARD_MAP_META.approvalNumber}）`,
          maxZoom: 12,
          className: 'atlas-relief-dark',
        }
      ).addTo(map);
    });

    const boundaryGroup = L.layerGroup().addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    boundaryLayerRef.current = boundaryGroup;
    markersLayerRef.current = layerGroup;

    // Load bundled official China standard provincial & national boundary GeoJSON (GS(2024)0650号)
    let cancelled = false;
    const base = import.meta.env.BASE_URL || '/';
    Promise.all([
      fetch(`${base}geo/china-standard-100000.json`).then((res) =>
        res.ok ? (res.json() as Promise<GeoJsonFeatureCollection>) : null
      ),
      fetch(`${base}geo/china-border-100000.json`).then((res) =>
        res.ok ? (res.json() as Promise<GeoJsonFeatureCollection>) : null
      ),
    ])
      .then(([fullFc, borderFc]) => {
        if (cancelled || !boundaryLayerRef.current) return;

        if (fullFc) {
          setChinaGeoData(fullFc);

          // 34 Provincial administrative units (uniform provincial style, including Taiwan Province, HK & Macau)
          const provincialFeatures = fullFc.features.filter(
            (f) => String(f.properties.adcode) !== '100000_JD'
          );
          L.geoJSON(
            {
              type: 'FeatureCollection',
              features: provincialFeatures,
            } as unknown as GeoJSON.GeoJsonObject,
            {
              pane: 'chinaBoundaryPane',
              interactive: false,
              style: () => ({
                color: 'rgba(200, 162, 106, 0.28)',
                weight: 0.75,
                dashArray: '3 3',
                fillColor: '#C8A26A',
                fillOpacity: 0.04,
              }),
            }
          ).addTo(boundaryLayerRef.current);

          // Official South China Sea Ten-Dash Line (100000_JD)
          const tenDashFeatures: GeoJsonFeature[] = fullFc.features.filter(
            (f) => String(f.properties.adcode) === '100000_JD'
          );
          if (tenDashFeatures.length > 0) {
            L.geoJSON(
              {
                type: 'FeatureCollection',
                features: tenDashFeatures,
              } as unknown as GeoJSON.GeoJsonObject,
              {
                pane: 'chinaBoundaryPane',
                interactive: false,
                style: () => ({
                  color: '#C8A26A',
                  weight: 2.1,
                  opacity: 0.94,
                  fillColor: '#C8A26A',
                  fillOpacity: 0.94,
                }),
              }
            ).addTo(boundaryLayerRef.current);
          }
        }

        // Complete official China national outer border (including Aksai Chin, Zangnan, Taiwan, Hainan & Diaoyu Islands)
        if (borderFc) {
          L.geoJSON(borderFc as unknown as GeoJSON.GeoJsonObject, {
            pane: 'chinaBoundaryPane',
            interactive: false,
            style: () => ({
              color: '#C8A26A',
              weight: 1.45,
              opacity: 0.85,
              fill: false,
            }),
          }).addTo(boundaryLayerRef.current);
        }

        // Archival micro-labels for Diaoyu Islands and South China Sea Islands
        const addMicroLabel = (lat: number, lng: number, text: string) => {
          if (!boundaryLayerRef.current) return;
          L.marker([lat, lng], {
            pane: 'chinaBoundaryPane',
            interactive: false,
            icon: L.divIcon({
              className: 'atlas-geo-label',
              iconSize: [56, 16],
              iconAnchor: [28, 8],
              html: `<div style="font-size:10px;letter-spacing:0.08em;color:rgba(239,230,210,0.82);text-shadow:0 1px 3px rgba(0,0,0,0.95);text-align:center;white-space:nowrap;">${text}</div>`,
            }),
          }).addTo(boundaryLayerRef.current);
        };

        addMicroLabel(
          CHINA_STANDARD_MAP_META.diaoyuIslandCenter.lat,
          CHINA_STANDARD_MAP_META.diaoyuIslandCenter.lng + 0.55,
          CHINA_STANDARD_MAP_META.diaoyuIslandCenter.label
        );
        addMicroLabel(
          CHINA_STANDARD_MAP_META.southChinaSeaLabel.lat,
          CHINA_STANDARD_MAP_META.southChinaSeaLabel.lng,
          CHINA_STANDARD_MAP_META.southChinaSeaLabel.label
        );
      })
      .catch(() => {
        // Non-fatal: AMap basemap still carries official Chinese national borders
      });

    // Ensure proper tile sizing after flex container layout settles
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      boundaryLayerRef.current = null;
      markersLayerRef.current = null;
      hasMountedRef.current = false;
    };
  }, []);

  // Sync cultural zone blocks (~45,000 km² geographic radius) and dense markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    for (const region of regions) {
      const isSelected = region.id === selectedRegionId;
      const hasPhoto = Boolean(resolvePortraitUrl(region, 1, customPortraits));
      // Geographic radius in meters corresponding to region.areaKm2 (~120km for 45,000 km²)
      const radiusMeters = Math.sqrt((region.areaKm2 * 1_000_000) / Math.PI);

      const zoneCircle = L.circle([region.lat, region.lng], {
        radius: radiusMeters,
        color: isSelected
          ? '#C8A26A'
          : hasPhoto
            ? 'rgba(239, 230, 210, 0.5)'
            : 'rgba(200, 162, 106, 0.34)',
        weight: isSelected ? 1.6 : 1,
        fillColor: isSelected ? '#C8A26A' : region.palette[1],
        fillOpacity: isSelected ? 0.2 : 0.08,
        interactive: true,
      });

      zoneCircle.on('click', () => {
        onSelectRef.current(region.id);
      });
      zoneCircle.addTo(layer);

      const icon = L.divIcon({
        className: 'atlas-marker-pin',
        iconSize: isSelected ? [26, 26] : [16, 16],
        iconAnchor: isSelected ? [13, 13] : [8, 8],
        html: isSelected
          ? `<div style="width:26px;height:26px;display:flex;align-items:center;justify-content:center;position:relative;">
               <span style="position:absolute;inset:0;border-radius:9999px;border:1.5px solid #C8A26A;background:rgba(200,162,106,0.24);"></span>
               <span style="width:9px;height:9px;border-radius:9999px;background:#C8A26A;border:2px solid #0B0C0E;"></span>
             </div>`
          : `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;">
               <span style="width:${hasPhoto ? 9 : 7}px;height:${hasPhoto ? 9 : 7}px;border-radius:9999px;background:${
                 hasPhoto ? '#EFE6D2' : '#C8CED8'
               };border:1.5px solid #0B0C0E;box-shadow:0 0 0 1px rgba(200,162,106,0.6);"></span>
             </div>`,
      });

      const marker = L.marker([region.lat, region.lng], {
        icon,
        title: `${region.nameZh} (${region.id})`,
        zIndexOffset: isSelected ? 500 : hasPhoto ? 100 : 0,
      });

      const geoLabel = [region.country, region.subRegion].filter(Boolean).join(' · ');

      marker.bindTooltip(
        `<div style="line-height:1.35;">
           <div style="font-weight:600;color:#F3F1EC;">${region.nameZh}</div>
           <div style="font-size:10px;color:#A1A6B0;">${geoLabel}</div>
           <div style="font-family:monospace;font-size:10px;color:#C8A26A;">${region.id} · ~${(
             region.areaKm2 / 10000
           ).toFixed(1)}万 km²</div>
         </div>`,
        {
          direction: 'top',
          offset: [0, -8],
          className: 'atlas-tooltip',
        }
      );

      marker.on('click', () => {
        onSelectRef.current(region.id);
      });

      marker.addTo(layer);
    }
  }, [regions, selectedRegionId, customPortraits]);

  // Smooth fly to selected region or fit bounds on macro-region change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevMacroFilterRef.current = activeMacroFilter;
      return;
    }

    if (skipNextAutoFlyRef.current) {
      skipNextAutoFlyRef.current = false;
      prevMacroFilterRef.current = activeMacroFilter;
      return;
    }

    if (prevMacroFilterRef.current !== activeMacroFilter) {
      prevMacroFilterRef.current = activeMacroFilter;
      if (activeMacroFilter !== 'all' && regions.length > 1) {
        const bounds = L.latLngBounds(regions.map((r) => [r.lat, r.lng] as [number, number]));
        map.fitBounds(bounds, {
          padding: [56, 56],
          maxZoom: activeMacroFilter === 'guangdong_quad' ? 7 : 6,
          animate: true,
          duration: 0.65,
        });
        return;
      }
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
  }, [selectedRegionId, regions, activeMacroFilter]);

  const handleResetWorld = () => {
    if (activeMacroFilter !== 'all') {
      skipNextAutoFlyRef.current = true;
      onMacroFilterChange('all');
    }
    mapRef.current?.flyTo([28, 72], 3, { duration: 0.65 });
  };

  const handleFocusChina = () => {
    if (activeMacroFilter !== 'all' || selectedRegionId !== 'cn_jiangnan') {
      skipNextAutoFlyRef.current = true;
    }
    onMacroFilterChange('all');
    onSelectRegion('cn_jiangnan');
    mapRef.current?.flyTo([34.5, 105.0], 4, { duration: 0.65 });
  };

  const handleFocusGuangdong = () => {
    if (activeMacroFilter !== 'guangdong_quad' || selectedRegionId !== 'gd_guangfu') {
      skipNextAutoFlyRef.current = true;
    }
    onMacroFilterChange('guangdong_quad');
    onSelectRegion('gd_guangfu');
    mapRef.current?.flyTo([23.0, 113.8], 7, { duration: 0.65 });
  };

  const handleFocusSouthChinaSea = () => {
    if (activeMacroFilter !== 'all') {
      skipNextAutoFlyRef.current = true;
      onMacroFilterChange('all');
    }
    mapRef.current?.flyTo([16.2, 114.2], 4, { duration: 0.65 });
  };

  return (
    <section
      aria-label="全球交互式暗色标准文化地理地图"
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
            全部 {totalRegions} 区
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

      {/* Bottom-left Official South China Sea Standard Inset & Compliance Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[450] hidden flex-col items-start gap-2 sm:flex">
        <SouthChinaSeaInset
          geoData={chinaGeoData}
          onFocusSouthChinaSea={handleFocusSouthChinaSea}
        />
        <div className="pointer-events-auto rounded border border-white/10 bg-[#0B0C0E]/92 px-3 py-2 text-xs text-[#A1A6B0] backdrop-blur-md">
          <span className="text-[#F3F1EC]">文化划分块</span>
          <span aria-hidden="true" className="mx-1.5 text-white/25">
            ·
          </span>
          <span className="font-mono-tabular">~4.5 万 km²</span>
          <span aria-hidden="true" className="mx-1.5 text-white/25">
            ·
          </span>
          <span className="text-[#EFE6D2]">
            中国标准国界 {CHINA_STANDARD_MAP_META.approvalNumber}
          </span>
          <span aria-hidden="true" className="mx-1.5 text-white/25">
            ·
          </span>
          <span className="font-mono-tabular">显示 {regions.length} 区</span>
        </div>
      </div>

      {/* Bottom-right Map Controls */}
      <div className="absolute bottom-8 right-3 z-[450] flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFocusChina}
            title="聚焦中国 22 个省域文化区"
            aria-label="聚焦中国 22 个省域文化区"
            className="flex h-9 items-center gap-1.5 rounded border border-white/15 bg-[#0B0C0E]/92 px-2.5 text-xs font-medium text-[#F3F1EC] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <span className="whitespace-nowrap">中国 22 区</span>
          </button>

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
        </div>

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
