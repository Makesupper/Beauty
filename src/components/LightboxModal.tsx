import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Download, Upload, X } from 'lucide-react';
import type { CustomPortraitStore, RegionProfile } from '../types/atlas';
import { getPortraitKey, resolvePortraitUrl } from '../utils/atlasUtils';

interface LightboxModalProps {
  region: RegionProfile;
  slot: 1 | 2 | 3 | 4;
  customPortraits: CustomPortraitStore;
  onChangeSlot: (slot: 1 | 2 | 3 | 4) => void;
  onClose: () => void;
  onJumpToUpload: (regionId: string) => void;
}

export function LightboxModal({
  region,
  slot,
  customPortraits,
  onChangeSlot,
  onClose,
  onJumpToUpload,
}: LightboxModalProps) {
  const plate = region.portraits.find((p) => p.slot === slot) ?? region.portraits[0];
  const imageUrl = resolvePortraitUrl(region, slot, customPortraits);
  const customEntry = customPortraits[getPortraitKey(region.id, slot)];

  const goPrev = () => {
    const next = slot === 1 ? 4 : ((slot - 1) as 1 | 2 | 3 | 4);
    onChangeSlot(next);
  };

  const goNext = () => {
    const next = slot === 4 ? 1 : ((slot + 1) as 1 | 2 | 3 | 4);
    onChangeSlot(next);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        onChangeSlot(slot === 1 ? 4 : ((slot - 1) as 1 | 2 | 3 | 4));
      }
      if (e.key === 'ArrowRight') {
        onChangeSlot(slot === 4 ? 1 : ((slot + 1) as 1 | 2 | 3 | 4));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [slot, onChangeSlot, onClose]);

  const handleDownloadPortrait = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `${region.id}_${slot}.jpg`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${region.nameZh} 人像灯箱预览`}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#060709]/95 p-4 backdrop-blur-md sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0F1115] lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* High-contrast Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭灯箱预览"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded border border-white/20 bg-[#0B0C0E]/90 text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left: 3:4 High-Res Frame */}
        <div className="relative flex flex-1 items-center justify-center bg-[#090A0C] p-6 sm:p-8">
          <button
            type="button"
            onClick={goPrev}
            aria-label="上一张人像"
            className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded border border-white/15 bg-[#0B0C0E]/85 text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="aspect-[3/4] max-h-[72vh] w-full max-w-[440px] overflow-hidden rounded border border-white/10 bg-[#121418]">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={`${region.nameZh} · ${plate.title}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full flex-col justify-between p-8"
                style={{
                  background: `linear-gradient(155deg, ${region.palette[2]} 0%, ${region.palette[0]}99 58%, #0F1115 100%)`,
                }}
              >
                <div className="flex items-center justify-between font-mono-tabular text-xs text-[#C8A26A]">
                  <span>FIG. 0{plate.slot} / 04</span>
                  <span>600 × 800 (3:4)</span>
                </div>
                <div>
                  <p className="font-editorial text-3xl text-[#F3F1EC]">{region.nameZh}</p>
                  <p className="mt-2 text-lg text-[#F3F1EC]/85">{plate.title}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#A1A6B0]">
                    当前图位尚未导入本地切分人像。前往「切图与部署」上传{' '}
                    <span className="font-mono-tabular text-[#C8A26A]">
                      {region.id}_{slot <= 2 ? 'a' : 'b'}.jpg
                    </span>{' '}
                    即可自动去白边并填充此图位。
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 font-mono-tabular text-xs text-[#A1A6B0]">
                  assets/portraits/{region.id}/{plate.slot}.jpg
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={goNext}
            aria-label="下一张人像"
            className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded border border-white/15 bg-[#0B0C0E]/85 text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Right: Archival Metadata Sidebar */}
        <div className="flex w-full shrink-0 flex-col justify-between border-t border-white/10 p-6 lg:w-[320px] lg:border-l lg:border-t-0">
          <div>
            <p className="font-mono-tabular text-xs text-[#C8A26A]">
              Fig. 0{slot} / 04 · {region.id}
            </p>
            <h2 className="font-editorial mt-2 text-2xl font-semibold text-[#F3F1EC]">
              {region.nameZh}
            </h2>
            <p className="mt-1 text-sm text-[#D8D5CE]">{plate.title}</p>

            <dl className="mt-6 divide-y divide-white/10 border-y border-white/10 text-xs">
              <div className="py-3">
                <dt className="text-[#707683]">自然光线条件</dt>
                <dd className="mt-1 text-[#F3F1EC]">{plate.lighting}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[#707683]">纪实焦段与景深</dt>
                <dd className="font-mono-tabular mt-1 text-[#F3F1EC]">{plate.lens}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[#707683]">场景与织物语境</dt>
                <dd className="mt-1 text-[#F3F1EC]">{plate.setting}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[#707683]">静态部署路径</dt>
                <dd className="font-mono-tabular mt-1 break-all text-[#A1A6B0]">
                  assets/portraits/{region.id}/{slot}.jpg
                </dd>
              </div>
              {customEntry && (
                <div className="py-3">
                  <dt className="text-[#707683]">切分来源</dt>
                  <dd className="font-mono-tabular mt-1 text-[#C8A26A]">
                    {customEntry.sourceFilename} ({customEntry.width}×{customEntry.height})
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {/* Slot Switcher */}
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 2, 3, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeSlot(s)}
                  className={`font-mono-tabular rounded border py-1.5 text-xs transition-colors ${
                    s === slot
                      ? 'border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#0B0C0E]'
                      : 'border-white/10 bg-[#15181E] text-[#A1A6B0] hover:text-[#F3F1EC]'
                  }`}
                >
                  0{s}
                </button>
              ))}
            </div>

            {imageUrl ? (
              <button
                type="button"
                onClick={handleDownloadPortrait}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded border border-white/15 bg-[#15181E] px-4 py-2 text-xs font-medium text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                <Download className="h-3.5 w-3.5" />
                下载此 3:4 人像 ({slot}.jpg)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToUpload(region.id);
                }}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded bg-[#C8A26A] px-4 py-2 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-[#D5B27E]"
              >
                <Upload className="h-3.5 w-3.5" />
                前往切图工作台导入
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
