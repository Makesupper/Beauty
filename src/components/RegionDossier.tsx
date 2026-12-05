import { useState } from 'react';
import { ArrowLeft, ArrowRight, Columns2, Upload } from 'lucide-react';
import { MACRO_REGION_MAP } from '../data/regions';
import type { CustomPortraitStore, RegionProfile } from '../types/atlas';
import {
  formatCoordinates,
  getPortraitKey,
  resolvePortraitUrl,
} from '../utils/atlasUtils';
import { PortraitCard } from './PortraitCard';

type DossierTab = 'craniofacial' | 'silhouette' | 'culture';

interface RegionDossierProps {
  region: RegionProfile;
  regionIndex: number;
  totalRegions: number;
  allRegions: RegionProfile[];
  customPortraits: CustomPortraitStore;
  onSelectRegion: (regionId: string) => void;
  onOpenLightbox: (regionId: string, slot: 1 | 2 | 3 | 4) => void;
  onCompareWithRegion: (regionId: string) => void;
  onOpenWorkbenchForRegion: (regionId: string) => void;
}

const TABS: { id: DossierTab; label: string }[] = [
  { id: 'craniofacial', label: '骨相五官' },
  { id: 'silhouette', label: '身材体态' },
  { id: 'culture', label: '文化内涵' },
];

