import type { AppView } from '../types/atlas';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'map', label: '地图探索' },
  { id: 'catalog', label: '24区图录' },
  { id: 'compare', label: '双区对照' },
  { id: 'workbench', label: '切图与部署' },
];

export function TopBar({ activeView, onNavigate }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#0B0C0E]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="font-editorial shrink-0 whitespace-nowrap text-lg font-semibold tracking-wide text-[#F3F1EC] transition-colors hover:text-[#C8A26A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8A26A] sm:text-xl"
        >
          世界美学图鉴
        </button>

        {/* Zone 2: 4 Single-line Navigation Links */}
        <nav
          aria-label="主导航"
          className="flex min-w-0 items-center gap-4 overflow-x-auto sm:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative shrink-0 whitespace-nowrap py-4 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A26A] sm:text-sm ${
                  isActive
                    ? 'text-[#F3F1EC]'
                    : 'text-[#A1A6B0] hover:text-[#F3F1EC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#C8A26A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('workbench')}
            className="whitespace-nowrap rounded border border-[#C8A26A]/60 bg-[#C8A26A] px-3.5 py-1.5 text-xs font-semibold text-[#0B0C0E] transition-colors hover:bg-[#D5B27E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A26A] sm:px-4 sm:py-2"
          >
            上传拼图
          </button>
        </div>
      </div>
    </header>
  );
}
