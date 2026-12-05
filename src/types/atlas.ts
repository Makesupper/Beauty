export type MacroRegionId =
  | 'guangdong_quad'
  | 'china_regions'
  | 'east_asia'
  | 'se_south_asia'
  | 'central_west_asia'
  | 'europe'
  | 'africa'
  | 'americas_oceania';

export interface MacroRegionMeta {
  id: MacroRegionId;
  label: string;
  shortLabel: string;
  accentHex: string;
  description: string;
}

export interface PortraitPlateSpec {
  slot: 1 | 2 | 3 | 4;
  title: string;
  lighting: string;
  lens: string;
  setting: string;
  defaultImageUrl?: string;
}

export interface RegionProfile {
  id: string;
  nameZh: string;
  nameEn: string;
  country?: string;
  subRegion?: string;
  macroRegionId: MacroRegionId;
  lat: number;
  lng: number;
  areaKm2: number;
  climate: string;
  culturalRoot: string;
  palette: [string, string, string];
  headline: string;
  craniofacial: {
    summary: string;
    boneStructure: string;
    features: string;
    skinAndGaze: string;
  };
  silhouette: {
    summary: string;
    proportion: string;
    postureAndDrape: string;
  };
  culture: {
    summary: string;
    aestheticKeywords: string[];
    historicalNote: string;
  };
  portraits: [PortraitPlateSpec, PortraitPlateSpec, PortraitPlateSpec, PortraitPlateSpec];
}

export type AppView = 'map' | 'catalog' | 'compare' | 'workbench';

export type GridLayoutType = '1x2' | '2x2' | 'single';

export interface GridFilenameParse {
  regionId: string | null;
  half: 'a' | 'b' | 'all' | null;
  targetSlots: (1 | 2 | 3 | 4)[];
  isRecognized: boolean;
}

export interface SliceBox {
  slotOffset: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface CustomPortraitEntry {
  dataUrl: string;
  sourceFilename: string;
  width: number;
  height: number;
  updatedAt: number;
}

/** Map key format: `${regionId}:${slot}` e.g. `gd_guangfu:1` */
export type CustomPortraitStore = Record<string, CustomPortraitEntry>;
