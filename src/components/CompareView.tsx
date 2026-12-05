import { ArrowLeftRight, MapPin } from 'lucide-react';
import { MACRO_REGION_MAP } from '../data/regions';
import type { CustomPortraitStore, RegionProfile } from '../types/atlas';
import {
  formatCoordinates,
  getPortraitKey,
  resolvePortraitUrl,
} from '../utils/atlasUtils';
import { PortraitCard } from './PortraitCard';

interface CompareViewProps {
  regions: RegionProfile[];
  leftRegionId: string;
  rightRegionId: string;
  customPortraits: CustomPortraitStore;
  onChangePair: (leftId: string, rightId: string) => void;
  onInspectOnMap: (regionId: string) => void;
  onOpenLightbox: (regionId: string, slot: 1 | 2 | 3 | 4) => void;
}

const CURATED_PAIRS: { label: string; left: string; right: string }[] = [
  { label: '广府 vs 潮汕（1/4 广东）', left: 'gd_guangfu', right: 'gd_chaoshan' },
  { label: '江南太湖 vs 川渝盆地', left: 'cn_jiangnan', right: 'cn_sichuan' },
  { label: '京津燕赵 vs 天山喀什', left: 'cn_beijing', right: 'cn_xinjiang' },
  { label: '江南太湖 vs 日本关西', left: 'cn_jiangnan', right: 'jp_kansai' },
  { label: '法国巴黎 vs 俄罗斯圣彼得堡', left: 'fr_paris', right: 'ru_petersburg' },
  { label: '土耳其伊斯坦布尔 vs 伊朗伊斯法罕', left: 'tr_istanbul', right: 'ir_isfahan' },
];

