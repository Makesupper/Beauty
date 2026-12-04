import type { CustomPortraitEntry, GridLayoutType, RegionProfile } from '../types/atlas';
import {
  computeSliceBoxes,
  detectGridLayout,
  parseGridFilename,
  TARGET_PORTRAIT_HEIGHT,
  TARGET_PORTRAIT_WIDTH,
} from './atlasUtils';

export interface SlicedOutputItem {
  regionId: string;
  slot: 1 | 2 | 3 | 4;
  entry: CustomPortraitEntry;
}

export interface SliceBatchReport {
  filename: string;
  detectedLayout: GridLayoutType;
  regionId: string;
  outputs: SlicedOutputItem[];
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法读取该图片文件'));
    img.src = src;
  });
}

function renderBoxesToDataUrls(
  source: HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  layout: GridLayoutType,
  trimPercent: number
): string[] {
  const boxes = computeSliceBoxes(srcW, srcH, layout, trimPercent);
  return boxes.map((box) => {
    const canvas = document.createElement('canvas');
    canvas.width = TARGET_PORTRAIT_WIDTH;
    canvas.height = TARGET_PORTRAIT_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D 上下文不可用');
    }
    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      source,
      box.sx,
      box.sy,
      box.sw,
      box.sh,
      0,
      0,
      TARGET_PORTRAIT_WIDTH,
      TARGET_PORTRAIT_HEIGHT
    );
    return canvas.toDataURL('image/jpeg', 0.92);
  });
}

/**
 * Slice a user-uploaded 1x2 or 2x2 grid File into strict 600x800 (3:4) JPEG portraits.
 */
export async function sliceGridFileInBrowser(
  file: File,
  validRegionIds: string[],
  fallbackRegionId: string,
  fallbackHalf: 'a' | 'b' | 'all',
  trimPercent: number
): Promise<SliceBatchReport> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const parsed = parseGridFilename(file.name, validRegionIds);
    const regionId = parsed.regionId ?? fallbackRegionId;
    const half = parsed.half ?? fallbackHalf;
    const layout = detectGridLayout(img.naturalWidth, img.naturalHeight, half);

    const dataUrls = renderBoxesToDataUrls(
      img,
      img.naturalWidth,
      img.naturalHeight,
      layout,
      trimPercent
    );

    const slotSequence: (1 | 2 | 3 | 4)[] =
      layout === '2x2'
        ? [1, 2, 3, 4]
        : layout === '1x2'
          ? half === 'b'
            ? [3, 4]
            : [1, 2]
          : half === 'b'
            ? [3]
            : [1];

    const now = Date.now();
    const outputs: SlicedOutputItem[] = dataUrls.map((dataUrl, idx) => ({
      regionId,
      slot: slotSequence[idx] ?? 1,
      entry: {
        dataUrl,
        sourceFilename: file.name,
        width: TARGET_PORTRAIT_WIDTH,
        height: TARGET_PORTRAIT_HEIGHT,
        updatedAt: now,
      },
    }));

    return {
      filename: file.name,
      detectedLayout: layout,
      regionId,
      outputs,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Synthesize an authentic-looking 1x2 archival diptych canvas (1280x860 with white border)
 * and pass it through the exact same slicing pipeline so users can test auto-trim & slicing immediately.
 */
export function runSyntheticDiptychDemo(
  region: RegionProfile,
  half: 'a' | 'b',
  trimPercent: number
): SliceBatchReport {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 860;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D 上下文不可用');
  }

  // Outer white margin simulating raw 1x2 grid export
  ctx.fillStyle = '#F5F4F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const slots: (1 | 2 | 3 | 4)[] = half === 'a' ? [1, 2] : [3, 4];

  slots.forEach((slotNum, idx) => {
    const spec = region.portraits.find((p) => p.slot === slotNum)!;
    const x = idx === 0 ? 24 : 652;
    const y = 24;
    const w = 604;
    const h = 812;

    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, region.palette[2]);
    grad.addColorStop(0.55, region.palette[0]);
    grad.addColorStop(1, '#121418');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle editorial sunlight beam
    const rad = ctx.createRadialGradient(
      x + w * (idx === 0 ? 0.35 : 0.65),
      y + h * 0.28,
      20,
      x + w * 0.5,
      y + h * 0.45,
      w * 0.72
    );
    rad.addColorStop(0, `${region.palette[1]}55`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(x, y, w, h);

    // Hairline archival frame & study typography
    ctx.strokeStyle = 'rgba(243, 241, 236, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 28, y + 28, w - 56, h - 56);

    ctx.fillStyle = '#C8A26A';
    ctx.font = '500 18px monospace';
    ctx.fillText(`PLATE 0${slotNum} / ${region.id.toUpperCase()}`, x + 52, y + 78);

    ctx.fillStyle = '#F3F1EC';
    ctx.font = '600 42px Georgia, serif';
    ctx.fillText(region.nameZh, x + 52, y + h - 180);

    ctx.fillStyle = 'rgba(243, 241, 236, 0.85)';
    ctx.font = '400 24px sans-serif';
    ctx.fillText(spec.title, x + 52, y + h - 128);

    ctx.fillStyle = 'rgba(243, 241, 236, 0.6)';
    ctx.font = '400 18px monospace';
    ctx.fillText(`${spec.lighting} · ${spec.lens}`, x + 52, y + h - 86);
  });

  const dataUrls = renderBoxesToDataUrls(canvas, canvas.width, canvas.height, '1x2', trimPercent);
  const filename = `${region.id}_${half}.jpg`;
  const now = Date.now();

  return {
    filename,
    detectedLayout: '1x2',
    regionId: region.id,
    outputs: dataUrls.map((dataUrl, i) => ({
      regionId: region.id,
      slot: slots[i],
      entry: {
        dataUrl,
        sourceFilename: filename,
        width: TARGET_PORTRAIT_WIDTH,
        height: TARGET_PORTRAIT_HEIGHT,
        updatedAt: now,
      },
    })),
  };
}
