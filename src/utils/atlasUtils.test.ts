import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CHINA_SUB_REGIONS, MACRO_REGIONS, REGIONS } from '../data/regions';
import {
  computeAtlasProgress,
  computeSliceBoxes,
  detectGridLayout,
  filterRegions,
  formatCoordinates,
  generateRegionsJson,
  generateSliceScript,
  parseGridFilename,
} from './atlasUtils';
import {
  buildInsetSvgPath,
  projectToSouthChinaSeaInset,
  validateChinaRegionsCompliance,
  validateChinaStandardGeoJson,
  type GeoJsonFeatureCollection,
} from './chinaMapCompliance';

const CORE_MVP_IDS = [
  'gd_guangfu',
  'gd_chaoshan',
  'gd_hakka',
  'gd_leizhou',
  'cn_jiangnan',
  'cn_sichuan',
  'jp_kansai',
  'kr_seoul',
  'th_lanna',
  'vn_hanoi',
  'in_rajasthan',
  'uz_samarkand',
  'ir_isfahan',
  'lb_levant',
  'se_stockholm',
  'fr_paris',
  'it_sicily',
  'ua_galicia',
  'ma_marrakesh',
  'et_amhara',
  'us_socal',
  'co_medellin',
  'br_bahia',
  'nz_polynesia',
];

test('dataset contains 76 dense global regions, preserves all 24 MVP IDs, and covers all China directions', () => {
  assert.equal(REGIONS.length, 76);
  assert.equal(MACRO_REGIONS.length, 8);

  const actualIds = REGIONS.map((r) => r.id);
  const uniqueIds = new Set(actualIds);
  assert.equal(uniqueIds.size, REGIONS.length, 'Region IDs must be unique');

  for (const id of CORE_MVP_IDS) {
    assert.ok(uniqueIds.has(id), `Missing core MVP region id: ${id}`);
  }

  const chinaRegions = REGIONS.filter((r) => r.country === '中国');
  assert.equal(chinaRegions.length, 22);
  for (const sub of CHINA_SUB_REGIONS) {
    assert.ok(
      chinaRegions.some((r) => r.subRegion === sub),
      `Missing China sub-region: ${sub}`
    );
  }

  for (const region of REGIONS) {
    assert.equal(region.portraits.length, 4);
    assert.ok(region.lat >= -90 && region.lat <= 90);
    assert.ok(region.lng >= -180 && region.lng <= 180);
  }
});

test('filterRegions filters accurately by macro-region, country, subRegion, and search query', () => {
  const gdOnly = filterRegions(REGIONS, 'guangdong_quad', '');
  assert.equal(gdOnly.length, 4);

  const chinaEast = filterRegions(REGIONS, 'china_regions', '华东');
  assert.equal(chinaEast.length, 5);

  const queryMatch = filterRegions(REGIONS, 'all', '伊斯法罕');
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].id, 'ir_isfahan');

  const ukMatch = filterRegions(REGIONS, 'europe', '英国');
  assert.equal(ukMatch.length, 1);
  assert.equal(ukMatch[0].id, 'gb_london');
});

test('parseGridFilename recognizes _a, _b, and quad grid conventions', () => {
  const validIds = REGIONS.map((r) => r.id);

  const parsedA = parseGridFilename('grids/cn_shandong_a.jpg', validIds);
  assert.deepEqual(parsedA, {
    regionId: 'cn_shandong',
    half: 'a',
    targetSlots: [1, 2],
    isRecognized: true,
  });

  const parsedB = parseGridFilename('tr_istanbul_b.JPEG', validIds);
  assert.deepEqual(parsedB, {
    regionId: 'tr_istanbul',
    half: 'b',
    targetSlots: [3, 4],
    isRecognized: true,
  });

  const parsedQuad = parseGridFilename('fr_paris_grid.png', validIds);
  assert.deepEqual(parsedQuad, {
    regionId: 'fr_paris',
    half: 'all',
    targetSlots: [1, 2, 3, 4],
    isRecognized: true,
  });

  const unknown = parseGridFilename('random_photo.jpg', validIds);
  assert.equal(unknown.isRecognized, false);
  assert.equal(unknown.regionId, null);
});

