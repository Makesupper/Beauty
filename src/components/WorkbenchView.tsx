import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FolderOpen,
  MapPin,
  Scissors,
  Trash2,
} from 'lucide-react';
import { MACRO_REGIONS } from '../data/regions';
import type { CustomPortraitStore, MacroRegionId, RegionProfile } from '../types/atlas';
import {
  computeAtlasProgress,
  generateRegionsJson,
  generateSliceScript,
  getPortraitKey,
  resolvePortraitUrl,
} from '../utils/atlasUtils';
import {
  runSyntheticDiptychDemo,
  sliceGridFileInBrowser,
  type SliceBatchReport,
} from '../utils/browserSlicer';

interface WorkbenchViewProps {
  regions: RegionProfile[];
  initialRegionId: string;
  customPortraits: CustomPortraitStore;
  onApplySlicedOutputs: (reports: SliceBatchReport[]) => void;
  onClearCustomPortraits: () => void;
  onInspectRegionOnMap: (regionId: string) => void;
}

const DEPLOY_COMMANDS = `# 1. 自动去白边切分全部 1x2 / 2x2 拼图（输出 96 张 3:4 竖幅图）
bash slice_grids_v2.sh

# 2. 检查 24 个目录是否均已生成 4 张图（应输出 96）
find assets/portraits -name "*.jpg" | wc -l

# 3. 本地静态预览
python3 -m http.server 8080

# 4. 忽略未切分原图并推送至 GitHub Pages
cat << 'EOF' > .gitignore
.DS_Store
grids/
EOF

git init -b main
git add .
git commit -m "feat: World Beauty Atlas MVP (24 regions, 96 portraits)"
git remote add origin https://github.com/<你的用户名>/WorldBeautyAtlas.git
git push -u origin main`;