export function CompareView({
  regions,
  leftRegionId,
  rightRegionId,
  customPortraits,
  onChangePair,
  onInspectOnMap,
  onOpenLightbox,
}: CompareViewProps) {
  const leftRegion = regions.find((r) => r.id === leftRegionId) ?? regions[0];
  const rightRegion = regions.find((r) => r.id === rightRegionId) ?? regions[1];

  const rows: {
    label: string;
    leftValue: string;
    rightValue: string;
  }[] = [
    {
      label: '大区与地理坐标',
      leftValue: `${MACRO_REGION_MAP[leftRegion.macroRegionId]?.label} · ${formatCoordinates(
        leftRegion.lat,
        leftRegion.lng
      )} · 约 ${(leftRegion.areaKm2 / 10000).toFixed(1)} 万 km²`,
      rightValue: `${MACRO_REGION_MAP[rightRegion.macroRegionId]?.label} · ${formatCoordinates(
        rightRegion.lat,
        rightRegion.lng
      )} · 约 ${(rightRegion.areaKm2 / 10000).toFixed(1)} 万 km²`,
    },
    {
      label: '气候与自然光色',
      leftValue: leftRegion.climate,
      rightValue: rightRegion.climate,
    },
    {
      label: '骨相结构',
      leftValue: leftRegion.craniofacial.boneStructure,
      rightValue: rightRegion.craniofacial.boneStructure,
    },
    {
      label: '五官特征',
      leftValue: leftRegion.craniofacial.features,
      rightValue: rightRegion.craniofacial.features,
    },
    {
      label: '肤质与神采',
      leftValue: leftRegion.craniofacial.skinAndGaze,
      rightValue: rightRegion.craniofacial.skinAndGaze,
    },
    {
      label: '身材比例与骨架',
      leftValue: leftRegion.silhouette.proportion,
      rightValue: rightRegion.silhouette.proportion,
    },
    {
      label: '仪态与织物垂感',
      leftValue: leftRegion.silhouette.postureAndDrape,
      rightValue: rightRegion.silhouette.postureAndDrape,
    },
    {
      label: '文化内涵与历史注记',
      leftValue: `${leftRegion.culture.summary} ${leftRegion.culture.historicalNote}`,
      rightValue: `${rightRegion.culture.summary} ${rightRegion.culture.historicalNote}`,
    },
    {
      label: '审美母题',
      leftValue: leftRegion.culture.aestheticKeywords.join(' · '),
      rightValue: rightRegion.culture.aestheticKeywords.join(' · '),
    },
  ];

  return (
    <main className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 lg:py-10">
      <div className="border-b border-white/10 pb-6">
        <p className="font-mono-tabular text-xs text-[#C8A26A]">
          跨文化区横向对照 · 骨相 · 体态 · 光线与风土
        </p>
        <h1 className="font-editorial mt-2 text-3xl font-semibold text-[#F3F1EC] sm:text-4xl">
          双区美学对照
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A1A6B0]">
          选择任意两个文化地理单元，在同一尺度下并置检视自然光人像、骨相五官差异、仪态织物与风土历史脉络。
        </p>

        {/* Curated Quick Presets */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#707683]">推荐对照：</span>
          {CURATED_PAIRS.map((pair) => {
            const active =
              leftRegion.id === pair.left && rightRegion.id === pair.right;
            return (
              <button
                key={pair.label}
                type="button"
                onClick={() => onChangePair(pair.left, pair.right)}
                className={`whitespace-nowrap rounded border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#0B0C0E]'
                    : 'border-white/10 bg-[#121418] text-[#A1A6B0] hover:border-white/25 hover:text-[#F3F1EC]'
                }`}
              >
                {pair.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selector Bar */}
      <div className="mt-6 grid grid-cols-1 items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <div>
          <label
            htmlFor="compare-left-select"
            className="block text-xs text-[#707683]"
          >
            对照区域 A
          </label>
          <select
            id="compare-left-select"
            value={leftRegion.id}
            onChange={(e) => onChangePair(e.target.value, rightRegion.id)}
            className="mt-1.5 w-full rounded border border-white/15 bg-[#121418] px-3 py-2 text-sm text-[#F3F1EC] focus:border-[#C8A26A] focus:outline-none"
          >
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameZh} · {r.nameEn} ({r.id})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => onChangePair(rightRegion.id, leftRegion.id)}
          aria-label="互换左右对照区域"
          className="mx-auto mt-4 flex h-10 w-10 items-center justify-center rounded border border-white/15 bg-[#121418] text-[#C8A26A] transition-colors hover:border-[#C8A26A] md:mt-5"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>

        <div>
          <label
            htmlFor="compare-right-select"
            className="block text-xs text-[#707683]"
          >
            对照区域 B
          </label>
          <select
            id="compare-right-select"
            value={rightRegion.id}
            onChange={(e) => onChangePair(leftRegion.id, e.target.value)}
            className="mt-1.5 w-full rounded border border-white/15 bg-[#121418] px-3 py-2 text-sm text-[#F3F1EC] focus:border-[#C8A26A] focus:outline-none"
          >
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameZh} · {r.nameEn} ({r.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side Lead Portraits */}
      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
        {[leftRegion, rightRegion].map((region, colIdx) => (
          <div key={`${region.id}-${colIdx}`} className="flex flex-col">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#F3F1EC]">
                  {region.nameZh}
                </h2>
                <p className="font-editorial text-sm italic text-[#9A9FA8]">
                  {region.nameEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInspectOnMap(region.id)}
                className="inline-flex shrink-0 items-center gap-1 text-xs text-[#C8A26A] hover:underline"
              >
                <MapPin className="h-3.5 w-3.5" />
                地图定位
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {([1, 2] as const).map((slot) => {
                const plate = region.portraits[slot - 1];
                const url = resolvePortraitUrl(region, slot, customPortraits);
                const isCustom = Boolean(customPortraits[getPortraitKey(region.id, slot)]);
                return (
                  <PortraitCard
                    key={slot}
                    region={region}
                    plate={plate}
                    imageUrl={url}
                    isCustom={isCustom}
                    onSelect={() => onOpenLightbox(region.id, slot)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Structured Anthropological Comparison Matrix */}
      <section aria-label="双区维度对照表" className="mt-10 border-t border-white/15">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-1 gap-4 border-b border-white/10 py-5 md:grid-cols-[180px_1fr_1fr] md:gap-8"
          >
            <h3 className="font-sans text-xs font-medium text-[#C8A26A]">
              {row.label}
            </h3>
            <p className="text-sm leading-relaxed text-[#E2DFD8]">{row.leftValue}</p>
            <p className="text-sm leading-relaxed text-[#E2DFD8]">{row.rightValue}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