export function RegionDossier({
  region,
  regionIndex,
  totalRegions,
  allRegions,
  customPortraits,
  onSelectRegion,
  onOpenLightbox,
  onCompareWithRegion,
  onOpenWorkbenchForRegion,
}: RegionDossierProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('craniofacial');

  const macro = MACRO_REGION_MAP[region.macroRegionId];
  const prevRegion = allRegions[(regionIndex - 1 + totalRegions) % totalRegions];
  const nextRegion = allRegions[(regionIndex + 1) % totalRegions];

  return (
    <aside
      aria-label="当前文化区美学档案"
      className="flex w-full shrink-0 flex-col border-t border-white/10 bg-[#0F1115] lg:h-full lg:w-[480px] lg:border-l lg:border-t-0 xl:w-[530px]"
    >
      {/* Top Quick Region Selector Strip */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-[#A1A6B0]">
          <span className="font-mono-tabular text-[#C8A26A]">
            {String(regionIndex + 1).padStart(2, '0')} / {totalRegions}
          </span>
          <span aria-hidden="true">·</span>
          <label htmlFor="quick-region-select" className="sr-only">
            切换文化区域
          </label>
          <select
            id="quick-region-select"
            value={region.id}
            onChange={(e) => onSelectRegion(e.target.value)}
            className="max-w-[200px] truncate rounded border border-white/10 bg-[#15181E] px-2.5 py-1 text-xs text-[#F3F1EC] focus:border-[#C8A26A] focus:outline-none"
          >
            {allRegions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nameZh} ({item.id})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSelectRegion(prevRegion.id)}
            aria-label={`上一区：${prevRegion.nameZh}`}
            className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#A1A6B0] transition-colors hover:border-[#C8A26A]/60 hover:text-[#F3F1EC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectRegion(nextRegion.id)}
            aria-label={`下一区：${nextRegion.nameZh}`}
            className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#A1A6B0] transition-colors hover:border-[#C8A26A]/60 hover:text-[#F3F1EC]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Monograph Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
        {/* Clean Unboxed Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A1A6B0]">
          <span className="text-[#C8A26A]">
            {region.country && region.subRegion
              ? `${region.country} · ${region.subRegion}`
              : macro?.label ?? region.macroRegionId}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{formatCoordinates(region.lat, region.lng)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            约 {(region.areaKm2 / 10000).toFixed(1)} 万 km²
          </span>
        </div>

        {/* Region Title */}
        <div className="mt-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#F3F1EC] sm:text-3xl">
              {region.nameZh}
            </h1>
            <p className="font-editorial text-sm italic text-[#9A9FA8]">
              {region.nameEn}
            </p>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#D8D5CE] sm:text-sm">
            {region.headline}
          </p>
        </div>

        {/* Geographic Context Hairline Block */}
        <dl className="mt-3.5 grid grid-cols-2 gap-4 border-y border-white/10 py-2.5 text-xs">
          <div>
            <dt className="text-[#707683]">气候与自然光色</dt>
            <dd className="mt-0.5 text-[#D8D5CE]">{region.climate}</dd>
          </div>
          <div>
            <dt className="text-[#707683]">文化脉络</dt>
            <dd className="mt-0.5 text-[#D8D5CE]">{region.culturalRoot}</dd>
          </div>
        </dl>

        {/* 4-Portrait 3:4 Documentary Gallery */}
        <div className="mt-4">
          <div className="mb-2.5 flex items-baseline justify-between gap-2">
            <h2 className="font-editorial text-base font-medium text-[#F3F1EC] sm:text-lg">
              纪实自然光人像 · 3:4 画廊
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#707683]">
              assets/portraits/{region.id}/1~4.jpg
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {region.portraits.map((plate) => {
              const url = resolvePortraitUrl(region, plate.slot, customPortraits);
              const isCustom = Boolean(customPortraits[getPortraitKey(region.id, plate.slot)]);
              return (
                <PortraitCard
                  key={plate.slot}
                  region={region}
                  plate={plate}
                  imageUrl={url}
                  isCustom={isCustom}
                  onSelect={() => onOpenLightbox(region.id, plate.slot)}
                />
              );
            })}
          </div>
        </div>

        {/* Three Anthropological & Aesthetic Pillars */}
        <div className="mt-7 border-t border-white/10 pt-5">
          <div
            role="tablist"
            aria-label="美学维度切换"
            className="flex items-center gap-1 rounded-md border border-white/10 bg-[#14171D] p-1"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#C8A26A] text-[#0B0C0E]'
                      : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#D8D5CE]">
            {activeTab === 'craniofacial' && (
              <>
                <p className="text-[#F3F1EC]">{region.craniofacial.summary}</p>
                <dl className="divide-y divide-white/10 border-t border-white/10 text-xs">
                  <div className="py-3">
                    <dt className="text-[#707683]">骨相结构</dt>
                    <dd className="mt-1 leading-relaxed text-[#D8D5CE]">
                      {region.craniofacial.boneStructure}
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-[#707683]">五官特征</dt>
                    <dd className="mt-1 leading-relaxed text-[#D8D5CE]">
                      {region.craniofacial.features}
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-[#707683]">肤质与神采</dt>
                    <dd className="mt-1 leading-relaxed text-[#D8D5CE]">
                      {region.craniofacial.skinAndGaze}
                    </dd>
                  </div>
                </dl>
              </>
            )}

            {activeTab === 'silhouette' && (
              <>
                <p className="text-[#F3F1EC]">{region.silhouette.summary}</p>
                <dl className="divide-y divide-white/10 border-t border-white/10 text-xs">
                  <div className="py-3">
                    <dt className="text-[#707683]">比例与骨架</dt>
                    <dd className="mt-1 leading-relaxed text-[#D8D5CE]">
                      {region.silhouette.proportion}
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-[#707683]">仪态与织物垂感</dt>
                    <dd className="mt-1 leading-relaxed text-[#D8D5CE]">
                      {region.silhouette.postureAndDrape}
                    </dd>
                  </div>
                </dl>
              </>
            )}

            {activeTab === 'culture' && (
              <>
                <p className="text-[#F3F1EC]">{region.culture.summary}</p>
                <div className="border-t border-white/10 pt-3 text-xs">
                  <p className="text-[#707683]">历史与风土注记</p>
                  <p className="mt-1 leading-relaxed text-[#D8D5CE]">
                    {region.culture.historicalNote}
                  </p>
                </div>
                <div className="border-t border-white/10 pt-3 text-xs">
                  <p className="text-[#707683]">审美母题</p>
                  <p className="mt-1.5 text-[#C8A26A]">
                    {region.culture.aestheticKeywords.join('  ·  ')}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#0B0C0E] px-5 py-3">
        <button
          type="button"
          onClick={() => onCompareWithRegion(region.id)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
        >
          <Columns2 className="h-3.5 w-3.5" />
          加入双区对照
        </button>

        <button
          type="button"
          onClick={() => onOpenWorkbenchForRegion(region.id)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-[#C8A26A]/45 bg-[#C8A26A]/10 px-3 py-1.5 text-xs font-medium text-[#C8A26A] transition-colors hover:bg-[#C8A26A]/20"
        >
          <Upload className="h-3.5 w-3.5" />
          切分导入本区拼图
        </button>
      </div>
    </aside>
  );
}
