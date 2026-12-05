import type {
  CustomPortraitStore,
  GridFilenameParse,
  GridLayoutType,
  MacroRegionId,
  RegionProfile,
  SliceBox,
} from '../types/atlas';

export const TARGET_PORTRAIT_WIDTH = 600;
export const TARGET_PORTRAIT_HEIGHT = 800;
export const TARGET_ASPECT_RATIO = 3 / 4;

/**
 * Filter regions by macro-region ID and free-text query (matches zh/en name, ID, keywords, or cultural notes).
 */
export function filterRegions(
  regions: RegionProfile[],
  macroRegionId: MacroRegionId | 'all',
  query: string
): RegionProfile[] {
  const normalized = query.trim().toLowerCase();
  return regions.filter((region) => {
    if (macroRegionId !== 'all' && region.macroRegionId !== macroRegionId) {
      return false;
    }
    if (!normalized) return true;
    const haystack = [
      region.id,
      region.nameZh,
      region.nameEn,
      region.country ?? '',
      region.subRegion ?? '',
      region.headline,
      region.climate,
      region.culturalRoot,
      region.craniofacial.summary,
      region.silhouette.summary,
      region.culture.summary,
      ...region.culture.aestheticKeywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });
}

/**
 * Parse grid image filenames following the `<region_id>_a.jpg` / `<region_id>_b.jpg` convention.
 * Also supports `<region_id>_grid.jpg` or `<region_id>.jpg` for 2x2 four-panel grids.
 */
export function parseGridFilename(
  filename: string,
  validRegionIds: string[]
): GridFilenameParse {
  const base = filename
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.(jpe?g|png|webp)$/i, '')
    .trim()
    .toLowerCase();

  if (!base) {
    return { regionId: null, half: null, targetSlots: [1, 2], isRecognized: false };
  }

  const validSet = new Set(validRegionIds.map((id) => id.toLowerCase()));

  const halfMatch = base.match(/^([a-z0-9_]+)_(a|b)$/);
  if (halfMatch) {
    const candidateId = halfMatch[1];
    const half = halfMatch[2] as 'a' | 'b';
    if (validSet.has(candidateId)) {
      return {
        regionId: candidateId,
        half,
        targetSlots: half === 'a' ? [1, 2] : [3, 4],
        isRecognized: true,
      };
    }
  }

  const quadMatch = base.match(/^([a-z0-9_]+?)(?:_(?:grid|2x2|quad|all))?$/);
  if (quadMatch && validSet.has(quadMatch[1])) {
    return {
      regionId: quadMatch[1],
      half: 'all',
      targetSlots: [1, 2, 3, 4],
      isRecognized: true,
    };
  }

  return { regionId: null, half: null, targetSlots: [1, 2], isRecognized: false };
}

/**
 * Detect whether a grid image is a 1x2 horizontal diptych of 3:4 portraits, a 2x2 quad grid, or a single portrait.
 * - 1x2 of 3:4 portraits has natural aspect ratio ~1.5 (width > height, typically >= 1.15)
 * - 2x2 of 3:4 portraits has natural aspect ratio ~0.75 (or ~1.0 square), distinguished by hint or dimensions
 */
export function detectGridLayout(
  width: number,
  height: number,
  halfHint: 'a' | 'b' | 'all' | null = null
): GridLayoutType {
  if (width <= 0 || height <= 0) return 'single';
  const ratio = width / height;

  if (halfHint === 'a' || halfHint === 'b') {
    return ratio >= 1.1 ? '1x2' : 'single';
  }

  if (ratio >= 1.15) {
    return '1x2';
  }

  if (halfHint === 'all' || (width >= 1000 && height >= 1000 && ratio >= 0.65 && ratio <= 1.14)) {
    return '2x2';
  }

  return 'single';
}

/**
 * Compute exact centered 3:4 crop boxes for every panel in a 1x2, 2x2, or single grid image,
 * trimming outer margins and inner gutters cleanly.
 */
