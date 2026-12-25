import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Box, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkspaceId } from '../../types/app';
import { VisualAssetEntry, resolveVisualForQuery } from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';

interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  workspace: string;
  basis: string;
}

interface SearchResponse {
  query: string;
  total_matches: number;
  results: SearchResult[];
}

const EXAMPLE_SEARCHES = [
  'Silk reeling machine',
  'Soap manufacturing plodder',
  'Industrial hydraulic pump',
  'Car engine internal components',
  'Bus braking system',
  'Railway locomotive gearbox',
  'Factory conveyor motor',
  'bearing overheating',
];

const TYPE_BADGE: Record<string, string> = {
  industry: 'text-[#00C8E8] border-[#00C8E8]/40 bg-[#00C8E8]/10',
  machine_3d: 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10',
  spare_part: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10',
  india_factory: 'text-[#A855F7] border-[#A855F7]/40 bg-[#A855F7]/10',
  vehicle: 'text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10',
  sensor: 'text-[#14B8A6] border-[#14B8A6]/40 bg-[#14B8A6]/10',
  fault: 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10',
  live_machine: 'text-[#CBD5E1] border-slate-600 bg-slate-800',
};

export const UniversalSearchWorkspace: React.FC = () => {
  const { apiFetch, pushToast, setWorkspace } = useApp();
  const [query, setQuery] = useState('');
  const [res, setRes] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalAsset, setModalAsset] = useState<VisualAssetEntry | null>(null);

  const runSearch = useCallback(async (qText: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<SearchResponse>(`/api/uni/search?q=${encodeURIComponent(qText)}`);
      setRes(data);
    } catch (err) {
      pushToast('error', 'Search Error', err instanceof Error ? err.message : 'Unable to execute universal search.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, pushToast]);

  useEffect(() => {
    void runSearch('');
  }, [runSearch]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-800 pb-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
          Global Universal Search & Discovery Engine
        </div>
        <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5 flex items-center gap-2">
          <Search className="w-5 h-5 text-[#00C8E8]" />
          Search Industries, Factories, Machines, Spare Parts, Vehicles & Faults
        </h1>
      </div>

      <form onSubmit={onSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try: Silk reeling machine, Soap plodder, Railway locomotive gearbox, bearing..."
            className="w-full bg-[#0F192B] border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-sm text-[#F8FAFC]"
          />
        </div>
        <button type="submit" disabled={loading} className="px-5 py-2.5 rounded-lg bg-[#00C8E8] text-[#0B1220] text-sm font-bold cursor-pointer">
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLE_SEARCHES.map((ex) => (
          <button
            key={ex}
            onClick={() => {
              setQuery(ex);
              void runSearch(ex);
            }}
            className="px-2.5 py-1 rounded bg-[#0F192B] border border-slate-800 text-[11px] font-mono text-[#00C8E8] hover:border-[#00C8E8] cursor-pointer"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="text-xs font-mono text-[#94A3B8]">
        {res ? `${res.total_matches} match(es) across industries, 10-layer 3D parts, India factories, transport twins, sensors, faults & live fleet.` : 'Loading index...'}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(res?.results || []).map((item) => {
          const matchedVisual = resolveVisualForQuery(`${item.title} ${item.subtitle}`);
          return (
            <div
              key={`${item.type}-${item.id}`}
              className="group text-left bg-[#0F192B] border border-slate-800 hover:border-[#00C8E8]/60 rounded-xl overflow-hidden transition flex flex-col justify-between"
            >
              <UniversalAssetImage
                asset={matchedVisual}
                aspectClass="aspect-[16/9]"
                onInspect3D={matchedVisual.hasInteractive3D ? () => setModalAsset(matchedVisual) : undefined}
              />
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] uppercase ${TYPE_BADGE[item.type] || TYPE_BADGE.live_machine}`}>
                      {item.type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#94A3B8]">{item.basis}</span>
                  </div>
                  <div className="text-sm font-bold text-[#F8FAFC]">{item.title}</div>
                  <div className="text-[11px] text-[#94A3B8]">{item.subtitle}</div>
                  <div className="text-[10px] font-mono text-[#64748B] pt-1">
                    {matchedVisual.components.length} components · {matchedVisual.sensors.length} sensor zones
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalAsset(matchedVisual)}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-[#CBD5E1] hover:text-[#00C8E8] cursor-pointer"
                  >
                    <Box className="w-3 h-3 text-[#00C8E8]" />
                    {matchedVisual.hasInteractive3D ? 'Inspect 3D' : '2D Specs'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspace(item.workspace as WorkspaceId)}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-[#00C8E8] hover:underline cursor-pointer"
                  >
                    <span>Open module</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalAsset && (
        <UniversalAssetModal asset={modalAsset} onClose={() => setModalAsset(null)} />
      )}
    </div>
  );
};
