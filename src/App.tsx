import { useMemo, useState } from 'react';
import { AtlasMap } from './components/AtlasMap';
import { CatalogView } from './components/CatalogView';
import { CompareView } from './components/CompareView';
import { LightboxModal } from './components/LightboxModal';
import { RegionDossier } from './components/RegionDossier';
import { TopBar } from './components/TopBar';
import { WorkbenchView } from './components/WorkbenchView';
import { REGIONS } from './data/regions';
import type { AppView, CustomPortraitStore, MacroRegionId } from './types/atlas';
import { filterRegions, getPortraitKey } from './utils/atlasUtils';
import type { SliceBatchReport } from './utils/browserSlicer';

interface LightboxState {
  regionId: string;
  slot: 1 | 2 | 3 | 4;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('map');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('gd_guangfu');
  const [mapMacroFilter, setMapMacroFilter] = useState<MacroRegionId | 'all'>('all');
  const [comparePair, setComparePair] = useState<[string, string]>([
    'gd_guangfu',
    'gd_chaoshan',
  ]);
  const [customPortraits, setCustomPortraits] = useState<CustomPortraitStore>({});
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const visibleMapRegions = useMemo(
    () => filterRegions(REGIONS, mapMacroFilter, ''),
    [mapMacroFilter]
  );

  const activeRegionIndex = useMemo(() => {
    const idx = REGIONS.findIndex((r) => r.id === selectedRegionId);
    return idx >= 0 ? idx : 0;
  }, [selectedRegionId]);

  const activeRegion = REGIONS[activeRegionIndex];

  const lightboxRegion = useMemo(() => {
    if (!lightbox) return null;
    return REGIONS.find((r) => r.id === lightbox.regionId) ?? null;
  }, [lightbox]);

  const handleMacroFilterChange = (macro: MacroRegionId | 'all') => {
    setMapMacroFilter(macro);
    if (macro !== 'all') {
      const matches = REGIONS.filter((r) => r.macroRegionId === macro);
      if (matches.length > 0 && !matches.some((r) => r.id === selectedRegionId)) {
        setSelectedRegionId(matches[0].id);
      }
    }
  };

  const handleInspectOnMap = (regionId: string) => {
    setSelectedRegionId(regionId);
    setMapMacroFilter('all');
    setActiveView('map');
  };

  const handleCompareWithRegion = (regionId: string) => {
    setComparePair((prev) => {
      if (prev[0] === regionId) return prev;
      const partner = prev[0] !== regionId ? prev[0] : prev[1];
      return [regionId, partner === regionId ? 'gd_chaoshan' : partner];
    });
    setActiveView('compare');
  };

  const handleOpenWorkbenchForRegion = (regionId: string) => {
    setSelectedRegionId(regionId);
    setActiveView('workbench');
  };

  const handleApplySlicedOutputs = (reports: SliceBatchReport[]) => {
    setCustomPortraits((prev) => {
      const next = { ...prev };
      for (const report of reports) {
        for (const out of report.outputs) {
          next[getPortraitKey(out.regionId, out.slot)] = out.entry;
        }
      }
      return next;
    });
  };

  return (
    <div
      className={`flex flex-col bg-[#0B0C0E] text-[#F3F1EC] ${
        activeView === 'map' ? 'min-h-screen lg:h-screen lg:overflow-hidden' : 'min-h-screen'
      }`}
    >
      <TopBar activeView={activeView} onNavigate={setActiveView} />

      {activeView === 'map' && (
        <main className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
          <AtlasMap
            regions={visibleMapRegions}
            totalRegions={REGIONS.length}
            selectedRegionId={activeRegion.id}
            activeMacroFilter={mapMacroFilter}
            customPortraits={customPortraits}
            onMacroFilterChange={handleMacroFilterChange}
            onSelectRegion={(id) => setSelectedRegionId(id)}
          />
          <RegionDossier
            region={activeRegion}
            regionIndex={activeRegionIndex}
            totalRegions={REGIONS.length}
            allRegions={REGIONS}
            customPortraits={customPortraits}
            onSelectRegion={(id) => setSelectedRegionId(id)}
            onOpenLightbox={(regionId, slot) => setLightbox({ regionId, slot })}
            onCompareWithRegion={handleCompareWithRegion}
            onOpenWorkbenchForRegion={handleOpenWorkbenchForRegion}
          />
        </main>
      )}

      {activeView === 'catalog' && (
        <CatalogView
          regions={REGIONS}
          customPortraits={customPortraits}
          onInspectOnMap={handleInspectOnMap}
          onCompareRegion={handleCompareWithRegion}
          onOpenLightbox={(regionId, slot) => setLightbox({ regionId, slot })}
        />
      )}

      {activeView === 'compare' && (
        <CompareView
          regions={REGIONS}
          leftRegionId={comparePair[0]}
          rightRegionId={comparePair[1]}
          customPortraits={customPortraits}
          onChangePair={(left, right) => setComparePair([left, right])}
          onInspectOnMap={handleInspectOnMap}
          onOpenLightbox={(regionId, slot) => setLightbox({ regionId, slot })}
        />
      )}

      {activeView === 'workbench' && (
        <WorkbenchView
          regions={REGIONS}
          initialRegionId={activeRegion.id}
          customPortraits={customPortraits}
          onApplySlicedOutputs={handleApplySlicedOutputs}
          onClearCustomPortraits={() => setCustomPortraits({})}
          onInspectRegionOnMap={handleInspectOnMap}
        />
      )}

      {lightbox && lightboxRegion && (
        <LightboxModal
          region={lightboxRegion}
          slot={lightbox.slot}
          customPortraits={customPortraits}
          onChangeSlot={(slot) => setLightbox({ ...lightbox, slot })}
          onClose={() => setLightbox(null)}
          onJumpToUpload={handleOpenWorkbenchForRegion}
        />
      )}
    </div>
  );
}
