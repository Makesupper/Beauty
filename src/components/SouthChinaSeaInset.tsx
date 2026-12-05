import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  CHINA_STANDARD_MAP_META,
  buildInsetSvgPath,
  projectToSouthChinaSeaInset,
  type GeoJsonFeatureCollection,
} from '../utils/chinaMapCompliance';

interface SouthChinaSeaInsetProps {
  geoData: GeoJsonFeatureCollection | null;
  onFocusSouthChinaSea: () => void;
}

const INSET_W = 112;
const INSET_H = 144;
// Coastal & island provinces visible in the standard South China Sea inset box
const INSET_PROVINCE_CODES = new Set([
  '440000', // 广东省
  '450000', // 广西壮族自治区
  '460000', // 海南省
  '350000', // 福建省
  '710000', // 台湾省
  '810000', // 香港特别行政区
  '820000', // 澳门特别行政区
]);

export function SouthChinaSeaInset({
  geoData,
  onFocusSouthChinaSea,
}: SouthChinaSeaInsetProps) {
  const [collapsed, setCollapsed] = useState(false);

  const paths = useMemo(() => {
    if (!geoData) return null;
    const landPaths: string[] = [];
    let tenDashPath = '';

    for (const feature of geoData.features) {
      const code = String(feature.properties.adcode);
      if (code === '100000_JD') {
        tenDashPath = buildInsetSvgPath(feature, INSET_W, INSET_H);
      } else if (INSET_PROVINCE_CODES.has(code)) {
        const d = buildInsetSvgPath(feature, INSET_W, INSET_H);
        if (d) landPaths.push(d);
      }
    }

    const [scsX, scsY] = projectToSouthChinaSeaInset(114.2, 12.2, INSET_W, INSET_H);
    const [hnX, hnY] = projectToSouthChinaSeaInset(109.7, 19.2, INSET_W, INSET_H);
    const [twX, twY] = projectToSouthChinaSeaInset(121.0, 23.6, INSET_W, INSET_H);

    return { landPaths, tenDashPath, scsX, scsY, hnX, hnY, twX, twY };
  }, [geoData]);

  if (!paths) return null;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label="展开南海诸岛附图"
        className="pointer-events-auto flex items-center gap-1.5 rounded border border-[#C8A26A]/35 bg-[#0B0C0E]/92 px-2.5 py-1.5 text-[11px] font-medium text-[#EFE6D2] backdrop-blur-md transition-colors hover:border-[#C8A26A]"
      >
        <span>南海诸岛附图</span>
        <ChevronUp className="h-3.5 w-3.5 text-[#C8A26A]" />
      </button>
    );
  }

  return (
    <div
      data-testid="south-china-sea-inset"
      aria-label="中国南海诸岛标准附图"
      className="pointer-events-auto overflow-hidden rounded border border-[#C8A26A]/40 bg-[#0B0C0E]/94 shadow-lg backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-2 py-1">
        <span className="text-[10px] font-medium tracking-wide text-[#EFE6D2]">
          南海诸岛
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="收起南海诸岛附图"
          aria-label="收起南海诸岛附图"
          className="text-[#A1A6B0] transition-colors hover:text-[#F3F1EC]"
        >
          <ChevronDown className="h-3 w-3" />
        </button>
      </div>

      <button
        type="button"
        onClick={onFocusSouthChinaSea}
        title="查看华南与南海诸岛区域"
        className="group relative block bg-[#090C11] focus-visible:outline-1 focus-visible:outline-[#C8A26A]"
      >
        <svg
          width={INSET_W}
          height={INSET_H}
          viewBox={`0 0 ${INSET_W} ${INSET_H}`}
          className="block"
          role="img"
          aria-label="南海诸岛与十段线标准示意图"
        >
          {/* Subtle graticule */}
          <line
            x1="0"
            y1={INSET_H * 0.35}
            x2={INSET_W}
            y2={INSET_H * 0.35}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.6"
          />
          <line
            x1="0"
            y1={INSET_H * 0.7}
            x2={INSET_W}
            y2={INSET_H * 0.7}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.6"
          />
          <line
            x1={INSET_W * 0.5}
            y1="0"
            x2={INSET_W * 0.5}
            y2={INSET_H}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.6"
          />

          {/* Southern China, Hainan & Taiwan Province (uniform provincial fill) */}
          {paths.landPaths.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="rgba(200, 162, 106, 0.22)"
              stroke="rgba(200, 162, 106, 0.72)"
              strokeWidth="0.8"
            />
          ))}

          {/* Official South China Sea Ten-Dash Line (100000_JD) */}
          {paths.tenDashPath && (
            <path
              d={paths.tenDashPath}
              fill="#C8A26A"
              stroke="#C8A26A"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          )}

          {/* Micro Archival Labels */}
          <text
            x={paths.hnX}
            y={paths.hnY + 2}
            textAnchor="middle"
            fill="#A1A6B0"
            fontSize="6.5"
          >
            海南
          </text>
          <text
            x={paths.twX - 2}
            y={paths.twY + 2}
            textAnchor="middle"
            fill="#A1A6B0"
            fontSize="6.5"
          >
            台湾
          </text>
          <text
            x={paths.scsX}
            y={paths.scsY}
            textAnchor="middle"
            fill="#EFE6D2"
            fontSize="7.5"
            letterSpacing="0.5"
          >
            南海诸岛
          </text>
        </svg>

        <div className="border-t border-white/10 bg-[#0B0C0E]/90 px-1.5 py-0.5 text-center font-mono text-[8.5px] text-[#A1A6B0] group-hover:text-[#C8A26A]">
          {CHINA_STANDARD_MAP_META.approvalNumber}
        </div>
      </button>
    </div>
  );
}
