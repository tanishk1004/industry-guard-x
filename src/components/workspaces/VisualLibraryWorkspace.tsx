import React, { useMemo, useState } from 'react';
import { ArrowRight, Box, Factory, Layers, Search, Train } from 'lucide-react';
import {
  ALL_VISUAL_ASSETS,
  INDUSTRY_SECTOR_VISUALS,
  INDUSTRIAL_PARTS_VISUALS,
  TRANSPORT_VISUALS,
  VisualAssetEntry,
  VisualDomain,
  resolveVisualForQuery,
} from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';
import { useApp } from '../../context/AppContext';
import { WorkspaceId } from '../../types/app';

export const VisualLibraryWorkspace: React.FC = () => {
  const { setWorkspace } = useApp();
  const [domainFilter, setDomainFilter] = useState<'all' | VisualDomain>('all');
  const [only3D, setOnly3D] = useState(false);
  const [query, setQuery] = useState('');
  const [modalAsset, setModalAsset] = useState<VisualAssetEntry | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      domainFilter === 'parts'
        ? INDUSTRIAL_PARTS_VISUALS
        : domainFilter === 'industry'
          ? INDUSTRY_SECTOR_VISUALS
          : domainFilter === 'transport'
            ? TRANSPORT_VISUALS
            : ALL_VISUAL_ASSETS;

    return base.filter((it) => {
      if (only3D && !it.hasInteractive3D) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        it.keywords.some((k) => k.includes(q)) ||
        it.components.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [domainFilter, only3D, query]);

  const featuredMatch = useMemo(() => (query.trim() ? resolveVisualForQuery(query) : null), [query]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-mono text-[#00C8E8]">
            {INDUSTRIAL_PARTS_VISUALS.length} Spare Parts · {INDUSTRY_SECTOR_VISUALS.length} Manufacturing Sectors · {TRANSPORT_VISUALS.length} Transport Systems
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight" style={{ textWrap: 'balance' }}>
            Universal 3D Machine Parts & Visual Library
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Studio industrial photography paired with interactive Three.js cutaway assemblies and CAD reference blueprints.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalAsset(INDUSTRIAL_PARTS_VISUALS[0])}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <Box className="w-4 h-4" />
          Launch Gearbox 3D Cutaway
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0F192B] border border-slate-800">
          {[
            { id: 'all', label: 'All Visuals', icon: Layers },
            { id: 'parts', label: 'Machine Parts', icon: Box },
            { id: 'industry', label: 'Industries', icon: Factory },
            { id: 'transport', label: 'Transport', icon: Train },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = domainFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDomainFilter(tab.id as 'all' | VisualDomain)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                  active ? 'bg-[#00A3FF]/15 text-[#00C8E8]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOnly3D((v) => !v)}
          className={`px-3 py-2 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap ${
            only3D
              ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8]'
              : 'border-slate-800 bg-[#0F192B] text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          Interactive 3D Only
        </button>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search silk reeling, gearbox, soap plodder, brake caliper, turbine..."
            className="w-full rounded-lg border border-slate-800 bg-[#0F192B] pl-9 pr-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#00C8E8]"
          />
        </div>
      </div>

      {/* Dynamic AI Visual Match spotlight when searching */}
      {featuredMatch && (
        <div className="rounded-xl border border-[#00A3FF]/40 bg-[#0F192B] p-4 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          <div className="md:col-span-5">
            <UniversalAssetImage
              asset={featuredMatch}
              aspectClass="aspect-[16/10] h-full rounded-lg border border-slate-800"
              onInspect3D={featuredMatch.hasInteractive3D ? () => setModalAsset(featuredMatch) : undefined}
            />
          </div>
          <div className="md:col-span-7 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#00C8E8]">
                Closest Visual Match · {featuredMatch.category}
              </div>
              <h2 className="text-xl font-bold text-[#F8FAFC]">{featuredMatch.title}</h2>
              <p className="text-xs text-[#94A3B8]">{featuredMatch.subtitle}</p>
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[11px] font-mono text-[#CBD5E1] mb-1">Key Components</div>
                  <div className="text-[#94A3B8]">{featuredMatch.components.slice(0, 4).join(' · ')}</div>
                </div>
                <div>
                  <div className="text-[11px] font-mono text-[#CBD5E1] mb-1">Sensor Locations</div>
                  <div className="text-[#94A3B8]">{featuredMatch.sensors.slice(0, 3).join(' · ')}</div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setModalAsset(featuredMatch)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                {featuredMatch.hasInteractive3D ? 'Open Interactive 3D Cutaway' : 'Open 2D Reference Sheet'}
              </button>
              {featuredMatch.targetWorkspace && (
                <button
                  type="button"
                  onClick={() => setWorkspace(featuredMatch.targetWorkspace as WorkspaceId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 text-xs text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer"
                >
                  Open Module
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Results Count */}
      <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
        Showing {items.length} visual asset{items.length === 1 ? '' : 's'}
      </div>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((asset) => (
          <article
            key={asset.id}
            onClick={() => setModalAsset(asset)}
            className="group rounded-xl border border-slate-800 bg-[#0F192B] hover:border-[#00A3FF]/60 overflow-hidden flex flex-col transition cursor-pointer"
          >
            <UniversalAssetImage
              asset={asset}
              onInspect3D={asset.hasInteractive3D ? () => setModalAsset(asset) : undefined}
            />
            <div className="p-4 flex flex-col flex-1 justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-[#94A3B8]">
                  {asset.category} · {asset.components.length} parts · {asset.sensors.length} sensors
                </div>
                <h3 className="text-sm font-semibold text-[#F8FAFC] group-hover:text-[#00C8E8] transition">
                  {asset.title}
                </h3>
                <p className="text-xs text-[#94A3B8] line-clamp-2">{asset.subtitle}</p>
              </div>
              <div className="pt-2.5 border-t border-slate-800/70 flex items-center justify-between text-[11px] text-[#00C8E8] font-medium">
                <span>{asset.hasInteractive3D ? 'Inspect 3D Cutaway' : 'View 2D Specs'}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </article>
        ))}
      </div>

      {modalAsset && (
        <UniversalAssetModal asset={modalAsset} onClose={() => setModalAsset(null)} />
      )}
    </div>
  );
};