test('detectGridLayout and computeSliceBoxes produce centered 3:4 crops', () => {
  assert.equal(detectGridLayout(1200, 800, 'a'), '1x2');
  assert.equal(detectGridLayout(1200, 1600, 'all'), '2x2');
  assert.equal(detectGridLayout(600, 800, null), 'single');

  const diptychBoxes = computeSliceBoxes(1200, 800, '1x2', 2);
  assert.equal(diptychBoxes.length, 2);
  for (const box of diptychBoxes) {
    const ratio = box.sw / box.sh;
    assert.ok(Math.abs(ratio - 0.75) < 0.01, `Expected 3:4 ratio, got ${ratio}`);
  }
  assert.ok(diptychBoxes[1].sx > diptychBoxes[0].sx + diptychBoxes[0].sw);

  const quadBoxes = computeSliceBoxes(1200, 1600, '2x2', 2);
  assert.equal(quadBoxes.length, 4);
});

test('formatCoordinates, computeAtlasProgress, and export generators work cleanly', () => {
  assert.equal(formatCoordinates(23.1291, 113.2644), '23.13°N · 113.26°E');
  assert.equal(formatCoordinates(-36.8485, -75.5812), '36.85°S · 75.58°W');

  const baseProgress = computeAtlasProgress(REGIONS, {});
  assert.equal(baseProgress.total, 304);
  assert.equal(baseProgress.populated, 304);
  assert.equal(baseProgress.regionsWithPhotos, 76);
  assert.equal(baseProgress.customCount, 0);

  for (const region of REGIONS) {
    for (const plate of region.portraits) {
      assert.equal(plate.defaultImageUrl, `assets/portraits/${region.id}/${plate.slot}.jpg`);
      const portraitPath = path.resolve(process.cwd(), plate.defaultImageUrl);
      assert.ok(fs.existsSync(portraitPath), `Missing portrait file: ${plate.defaultImageUrl}`);
    }
  }

  const jsonStr = generateRegionsJson(REGIONS);
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.totalRegions, 76);
  assert.equal(parsed.regions[0].portraits[0].path, 'assets/portraits/gd_guangfu/1.jpg');

  const script = generateSliceScript();
  assert.ok(script.includes('sips'));
  assert.ok(script.includes('assets/portraits'));
});

test('bundled official China standard map GeoJSON and region attribution comply with official regulations', () => {
  const fullPath = path.resolve(process.cwd(), 'public/geo/china-standard-100000.json');
  const borderPath = path.resolve(process.cwd(), 'public/geo/china-border-100000.json');
  assert.ok(fs.existsSync(fullPath), 'Missing public/geo/china-standard-100000.json');
  assert.ok(fs.existsSync(borderPath), 'Missing public/geo/china-border-100000.json');

  const fullFc = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as GeoJsonFeatureCollection;
  const report = validateChinaStandardGeoJson(fullFc);

  assert.equal(report.valid, true, `Compliance failed: ${JSON.stringify(report)}`);
  assert.equal(report.provinceCount, 34);
  assert.equal(report.tenDashSegmentCount, 10);
  assert.equal(report.hasTaiwanProvince, true);
  assert.equal(report.hasDiaoyuIslands, true);
  assert.equal(report.hasHongKongAndMacau, true);
  assert.equal(report.hasTibetAndXinjiang, true);
  assert.deepEqual(report.missingAdcodes, []);

  // Verify South China Sea inset projection produces valid SVG paths
  const jdFeature = fullFc.features.find((f) => String(f.properties.adcode) === '100000_JD');
  assert.ok(jdFeature, 'Missing 100000_JD feature');
  const jdSvg = buildInsetSvgPath(jdFeature, 112, 144);
  assert.ok(jdSvg.includes('M') && jdSvg.includes('Z'));

  const [x, y] = projectToSouthChinaSeaInset(114.2, 12.2, 112, 144);
  assert.ok(x > 0 && x < 112 && y > 0 && y < 144);

  // Verify all Chinese regions in dataset carry official country attribution
  const dataCompliance = validateChinaRegionsCompliance(REGIONS);
  assert.equal(dataCompliance.valid, true);
  assert.deepEqual(dataCompliance.invalidRegionIds, []);
  const tw = REGIONS.find((r) => r.id === 'cn_taiwan');
  assert.equal(tw?.country, '中国');
  assert.equal(tw?.macroRegionId, 'china_regions');
});
