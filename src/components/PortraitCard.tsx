import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { PortraitPlateSpec, RegionProfile } from '../types/atlas';

interface PortraitCardProps {
  region: RegionProfile;
  plate: PortraitPlateSpec;
  imageUrl: string | null;
  isCustom?: boolean;
  compact?: boolean;
  onSelect: () => void;
}

export function PortraitCard({
  region,
  plate,
  imageUrl,
  isCustom = false,
  compact = false,
  onSelect,
}: PortraitCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = Boolean(imageUrl) && failedSrc !== imageUrl;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`查看 ${region.nameZh} 第 ${plate.slot} 张人像：${plate.title}`}
      className="group relative block aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/10 bg-[#121418] text-left transition-colors hover:border-[#C8A26A]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A26A]"
    >
      {showPhoto && imageUrl ? (
        <>
          <img
            src={imageUrl}
            alt={`${region.nameZh} · ${plate.title}（${plate.lighting}）`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailedSrc(imageUrl)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
          />
        </>
      ) : (
        <div
          className="relative flex h-full w-full flex-col justify-between p-3.5 sm:p-4"
          style={{
            background: `linear-gradient(155deg, ${region.palette[2]} 0%, ${region.palette[0]}99 58%, #0F1115 100%)`,
          }}
        >
          {/* Subtle optical framing reticle SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 320"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            fill="none"
          >
            <rect x="14" y="14" width="212" height="292" stroke="#F3F1EC" strokeWidth="0.6" />
            <circle cx="120" cy="128" r="52" stroke={region.palette[1]} strokeWidth="0.7" strokeDasharray="3 4" />
            <line x1="120" y1="62" x2="120" y2="194" stroke="#F3F1EC" strokeWidth="0.4" opacity="0.45" />
            <line x1="56" y1="128" x2="184" y2="128" stroke="#F3F1EC" strokeWidth="0.4" opacity="0.45" />
          </svg>

          <div className="relative z-10 flex items-center justify-between text-[11px] text-[#F3F1EC]/75">
            <span className="font-mono-tabular">Fig. 0{plate.slot}</span>
            <span className="font-mono-tabular text-[#C8A26A]">3:4</span>
          </div>

          {!compact && (
            <div className="relative z-10 my-auto py-2">
              <div className="mb-2 flex items-center gap-1.5" aria-hidden="true">
                {region.palette.map((hex) => (
                  <span
                    key={hex}
                    className="h-2 w-5 rounded-[1px] border border-white/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <p className="font-editorial text-base leading-snug text-[#F3F1EC] sm:text-lg">
                {plate.title}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#F3F1EC]/70">
                {plate.setting}
              </p>
            </div>
          )}

          <div className="relative z-10 border-t border-white/10 pt-2 text-[10px] text-[#A1A6B0]">
            <p className="truncate">{plate.lighting}</p>
            <p className="font-mono-tabular mt-0.5 truncate text-[#707683]">
              {plate.lens} · 待导入 {region.id}/{plate.slot}.jpg
            </p>
          </div>
        </div>
      )}

      {/* Overlay caption for loaded photographs */}
      {showPhoto && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 p-3">
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10px] text-[#C8A26A]">
              Fig. 0{plate.slot}
              {isCustom ? ' · 已切分导入' : ' · 纪实样本'}
            </p>
            <p className="truncate text-xs font-medium text-[#F3F1EC] sm:text-sm">
              {plate.title}
            </p>
            {!compact && (
              <p className="truncate text-[11px] text-[#D1D5DB]/80">
                {plate.lighting} · {plate.lens}
              </p>
            )}
          </div>
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/20 bg-black/50 text-[#F3F1EC] opacity-0 transition-opacity group-hover:opacity-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </span>
        </div>
      )}
    </button>
  );
}
