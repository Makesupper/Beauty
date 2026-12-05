import type { MacroRegionMeta, RegionProfile } from '../types/atlas';
import { ASIA_MIDEAST_REGIONS } from './regionsAsiaMidEast';
import { CHINA_REGIONS } from './regionsChina';
import { EUROPE_AFRICA_AMERICAS_REGIONS } from './regionsEuropeAfricaAmericas';

export const MACRO_REGIONS: MacroRegionMeta[] = [
  {
    id: 'guangdong_quad',
    label: '1/4 广东 4 连块',
    shortLabel: '广东四区',
    accentHex: '#C8A26A',
    description: '以约 4.5 万 km² 为基准尺度，拆解岭南内部广府、潮汕、客家与雷州四大文化地貌。',
  },
  {
    id: 'china_regions',
    label: '中国华东南西北',
    shortLabel: '中国各省',
    accentHex: '#D1A872',
    description: '覆盖华东、华南、华中、华北、东北、西南与西北 18 个代表性省域文化划分块。',
  },
  {
    id: 'east_asia',
    label: '日韩蒙古',
    shortLabel: '日韩蒙',
    accentHex: '#B89B72',
    description: '关西、关东、北海道、首尔与蒙古高原，呈现细腻透明感与草原骨力的东亚谱系。',
  },
  {
    id: 'se_south_asia',
    label: '东南亚与南亚',
    shortLabel: '东南亚·南亚',
    accentHex: '#C48A62',
    description: '覆盖泰、越、马、印、菲、缅、印（南北）、巴、尼等主要国家文化地理区块。',
  },
  {
    id: 'central_west_asia',
    label: '中亚与中东',
    shortLabel: '中亚·中东',
    accentHex: '#B98C5E',
    description: '乌兹别克、哈萨克、伊朗、黎巴嫩、土耳其、格鲁吉亚、沙特与阿联酋 8 大欧亚文明枢纽。',
  },
  {
    id: 'europe',
    label: '欧洲',
    shortLabel: '欧洲',
    accentHex: '#9BA8B4',
    description: '瑞、挪、英、法、德、荷、西、葡、意、希、波、乌、俄 13 国代表性美学划分块。',
  },
  {
    id: 'africa',
    label: '非洲',
    shortLabel: '非洲',
    accentHex: '#C27D55',
    description: '摩洛哥、埃及、埃塞俄比亚、肯尼亚、尼日利亚、塞内加尔与南非 7 大非洲文化区。',
  },
  {
    id: 'americas_oceania',
    label: '美洲与大洋洲',
    shortLabel: '美洲·大洋洲',
    accentHex: '#8FA69A',
    description: '加、美（东西海岸）、墨、古、哥、秘、巴、阿、澳、新 11 大新大陆与大洋洲区块。',
  },
];

export const MACRO_REGION_MAP: Record<string, MacroRegionMeta> = Object.fromEntries(
  MACRO_REGIONS.map((m) => [m.id, m])
);

export const CHINA_SUB_REGIONS = ['华东', '华南', '华中', '华北', '东北', '西南', '西北'] as const;

export const REGIONS: RegionProfile[] = [
  ...CHINA_REGIONS,
  ...ASIA_MIDEAST_REGIONS,
  ...EUROPE_AFRICA_AMERICAS_REGIONS,
];
