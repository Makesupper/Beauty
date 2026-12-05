import type { RegionProfile } from '../types/atlas';

export interface GeoJsonFeature {
  type: 'Feature';
  properties: {
    adcode: string;
    name?: string;
    level?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

export const CHINA_STANDARD_MAP_META = {
  approvalNumber: 'GS(2024)0650号',
  sourceLabel: '高德标准底图 · 中国标准国界（GS(2024)0650号）',
  insetBounds: {
    minLng: 105.6,
    maxLng: 123.6,
    minLat: 2.6,
    maxLat: 25.0,
  },
  requiredAdcodes: [
    '110000', // 北京市
    '310000', // 上海市
    '440000', // 广东省
    '460000', // 海南省
    '540000', // 西藏自治区（含藏南）
    '650000', // 新疆维吾尔自治区（含阿克赛钦）
    '710000', // 台湾省（含钓鱼岛及其附属岛屿）
    '810000', // 香港特别行政区
    '820000', // 澳门特别行政区
    '100000_JD', // 南海十段线
  ],
  diaoyuIslandCenter: { lat: 25.745, lng: 123.475, label: '钓鱼岛' },
  southChinaSeaLabel: { lat: 12.6, lng: 114.2, label: '南海诸岛' },
} as const;

export interface ChinaGeoComplianceReport {
  valid: boolean;
  provinceCount: number;
  tenDashSegmentCount: number;
  hasTaiwanProvince: boolean;
  hasDiaoyuIslands: boolean;
  hasHongKongAndMacau: boolean;
  hasTibetAndXinjiang: boolean;
  missingAdcodes: string[];
}

function getRingBounds(ring: number[][]) {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLng, maxLng, minLat, maxLat };
}

/**
 * Validates that a bundled China standard GeoJSON contains all 34 provincial
 * divisions (including Taiwan Province with Diaoyu Islands, Hong Kong, Macau,
 * Tibet, Xinjiang, Hainan) plus all 10 segments of the official South China Sea
 * ten-dash line (100000_JD).
 */
export function validateChinaStandardGeoJson(
  fc: GeoJsonFeatureCollection
): ChinaGeoComplianceReport {
  const byAdcode = new Map<string, GeoJsonFeature>();
  for (const feature of fc.features) {
    byAdcode.set(String(feature.properties.adcode), feature);
  }

  const missingAdcodes = CHINA_STANDARD_MAP_META.requiredAdcodes.filter(
    (code) => !byAdcode.has(code)
  );

  const provinceCount = fc.features.filter(
    (f) => String(f.properties.adcode) !== '100000_JD'
  ).length;

  const jdFeature = byAdcode.get('100000_JD');
  const tenDashSegmentCount =
    jdFeature?.geometry.type === 'MultiPolygon'
      ? jdFeature.geometry.coordinates.length
      : jdFeature?.geometry.type === 'Polygon'
        ? 1
        : 0;

  const twFeature = byAdcode.get('710000');
  let hasDiaoyuIslands = false;
  if (twFeature?.geometry.type === 'MultiPolygon') {
    const polys = twFeature.geometry.coordinates as number[][][][];
    hasDiaoyuIslands = polys.some((poly) => {
      const b = getRingBounds(poly[0]);
      // Diaoyu Islands lie around 123.4°E–124.6°E, 25.7°N–25.95°N
      return b.maxLng >= 123.4 && b.minLng <= 123.6 && b.maxLat >= 25.7 && b.minLat <= 25.8;
    });
  }

  const hasTaiwanProvince = byAdcode.has('710000');
  const hasHongKongAndMacau = byAdcode.has('810000') && byAdcode.has('820000');
  const hasTibetAndXinjiang = byAdcode.has('540000') && byAdcode.has('650000');

  const valid =
    missingAdcodes.length === 0 &&
    provinceCount === 34 &&
    tenDashSegmentCount === 10 &&
    hasTaiwanProvince &&
    hasDiaoyuIslands &&
    hasHongKongAndMacau &&
    hasTibetAndXinjiang;

  return {
    valid,
    provinceCount,
    tenDashSegmentCount,
    hasTaiwanProvince,
    hasDiaoyuIslands,
    hasHongKongAndMacau,
    hasTibetAndXinjiang,
    missingAdcodes,
  };
}

/**
 * Validates that every Chinese regional division in the atlas dataset uses
 * consistent official attribution (`country === '中国'`).
 */
export function validateChinaRegionsCompliance(regions: RegionProfile[]): {
  valid: boolean;
  invalidRegionIds: string[];
} {
  const invalidRegionIds: string[] = [];
  for (const r of regions) {
    const isChinaId = r.id.startsWith('cn_') || r.id.startsWith('gd_');
    const isChinaMacro =
      r.macroRegionId === 'china_regions' || r.macroRegionId === 'guangdong_quad';
    if (isChinaId || isChinaMacro) {
      if (r.country !== '中国' || !isChinaMacro) {
        invalidRegionIds.push(r.id);
      }
    }
  }
  return {
    valid: invalidRegionIds.length === 0,
    invalidRegionIds,
  };
}

/**
 * Projects geographic coordinates (lng, lat) into SVG coordinates inside the
 * standard South China Sea inset box using a Web Mercator-scaled projection.
 */
export function projectToSouthChinaSeaInset(
  lng: number,
  lat: number,
  width: number,
  height: number
): [number, number] {
  const { minLng, maxLng, minLat, maxLat } = CHINA_STANDARD_MAP_META.insetBounds;
  const toMercY = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return Math.log(Math.tan(Math.PI / 4 + rad / 2));
  };
  const minY = toMercY(minLat);
  const maxY = toMercY(maxLat);
  const x = ((lng - minLng) / (maxLng - minLng)) * width;
  const y = ((maxY - toMercY(lat)) / (maxY - minY)) * height;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

/**
 * Builds SVG path strings for a GeoJSON feature clipped/projected to the
 * South China Sea standard inset bounds.
 */
export function buildInsetSvgPath(
  feature: GeoJsonFeature,
  width: number,
  height: number
): string {
  const { minLng, maxLng, minLat, maxLat } = CHINA_STANDARD_MAP_META.insetBounds;
  const polys: number[][][][] =
    feature.geometry.type === 'MultiPolygon'
      ? (feature.geometry.coordinates as number[][][][])
      : [feature.geometry.coordinates as number[][][]];

  const commands: string[] = [];

  for (const poly of polys) {
    const outerRing = poly[0];
    if (!outerRing || outerRing.length < 3) continue;
    const bounds = getRingBounds(outerRing);
    if (
      bounds.maxLng < minLng ||
      bounds.minLng > maxLng ||
      bounds.maxLat < minLat ||
      bounds.minLat > maxLat
    ) {
      continue;
    }

    // Subsample dense mainland coastal rings slightly for crisp mini-map SVG
    const step = outerRing.length > 260 ? 3 : outerRing.length > 100 ? 2 : 1;
    const pts: string[] = [];
    for (let i = 0; i < outerRing.length; i += step) {
      const [lng, lat] = outerRing[i];
      const [x, y] = projectToSouthChinaSeaInset(lng, lat, width, height);
      pts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
    }
    if (pts.length >= 3) {
      commands.push(`${pts.join(' ')} Z`);
    }
  }

  return commands.join(' ');
}