export function computeSliceBoxes(
  width: number,
  height: number,
  layout: GridLayoutType,
  trimPercent = 2
): SliceBox[] {
  const clampedTrim = Math.max(0, Math.min(12, trimPercent)) / 100;
  const cols = layout === 'single' ? 1 : 2;
  const rows = layout === '2x2' ? 2 : 1;

  const cellW = width / cols;
  const cellH = height / rows;
  const boxes: SliceBox[] = [];

  let slotOffset = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const insetX = cellW * clampedTrim;
      const insetY = cellH * clampedTrim;

      const availW = Math.max(1, cellW - insetX * 2);
      const availH = Math.max(1, cellH - insetY * 2);

      let cropW = availW;
      let cropH = availH;

      if (availW / availH > TARGET_ASPECT_RATIO) {
        cropW = availH * TARGET_ASPECT_RATIO;
      } else {
        cropH = availW / TARGET_ASPECT_RATIO;
      }

      const sx = Math.round(c * cellW + insetX + (availW - cropW) / 2);
      const sy = Math.round(r * cellH + insetY + (availH - cropH) / 2);

      boxes.push({
        slotOffset,
        sx,
        sy,
        sw: Math.round(cropW),
        sh: Math.round(cropH),
      });
      slotOffset += 1;
    }
  }

  return boxes;
}

/**
 * Format latitude and longitude with clean hemisphere notation.
 */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir} · ${Math.abs(lng).toFixed(2)}°${lngDir}`;
}

/**
 * Resolve the effective portrait URL for a given region slot (custom uploaded takes precedence over seeded default).
 */
export function getPortraitKey(regionId: string, slot: 1 | 2 | 3 | 4): string {
  return `${regionId}:${slot}`;
}

export function resolvePortraitUrl(
  region: RegionProfile,
  slot: 1 | 2 | 3 | 4,
  customPortraits: CustomPortraitStore
): string | null {
  const custom = customPortraits[getPortraitKey(region.id, slot)];
  if (custom?.dataUrl) return custom.dataUrl;
  const spec = region.portraits.find((p) => p.slot === slot);
  const url = spec?.defaultImageUrl;
  if (!url) return null;
  if (/^(?:data:|https?:|\/|\.)/.test(url)) {
    return url;
  }
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '';
  return `${base}${url}`;
}

/**
 * Compute portrait completion counts across all 24 regions (96 total slots).
 */
export function computeAtlasProgress(
  regions: RegionProfile[],
  customPortraits: CustomPortraitStore
): { populated: number; total: number; customCount: number; regionsWithPhotos: number } {
  let populated = 0;
  let customCount = 0;
  let regionsWithPhotos = 0;
  const total = regions.length * 4;

  for (const region of regions) {
    let regionPopulated = 0;
    for (const slot of [1, 2, 3, 4] as const) {
      const key = getPortraitKey(region.id, slot);
      if (customPortraits[key]?.dataUrl) {
        populated += 1;
        customCount += 1;
        regionPopulated += 1;
      } else {
        const spec = region.portraits.find((p) => p.slot === slot);
        if (spec?.defaultImageUrl) {
          populated += 1;
          regionPopulated += 1;
        }
      }
    }
    if (regionPopulated > 0) {
      regionsWithPhotos += 1;
    }
  }

  return { populated, total, customCount, regionsWithPhotos };
}

/**
 * Export clean static regions.json compatible with the GitHub Pages architecture.
 */
export function generateRegionsJson(regions: RegionProfile[]): string {
  const payload = {
    schemaVersion: '2.0',
    granularity: '1/4 Guangdong (~45,000 km2)',
    totalRegions: regions.length,
    portraitsPerRegion: 4,
    aspectRatio: '3:4',
    regions: regions.map((r) => ({
      id: r.id,
      nameZh: r.nameZh,
      nameEn: r.nameEn,
      macroRegionId: r.macroRegionId,
      coordinates: { lat: r.lat, lng: r.lng },
      areaKm2: r.areaKm2,
      climate: r.climate,
      culturalRoot: r.culturalRoot,
      headline: r.headline,
      craniofacial: r.craniofacial,
      silhouette: r.silhouette,
      culture: r.culture,
      portraits: r.portraits.map((p) => ({
        slot: p.slot,
        path: `assets/portraits/${r.id}/${p.slot}.jpg`,
        title: p.title,
        lighting: p.lighting,
        lens: p.lens,
        setting: p.setting,
      })),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generate zero-dependency macOS `sips` auto-slicing bash script (`slice_grids_v2.sh`).
 */
export function generateSliceScript(): string {
  return `#!/usr/bin/env bash
# World Beauty Atlas — Zero-Dependency macOS Grid Auto-Slicer (v2)
# Auto-detects 1x2 diptychs (<region_id>_a.jpg / _b.jpg) & 2x2 quads (<region_id>.jpg)
# Trims white borders and outputs 600x800 (3:4) JPEG portraits at Quality 92.

set -euo pipefail

GRIDS_DIR="grids"
OUT_ROOT="assets/portraits"
TRIM_PCT=2
TARGET_W=600
TARGET_H=800
JPEG_QUALITY=92

if ! command -v sips >/dev/null 2>&1; then
  echo "Error: macOS 'sips' command not found." >&2
  exit 1