const HANDOFF_PROMPT = `这是一个纯静态的世界美学图鉴 Web 应用（index.html + regions.json + public/geo/china-standard-100000.json + assets/portraits/<region_id>/1~4.jpg）。地图基于 Leaflet + 高德中文标准底图，叠加中国标准国界与南海十段线（GS(2024)0650号）及南海诸岛附图，按约 1/4 广东省（~4.5 万 km²）粒度覆盖全球 76 区（含中国华东南西北 22 省域块），每区展示 4 张 3:4 竖幅纪实自然光人像、骨相五官、身材体态及文化内涵。请基于现有静态结构继续优化并保持可直接部署到 GitHub Pages。`;

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function WorkbenchView({
  regions,
  initialRegionId,
  customPortraits,
  onApplySlicedOutputs,
  onClearCustomPortraits,
  onInspectRegionOnMap,
}: WorkbenchViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fallbackRegionId, setFallbackRegionId] = useState(initialRegionId);
  const [fallbackHalf, setFallbackHalf] = useState<'a' | 'b' | 'all'>('a');
  const [trimPercent, setTrimPercent] = useState(2);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentReports, setRecentReports] = useState<SliceBatchReport[]>([]);
  const [copiedBlock, setCopiedBlock] = useState<'deploy' | 'prompt' | null>(null);
  const [matrixMacro, setMatrixMacro] = useState<MacroRegionId | 'all'>('all');

  const progress = computeAtlasProgress(regions, customPortraits);
  const validRegionIds = regions.map((r) => r.id);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setErrorMessage(null);
    const reports: SliceBatchReport[] = [];

    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) {
          continue;
        }
        const report = await sliceGridFileInBrowser(
          file,
          validRegionIds,
          fallbackRegionId,
          fallbackHalf,
          trimPercent
        );
        reports.push(report);
      }

      if (reports.length === 0) {
        setErrorMessage('未检测到有效图片文件，请选择 JPG / PNG / WebP 格式的 1×2 或 2×2 拼图。');
      } else {
        onApplySlicedOutputs(reports);
        setRecentReports((prev) => [...reports, ...prev].slice(0, 12));
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '切分图片时发生异常，请重试。');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRunDemoSlice = () => {
    setErrorMessage(null);
    const targetRegion =
      regions.find((r) => r.id === fallbackRegionId) ??
      regions.find((r) => r.id === 'gd_chaoshan') ??
      regions[1];
    const half = fallbackHalf === 'b' ? 'b' : 'a';
    const report = runSyntheticDiptychDemo(targetRegion, half, trimPercent);
    onApplySlicedOutputs([report]);
    setRecentReports((prev) => [report, ...prev].slice(0, 12));
  };

  const handleCopy = async (text: string, block: 'deploy' | 'prompt') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBlock(block);
      window.setTimeout(() => setCopiedBlock(null), 2000);
    } catch {
      setCopiedBlock(null);
    }
  };

  const handleDownloadSlice = (dataUrl: string, regionId: string, slot: number) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${regionId}_${slot}.jpg`;
    a.click();
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:py-10">
      {/* Header & Progress Overview */}
      <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="font-mono-tabular text-xs text-[#C8A26A]">
            浏览器端 1×2 / 2×2 自动去白边切图 · GitHub Pages 静态发布套件
          </p>
          <h1 className="font-editorial mt-2 text-3xl font-semibold text-[#F3F1EC] sm:text-4xl">
            拼图切分与部署工作台
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#A1A6B0]">
            直接拖入按{' '}
            <span className="font-mono-tabular text-[#F3F1EC]">&lt;region_id&gt;_a.jpg</span> /{' '}
            <span className="font-mono-tabular text-[#F3F1EC]">_b.jpg</span>{' '}
            命名的二分竖幅或四宫格拼图，自动裁切白边并输出 600×800（3:4，质量 92）人像实时注入地图图鉴；同时支持一键导出{' '}
            <span className="font-mono-tabular text-[#F3F1EC]">regions.json</span> 与 macOS 零依赖{' '}
            <span className="font-mono-tabular text-[#F3F1EC]">slice_grids_v2.sh</span>。
          </p>
        </div>

        {/* Quantitative Metrics Strip (Clean Unboxed Hairline Columns) */}
        <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-4 lg:border-t-0 lg:pt-0">
          <div>
            <dt className="text-xs text-[#707683]">人像图位进度</dt>
            <dd
              data-testid="portrait-progress-count"
              className="font-mono-tabular mt-1 text-2xl font-medium text-[#F3F1EC]"
            >
              {progress.populated}
              <span className="text-sm text-[#707683]"> / {progress.total}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#707683]">已覆盖文化区</dt>
            <dd className="font-mono-tabular mt-1 text-2xl font-medium text-[#F3F1EC]">
              {progress.regionsWithPhotos}
              <span className="text-sm text-[#707683]"> / {regions.length}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#707683]">本次切分导入</dt>
            <dd className="font-mono-tabular mt-1 text-2xl font-medium text-[#C8A26A]">
              {progress.customCount}
            </dd>
          </div>
        </dl>
      </div>

      {/* Main Split: Left Browser Slicer + Right Export & CLI Handoff */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Section 1: In-Browser Auto-Slicer */}
        <section
          aria-label="浏览器端拼图自动切分"
          className="rounded-lg border border-white/10 bg-[#121418] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#F3F1EC]">
                01. 浏览器端 1×2 / 2×2 自动切图
              </h2>
              <p className="mt-1 text-xs text-[#A1A6B0]">
                自动识别文件名中的区域 ID（如 gd_chaoshan_a.jpg → 1–2 号位，_b.jpg → 3–4 号位）
              </p>
            </div>
            {progress.customCount > 0 && (
              <button
                type="button"
                onClick={onClearCustomPortraits}
                className="inline-flex items-center gap-1.5 text-xs text-[#A1A6B0] transition-colors hover:text-[#F3F1EC]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空已导入切片
              </button>
            )}
          </div>

          {/* Slicer Controls */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="slicer-fallback-region"
                className="block text-xs text-[#707683]"
              >
                默认目标区域（未命中文件名时）
              </label>
              <select
                id="slicer-fallback-region"
                value={fallbackRegionId}
                onChange={(e) => setFallbackRegionId(e.target.value)}
                className="mt-1.5 w-full rounded border border-white/15 bg-[#0B0C0E] px-2.5 py-2 text-xs text-[#F3F1EC] focus:border-[#C8A26A] focus:outline-none"
              >
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nameZh} ({r.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="slicer-fallback-half"
                className="block text-xs text-[#707683]"
              >
                默认切分位置
              </label>
              <select
                id="slicer-fallback-half"
                value={fallbackHalf}
                onChange={(e) =>
                  setFallbackHalf(e.target.value as 'a' | 'b' | 'all')
                }
                className="mt-1.5 w-full rounded border border-white/15 bg-[#0B0C0E] px-2.5 py-2 text-xs text-[#F3F1EC] focus:border-[#C8A26A] focus:outline-none"
              >
                <option value="a">_a 二分图 → 1–2 号位</option>
                <option value="b">_b 二分图 → 3–4 号位</option>
                <option value="all">2×2 四宫格 → 1–4 号位</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="slicer-trim-pct"
                className="flex items-center justify-between text-xs text-[#707683]"
              >
                <span>去白边内缩比例</span>
                <span className="font-mono-tabular text-[#C8A26A]">{trimPercent}%</span>
              </label>
              <input
                id="slicer-trim-pct"
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={trimPercent}
                onChange={(e) => setTrimPercent(Number(e.target.value))}
                className="mt-3 w-full accent-[#C8A26A]"
              />
            </div>
          </div>

          {/* Dropzone & Actions */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className="mt-5 flex flex-col items-center justify-center rounded-md border border-dashed border-white/20 bg-[#0B0C0E]/70 px-6 py-9 text-center transition-colors hover:border-[#C8A26A]/60"
          >
            <FolderOpen className="h-7 w-7 text-[#C8A26A]" />
            <p className="mt-3 text-sm font-medium text-[#F3F1EC]">
              拖放一张或多张原始 1×2 / 2×2 拼图到此处
            </p>
            <p className="font-mono-tabular mt-1 text-xs text-[#707683]">
              输出规格：600×800 px · 3:4 竖幅 · JPEG Quality 92 · 约 80–130 KB/张
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              aria-label="选择拼图文件"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="sr-only"
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded bg-[#C8A26A] px-4 py-2 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-[#D5B27E] disabled:opacity-50"
              >
                <Scissors className="h-3.5 w-3.5" />
                {isProcessing ? '正在自动切分...' : '选择拼图文件'}
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRunDemoSlice}
                className="inline-flex items-center gap-2 rounded border border-white/15 bg-[#15181E] px-4 py-2 text-xs font-medium text-[#F3F1EC] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                测试自动切分样本（1×2 模拟）
              </button>
            </div>

            {errorMessage && (
              <p role="alert" className="mt-4 text-xs text-amber-300">
                {errorMessage}
              </p>
            )}
          </div>

          {/* Recent Sliced Output Preview */}
          {recentReports.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="text-xs font-medium text-[#C8A26A]">
                最近切分结果（已实时写入地图图鉴）
              </h3>
              <div className="mt-3 space-y-4">
                {recentReports.slice(0, 3).map((report, idx) => (
                  <div
                    key={`${report.filename}-${idx}`}
                    className="border-b border-white/10 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular text-[#F3F1EC]">
                        {report.filename} · [{report.detectedLayout}] → {report.regionId}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectRegionOnMap(report.regionId)}
                        className="inline-flex items-center gap-1 text-[#C8A26A] hover:underline"
                      >
                        <MapPin className="h-3 w-3" />
                        前往地图查看效果
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {report.outputs.map((out) => (
                        <div key={`${out.regionId}-${out.slot}`} className="flex flex-col">
                          <div className="aspect-[3/4] overflow-hidden rounded border border-white/10 bg-[#0B0C0E]">
                            <img
                              src={out.entry.dataUrl}
                              alt={`${out.regionId} ${out.slot}.jpg 切分结果`}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-mono-tabular text-[#A1A6B0]">
                              {out.slot}.jpg
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadSlice(
                                  out.entry.dataUrl,
                                  out.regionId,
                                  out.slot
                                )
                              }
                              className="text-[#C8A26A] hover:underline"
                            >
                              保存
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Export Static Assets & GitHub Pages Guide */}
        <section
          aria-label="静态文件导出与 GitHub Pages 上线"
          className="flex flex-col gap-6 rounded-lg border border-white/10 bg-[#121418] p-6"
        >
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F3F1EC]">
              02. 导出脚本与 GitHub Pages 发布
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#A1A6B0]">
              直接下载配套结构化数据与 macOS 零依赖 <span className="font-mono-tabular">sips</span> 批处理脚本，无缝衔接 Cursor / VS Code 或本地终端。
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  triggerTextDownload(
                    'regions.json',
                    generateRegionsJson(regions),
                    'application/json'
                  )
                }
                className="flex items-center justify-between rounded border border-white/15 bg-[#0B0C0E] px-3.5 py-2.5 text-left transition-colors hover:border-[#C8A26A]"
              >
                <div className="flex items-center gap-2.5">
                  <FileJson className="h-4 w-4 text-[#C8A26A]" />
                  <div>
                    <p className="font-mono-tabular text-xs font-medium text-[#F3F1EC]">
                      regions.json
                    </p>
                    <p className="text-[11px] text-[#707683]">
                      {regions.length} 区完整结构化数据
                    </p>
                  </div>
                </div>
                <Download className="h-3.5 w-3.5 text-[#A1A6B0]" />
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerTextDownload(
                    'slice_grids_v2.sh',
                    generateSliceScript(),
                    'text/x-shellscript'
                  )
                }
                className="flex items-center justify-between rounded border border-white/15 bg-[#0B0C0E] px-3.5 py-2.5 text-left transition-colors hover:border-[#C8A26A]"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode2 className="h-4 w-4 text-[#C8A26A]" />
                  <div>
                    <p className="font-mono-tabular text-xs font-medium text-[#F3F1EC]">
                      slice_grids_v2.sh
                    </p>
                    <p className="text-[11px] text-[#707683]">macOS sips 自动切图</p>
                  </div>
                </div>
                <Download className="h-3.5 w-3.5 text-[#A1A6B0]" />
              </button>
            </div>
          </div>

          {/* Local CLI & GitHub Pages Steps */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-[#F3F1EC]">
                本地切分与 GitHub Pages 上线命令
              </h3>
              <button
                type="button"
                onClick={() => void handleCopy(DEPLOY_COMMANDS, 'deploy')}
                className="inline-flex items-center gap-1.5 text-xs text-[#C8A26A] hover:underline"
              >
                {copiedBlock === 'deploy' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    复制命令
                  </>
                )}
              </button>
            </div>
            <pre className="font-mono-tabular mt-2.5 overflow-x-auto rounded border border-white/10 bg-[#0B0C0E] p-3.5 text-[11px] leading-relaxed text-[#D8D5CE]">
              {DEPLOY_COMMANDS}
            </pre>
            <p className="mt-2.5 text-[11px] leading-relaxed text-[#707683]">
              推送后进入仓库 Settings → Pages，Source 选择 Deploy from a branch，Branch 选 main 与 / (root) 保存即可上线。
            </p>
          </div>

          {/* Cursor / Claude Code Handoff Context */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-[#F3F1EC]">
                Phase 2 开发接力上下文
              </h3>
              <button
                type="button"
                onClick={() => void handleCopy(HANDOFF_PROMPT, 'prompt')}
                className="inline-flex items-center gap-1.5 text-xs text-[#C8A26A] hover:underline"
              >
                {copiedBlock === 'prompt' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    复制接力词
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 rounded border border-white/10 bg-[#0B0C0E] p-3 text-xs leading-relaxed text-[#A1A6B0]">
              {HANDOFF_PROMPT}
            </p>
          </div>
        </section>
      </div>

      {/* Section 3: Complete 76-Region Naming & Asset Matrix */}
      <section aria-label="全区拼图命名对照与入库矩阵" className="mt-10 border-t border-white/15 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F3F1EC]">
              03. {regions.length} 区拼图命名对照表（{regions.length * 2} 组 1×2 →{' '}
              {regions.length * 4} 张 3:4 人像）
            </h2>
            <p className="mt-1 text-xs text-[#A1A6B0]">
              将原始拼图按 <span className="font-mono-tabular text-[#F3F1EC]">&lt;region_id&gt;_a.jpg</span>（1–2 号位）与{' '}
              <span className="font-mono-tabular text-[#F3F1EC]">&lt;region_id&gt;_b.jpg</span>（3–4 号位）命名放入 <span className="font-mono-tabular">grids/</span>。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded border border-white/10 bg-[#121418] p-1">
            <button
              type="button"
              onClick={() => setMatrixMacro('all')}
              className={`whitespace-nowrap rounded px-2.5 py-1 text-xs transition-colors ${
                matrixMacro === 'all'
                  ? 'bg-[#C8A26A] font-semibold text-[#0B0C0E]'
                  : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
              }`}
            >
              全部 ({regions.length})
            </button>
            {MACRO_REGIONS.map((macro) => (
              <button
                key={macro.id}
                type="button"
                onClick={() => setMatrixMacro(macro.id)}
                className={`whitespace-nowrap rounded px-2.5 py-1 text-xs transition-colors ${
                  matrixMacro === macro.id
                    ? 'bg-[#C8A26A] font-semibold text-[#0B0C0E]'
                    : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
                }`}
              >
                {macro.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-[#121418]">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#0B0C0E] text-[#707683]">
                <th className="px-4 py-3 font-medium">大区 / 方位</th>
                <th className="px-4 py-3 font-medium">文化区域</th>
                <th className="px-4 py-3 font-medium">区域 ID</th>
                <th className="px-4 py-3 font-medium">拼图命名规范</th>
                <th className="px-4 py-3 font-medium">人像槽位状态 (1–4)</th>
                <th className="px-4 py-3 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {MACRO_REGIONS.filter(
                (m) => matrixMacro === 'all' || m.id === matrixMacro
              ).flatMap((macro) =>
                regions
                  .filter((r) => r.macroRegionId === macro.id)
                  .map((region) => (
                    <tr
                      key={region.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3 text-[#A1A6B0]">
                        {macro.shortLabel}
                        {region.subRegion ? ` · ${region.subRegion}` : ''}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#F3F1EC]">
                        {region.nameZh}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#C8A26A]">
                        {region.id}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#A1A6B0]">
                        {region.id}_a.jpg · {region.id}_b.jpg
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-mono-tabular">
                          {([1, 2, 3, 4] as const).map((slot) => {
                            const hasCustom = Boolean(
                              customPortraits[getPortraitKey(region.id, slot)]
                            );
                            const hasAny = Boolean(
                              resolvePortraitUrl(region, slot, customPortraits)
                            );
                            return (
                              <span
                                key={slot}
                                className={
                                  hasCustom
                                    ? 'text-[#C8A26A] font-semibold'
                                    : hasAny
                                      ? 'text-[#F3F1EC]'
                                      : 'text-[#555B66]'
                                }
                              >
                                {slot}:{hasCustom ? '已切' : hasAny ? '样本' : '待导'}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectRegionOnMap(region.id)}
                          className="text-[#C8A26A] hover:underline"
                        >
                          查看档案
                        </button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
