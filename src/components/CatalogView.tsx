import { useMemo, useState } from 'react';
import { Columns2, MapPin, Search } from 'lucide-react';
import { CHINA_SUB_REGIONS, MACRO_REGION_MAP, MACRO_REGIONS } from '../data/regions';
import type { CustomPortraitStore, MacroRegionId, RegionProfile } from '../types/atlas';
import {
  filterRegions,
  formatCoordinates,
  getPortraitKey,
  resolvePortraitUrl,
} from '../utils/atlasUtils';
import { PortraitCard } from './PortraitCard';

interface CatalogViewProps {
  regions: RegionProfile[];
  customPortraits: CustomPortraitStore;
  onInspectOnMap: (regionId: string) => void;
  onCompareRegion: (regionId: string) => void;
  onOpenLightbox: (regionId: string, slot: 1 | 2 | 3 | 4) => void;
}

export function CatalogView({
  regions,
  customPortraits,
  onInspectOnMap,
  onCompareRegion,
  onOpenLightbox,
}: CatalogViewProps) {
  const [macroFilter, setMacroFilter] = useState<MacroRegionId | 'all'>('all');
  const [chinaDirFilter, setChinaDirFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const base = filterRegions(regions, macroFilter, searchQuery);
    if (macroFilter === 'china_regions' && chinaDirFilter !== 'all') {
      return base.filter((r) => r.subRegion === chinaDirFilter);
    }
    return base;
  }, [regions, macroFilter, chinaDirFilter, searchQuery]);

  const handleSelectMacro = (macro: MacroRegionId | 'all') => {
    setMacroFilter(macro);
    if (macro !== 'china_regions') {
      setChinaDirFilter('all');
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:py-10">
      {/* Editorial Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="font-mono-tabular text-xs text-[#C8A26A]">
            {regions.length} 个文化地理划分块 · ~4.5 万 km² 基准尺度 · {regions.length * 4} 张 3:4 纪实人像位
          </p>
          <h1 className="font-editorial mt-2 text-3xl font-semibold tracking-tight text-[#F3F1EC] sm:text-4xl">
            全球 {regions.length} 区美学图录
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#A1A6B0]">
            以约四分之一广东省面积为文化观察尺度，细密覆盖中国华东、华南、华中、华北、东北、西南、西北 22 个省域板块以及全球主要国家代表性文化区，记录自然光下真实的人文骨相、体态与风土脉络。
          </p>
        </div>

        {/* Search Input */}
        <div className="w-full lg:w-72">
          <label htmlFor="catalog-search" className="sr-only">
            检索文化区名称、国家、方位或编号
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#707683]"
            />
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="检索区域、国家、华东/西北..."
              className="w-full rounded border border-white/15 bg-[#121418] py-2 pl-9 pr-3 text-sm text-[#F3F1EC] placeholder:text-[#707683] focus:border-[#C8A26A] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Macro-Region Segmented Filter Row */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="按大区筛选图录"
          className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-[#121418] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={macroFilter === 'all'}
            onClick={() => handleSelectMacro('all')}
            className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              macroFilter === 'all'
                ? 'bg-[#C8A26A] text-[#0B0C0E]'
                : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
            }`}
          >
            全部 {regions.length} 区
          </button>
          {MACRO_REGIONS.map((macro) => {
            const active = macroFilter === macro.id;
            return (
              <button
                key={macro.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectMacro(macro.id)}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#C8A26A] text-[#0B0C0E]'
                    : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
                }`}
              >
                {macro.label}
              </button>
            );
          })}
        </div>

        <p className="font-mono-tabular text-xs text-[#A1A6B0]">
          已匹配 {filtered.length} / {regions.length} 区
        </p>
      </div>

      {/* Optional China Directional Sub-Filter */}
      {macroFilter === 'china_regions' && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-[#707683]">中国方位：</span>
          <button
            type="button"
            onClick={() => setChinaDirFilter('all')}
            className={`whitespace-nowrap rounded border px-2.5 py-1 text-xs transition-colors ${
              chinaDirFilter === 'all'
                ? 'border-[#C8A26A] bg-[#C8A26A]/15 text-[#C8A26A]'
                : 'border-white/10 text-[#A1A6B0] hover:text-[#F3F1EC]'
            }`}
          >
            全部方位
          </button>
          {CHINA_SUB_REGIONS.map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => setChinaDirFilter(dir)}
              className={`whitespace-nowrap rounded border px-2.5 py-1 text-xs transition-colors ${
                chinaDirFilter === dir
                  ? 'border-[#C8A26A] bg-[#C8A26A]/15 text-[#C8A26A]'
                  : 'border-white/10 text-[#A1A6B0] hover:text-[#F3F1EC]'
              }`}
            >
              {dir}
            </button>
          ))}
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-12 rounded-lg border border-white/10 bg-[#121418] px-6 py-16 text-center">
          <p className="font-editorial text-xl text-[#F3F1EC]">未找到匹配的文化区域</p>
          <p className="mt-2 text-xs text-[#A1A6B0]">
            尝试清除搜索关键词或切换回「全部 {regions.length} 区」视图。
          </p>
          <button
            type="button"
            onClick={() => {
              setMacroFilter('all');
              setChinaDirFilter('all');
              setSearchQuery('');
            }}
            className="mt-5 rounded border border-[#C8A26A] px-4 py-2 text-xs font-medium text-[#C8A26A] transition-colors hover:bg-[#C8A26A] hover:text-[#0B0C0E]"
          >
            重置筛选
          </button>
        </div>
      ) : (
        <div
          data-testid="catalog-grid"
          className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {filtered.map((region) => {
            const macro = MACRO_REGION_MAP[region.macroRegionId];
            const leadPlate = region.portraits[0];
            const leadUrl = resolvePortraitUrl(region, 1, customPortraits);
            const isCustom = Boolean(customPortraits[getPortraitKey(region.id, 1)]);
            const loadedSlots = ([1, 2, 3, 4] as const).filter((s) =>
              Boolean(resolvePortraitUrl(region, s, customPortraits))
            ).length;

            return (
              <article
                key={region.id}
                className="flex flex-col border-b border-white/10 pb-6"
              >
                <PortraitCard
                  region={region}
                  plate={leadPlate}
                  imageUrl={leadUrl}
                  isCustom={isCustom}
                  onSelect={() => onOpenLightbox(region.id, 1)}
                />

                {/* Clean Unboxed Metadata */}
                <div className="mt-4 flex items-center gap-1.5 text-[11px] text-[#A1A6B0]">
                  <span className="text-[#C8A26A]">
                    {region.country && region.subRegion
                      ? `${region.country}·${region.subRegion}`
                      : macro?.shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{region.id}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">已入库 {loadedSlots}/4</span>
                </div>

                <h2 className="font-editorial mt-1.5 text-xl font-semibold text-[#F3F1EC]">
                  {region.nameZh}
                </h2>
                <p className="font-editorial text-xs italic text-[#707683]">
                  {region.nameEn}
                </p>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#D8D5CE]">
                  {region.headline}
                </p>

                <p className="font-mono-tabular mt-2 text-[11px] text-[#707683]">
                  {formatCoordinates(region.lat, region.lng)} · 约{' '}
                  {(region.areaKm2 / 10000).toFixed(1)} 万 km²
                </p>

                <div className="mt-4 flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onInspectOnMap(region.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3F1EC] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#C8A26A] hover:decoration-[#C8A26A]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#C8A26A]" />
                    在地图查看档案
                  </button>
                  <span aria-hidden="true" className="text-white/20">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => onCompareRegion(region.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#A1A6B0] transition-colors hover:text-[#F3F1EC]"
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    双区对照
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
