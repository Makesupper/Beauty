import test from 'node:test';
import assert from 'node:assert/strict';
import { MACRO_REGIONS, REGIONS } from '../data/regions';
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

const EXPECTED_IDS = [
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

test('dataset contains all 24 required cultural regions and 7 macro-regions', () => {
  assert.equal(REGIONS.length, 24);
  assert.equal(MACRO_REGIONS.length, 7);

  const actualIds = REGIONS.map((r) => r.id);
  for (const id of EXPECTED_IDS) {
    assert.ok(actualIds.includes(id), `Missing required region id: ${id}`);
  }

  for (const region of REGIONS) {
    assert.equal(region.portraits.length, 4);
    assert.ok(region.lat >= -90 && region.lat <= 90);
    assert.ok(region.lng >= -180 && region.lng <= 180);
  }
});

test('filterRegions filters accurately by macro-region and search query', () => {
  const gdOnly = filterRegions(REGIONS, 'guangdong_quad', '');
  assert.equal(gdOnly.length, 4);

  const queryMatch = filterRegions(REGIONS, 'all', '伊斯法罕');
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].id, 'ir_isfahan');

  const idMatch = filterRegions(REGIONS, 'europe', 'sicily');
  assert.equal(idMatch.length, 1);
  assert.equal(idMatch[0].id, 'it_sicily');
});

test('parseGridFilename recognizes _a, _b, and quad grid conventions', () => {
  const validIds = REGIONS.map((r) => r.id);

  const parsedA = parseGridFilename('grids/gd_guangfu_a.jpg', validIds);
  assert.deepEqual(parsedA, {
    regionId: 'gd_guangfu',
    half: 'a',
    targetSlots: [1, 2],
    isRecognized: true,
  });

  const parsedB = parseGridFilename('ir_isfahan_b.JPEG', validIds);
  assert.deepEqual(parsedB, {
    regionId: 'ir_isfahan',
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
  assert.equal(baseProgress.total, 96);
  assert.equal(baseProgress.populated, 6);
  assert.equal(baseProgress.customCount, 0);

  const updatedProgress = computeAtlasProgress(REGIONS, {
    'gd_chaoshan:1': {
      dataUrl: 'data:image/jpeg;base64,abc',
      sourceFilename: 'gd_chaoshan_a.jpg',
      width: 600,
      height: 800,
      updatedAt: 1,
    },
  });
  assert.equal(updatedProgress.populated, 7);
  assert.equal(updatedProgress.customCount, 1);

  const jsonStr = generateRegionsJson(REGIONS);
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.totalRegions, 24);
  assert.equal(parsed.regions[0].portraits[0].path, 'assets/portraits/gd_guangfu/1.jpg');

  const script = generateSliceScript();
  assert.ok(script.includes('sips'));
  assert.ok(script.includes('assets/portraits'));
});