fi

if [ ! -d "$GRIDS_DIR" ]; then
  echo "Error: '$GRIDS_DIR/' directory not found. Place <region_id>_a.jpg and _b.jpg inside grids/." >&2
  exit 1
fi

crop_panel() {
  local src="$1"
  local dst="$2"
  local sx="$3"
  local sy="$4"
  local sw="$5"
  local sh="$6"

  local tmp_file
  tmp_file="$(mktemp /tmp/wba_slice_XXXXXX.jpg)"
  sips --cropOffset "$sy" "$sx" --cropToHeightWidth "$sh" "$sw" "$src" --out "$tmp_file" >/dev/null
  sips -z "$TARGET_H" "$TARGET_W" -s format jpeg -s formatOptions "$JPEG_QUALITY" "$tmp_file" --out "$dst" >/dev/null
  rm -f "$tmp_file"
}

shopt -s nullglob
count=0

for file in "$GRIDS_DIR"/*.{jpg,jpeg,JPG,JPEG,png,PNG}; do
  base="$(basename "$file")"
  stem="\${base%.*}"

  width="$(sips -g pixelWidth "$file" | awk '/pixelWidth/{print $2}')"
  height="$(sips -g pixelHeight "$file" | awk '/pixelHeight/{print $2}')"

  if [[ "$stem" =~ ^([a-z0-9_]+)_(a|b)$ ]]; then
    region_id="\${BASH_REMATCH[1]}"
    half="\${BASH_REMATCH[2]}"
    out_dir="$OUT_ROOT/$region_id"
    mkdir -p "$out_dir"

    cell_w=$(( width / 2 ))
    cell_h=$height
    inset_x=$(( cell_w * TRIM_PCT / 100 ))
    inset_y=$(( cell_h * TRIM_PCT / 100 ))
    avail_w=$(( cell_w - inset_x * 2 ))
    avail_h=$(( cell_h - inset_y * 2 ))

    if (( avail_w * 4 > avail_h * 3 )); then
      crop_h=$avail_h
      crop_w=$(( avail_h * 3 / 4 ))
    else
      crop_w=$avail_w
      crop_h=$(( avail_w * 4 / 3 ))
    fi

    off_x=$(( inset_x + (avail_w - crop_w) / 2 ))
    off_y=$(( inset_y + (avail_h - crop_h) / 2 ))

    if [ "$half" = "a" ]; then
      s1=1; s2=2
    else
      s1=3; s2=4
    fi

    crop_panel "$file" "$out_dir/\${s1}.jpg" "$off_x" "$off_y" "$crop_w" "$crop_h"
    crop_panel "$file" "$out_dir/\${s2}.jpg" "$(( cell_w + off_x ))" "$off_y" "$crop_w" "$crop_h"
    echo "[1x2] $base -> $out_dir/\${s1}.jpg, \${s2}.jpg"
    count=$(( count + 2 ))
  else
    region_id="$stem"
    out_dir="$OUT_ROOT/$region_id"
    mkdir -p "$out_dir"

    cell_w=$(( width / 2 ))
    cell_h=$(( height / 2 ))
    inset_x=$(( cell_w * TRIM_PCT / 100 ))
    inset_y=$(( cell_h * TRIM_PCT / 100 ))
    avail_w=$(( cell_w - inset_x * 2 ))
    avail_h=$(( cell_h - inset_y * 2 ))

    if (( avail_w * 4 > avail_h * 3 )); then
      crop_h=$avail_h
      crop_w=$(( avail_h * 3 / 4 ))
    else
      crop_w=$avail_w
      crop_h=$(( avail_w * 4 / 3 ))
    fi

    off_x=$(( inset_x + (avail_w - crop_w) / 2 ))
    off_y=$(( inset_y + (avail_h - crop_h) / 2 ))

    crop_panel "$file" "$out_dir/1.jpg" "$off_x" "$off_y" "$crop_w" "$crop_h"
    crop_panel "$file" "$out_dir/2.jpg" "$(( cell_w + off_x ))" "$off_y" "$crop_w" "$crop_h"
    crop_panel "$file" "$out_dir/3.jpg" "$off_x" "$(( cell_h + off_y ))" "$crop_w" "$crop_h"
    crop_panel "$file" "$out_dir/4.jpg" "$(( cell_w + off_x ))" "$(( cell_h + off_y ))" "$crop_w" "$crop_h"
    echo "[2x2] $base -> $out_dir/1..4.jpg"
    count=$(( count + 4 ))
  fi
done

echo "Done. Generated $count portraits under $OUT_ROOT/."
`;
}
