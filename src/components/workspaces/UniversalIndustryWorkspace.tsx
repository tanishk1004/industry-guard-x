import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Box, Factory, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VisualAssetEntry, resolveVisualForSector } from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';

interface IndustrySector {
  sector_id: string;
  name: string;
  group: string;
  process_flow: string[];
  machine_categories: string[];
  example_manufacturers: string[];
  sensors_used: string[];
  common_faults: string[];
  uncommon_faults: string[];
  maintenance_highlights: string[];
  manual_reference: string;
  india_clusters: string[];
  basis: string;
}

interface IndustriesResponse {
  total: number;
  filtered: number;
  industries: IndustrySector[];
  data_notice: string;
}

export const UniversalIndustryWorkspace: React.FC = () => {
  const { apiFetch, pushToast, setWorkspace } = useApp();
  const [data, setData] = useState<IndustriesResponse | null>(null);
  const [group, setGroup] = useState<string>('ALL');
  const [query, setQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>('IND-TEX-SILK');
  const [modalAsset, setModalAsset] = useState<VisualAssetEntry | null>(null);

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (group !== 'ALL') p.set('group', group);
      if (query.trim()) p.set('q', query.trim());
      const res = await apiFetch<IndustriesResponse>(`/api/uni/industries?${p.toString()}`);
      setData(res);
      if (res.industries.length && !res.industries.some((i) => i.sector_id === selectedId)) {
        setSelectedId(res.industries[0].sector_id);
      }
    } catch (err) {
      pushToast('error', 'Industry DB Error', err instanceof Error ? err.message : 'Unable to load sectors.');
    }
  }, [apiFetch, group, pushToast, query, selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = data?.industries.find((i) => i.sector_id === selectedId) || data?.industries[0] || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Global Universal Manufacturing Industry Database ({data?.total ?? 17} Sectors)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5 flex items-center gap-2">
            <Factory className="w-5 h-5 text-[#00C8E8]" />
            Silk, Soap, Food, Automotive & Heavy Manufacturing Knowledge Base
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">{data?.data_notice || 'Loading global industry catalog...'}</p>
        </div>
        <button
          onClick={() => setWorkspace('universal_parts_3d')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-bold cursor-pointer"
        >
          Open 10-Layer 3D Parts Inspector
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          { id: 'ALL', label: 'All 17 Sectors' },
          { id: 'textile_silk', label: 'Textile & Silk' },
          { id: 'soap_chemical', label: 'Soap & Chemical' },
          { id: 'food_beverage', label: 'Food & Beverage' },
          { id: 'automotive', label: 'Automotive' },
          { id: 'other', label: 'Steel, Pharma, Energy & More' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setGroup(t.id)}
            className={`px-3 py-1.5 rounded border cursor-pointer ${
              group === t.id ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0F192B] border-slate-800 text-[#94A3B8]'
            }`}
          >
            {t.label}
          </button>
        ))}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search silk reeling, soap plodder, kiln, CNC, pharma..."
            className="w-full bg-[#0F192B] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-[#F8FAFC]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Sector List */}
        <div className="xl:col-span-4 space-y-2 max-h-[560px] overflow-y-auto pr-1">
          {(data?.industries || []).map((ind) => (
            <button
              key={ind.sector_id}
              onClick={() => setSelectedId(ind.sector_id)}
              className={`w-full text-left p-3 rounded-lg border cursor-pointer transition ${
                active?.sector_id === ind.sector_id
                  ? 'bg-[#00C8E8]/12 border-[#00C8E8] text-[#F8FAFC]'
                  : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-[#00C8E8]">{ind.sector_id}</span>
                <span className={ind.basis === 'PUBLIC_REFERENCE' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>{ind.basis}</span>
              </div>
              <div className="text-sm font-bold text-[#F8FAFC] mt-0.5">{ind.name}</div>
              <div className="text-[11px] text-[#94A3B8] mt-1 truncate">{ind.machine_categories.slice(0, 3).join(' · ')}</div>
            </button>
          ))}
        </div>

        {/* Sector Detail View */}
        <div className="xl:col-span-8">
          {!active ? (
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-6 text-xs text-[#94A3B8]">
              Select a manufacturing sector to inspect process workflows, equipment categories, sensors, and failure modes.
            </div>
          ) : (
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-mono text-[#00C8E8]">{active.sector_id}</span>
                  <h2 className="text-lg font-bold text-[#F8FAFC]">{active.name}</h2>
                </div>
                <span className="font-mono text-[10px] px-2 py-1 rounded border border-[#F59E0B]/40 text-[#F59E0B]">
                  BASIS: {active.basis}
                </span>
              </div>

              {(() => {
                const sectorVisual = resolveVisualForSector(`${active.sector_id} ${active.name}`);
                return (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch rounded-lg border border-slate-800 bg-[#0B1220] p-3">
                    <div className="md:col-span-5">
                      <UniversalAssetImage
                        asset={sectorVisual}
                        aspectClass="aspect-[16/10] h-full rounded-md border border-slate-800"
                        onInspect3D={sectorVisual.hasInteractive3D ? () => setModalAsset(sectorVisual) : undefined}
                      />
                    </div>
                    <div className="md:col-span-7 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-[10px] font-mono text-[#00C8E8]">
                          Sector Equipment Visual · {sectorVisual.hasInteractive3D ? 'Interactive 3D Available' : '2D Technical Reference'}
                        </div>
                        <div className="text-sm font-semibold text-[#F8FAFC]">{sectorVisual.title}</div>
                        <p className="text-xs text-[#94A3B8]">{sectorVisual.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalAsset(sectorVisual)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold cursor-pointer"
                      >
                        <Box className="w-3.5 h-3.5" />
                        {sectorVisual.hasInteractive3D ? 'Open 3D Cutaway Model' : 'Open Reference Specs'}
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div>
                <div className="text-[10px] font-mono uppercase text-[#64748B] mb-1.5">Production Process Flow</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {active.process_flow.map((step, i) => (
                    <React.Fragment key={step}>
                      <span className="px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-[#F8FAFC]">{step}</span>
                      {i < active.process_flow.length - 1 && <span className="text-[#00C8E8]">→</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-[#00C8E8]">Core Machine Categories</div>
                  <ul className="list-disc list-inside space-y-0.5 text-[#CBD5E1]">
                    {active.machine_categories.map((m) => <li key={m}>{m}</li>)}
                  </ul>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-[#22C55E]">Sensors & Instrumentation</div>
                  <div className="flex flex-wrap gap-1.5">
                    {active.sensors_used.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-[#172437] border border-slate-700 text-[10px] font-mono text-[#22C55E]">{s}</span>
                    ))}
                  </div>
                  <div className="text-[10px] font-mono uppercase text-[#64748B] pt-2">India Manufacturing Clusters</div>
                  <div className="text-[#CBD5E1]">{active.india_clusters.join(' · ')}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-[#F59E0B]">Common Failure Modes</div>
                  <ul className="list-disc list-inside text-[#CBD5E1] space-y-0.5">
                    {active.common_faults.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-[#EF4444]">Uncommon / High-Severity Modes</div>
                  <ul className="list-disc list-inside text-[#CBD5E1] space-y-0.5">
                    {active.uncommon_faults.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                </div>
              </div>

              <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">Maintenance & Reference Documentation</div>
                <ul className="list-disc list-inside text-[#22C55E] space-y-0.5">
                  {active.maintenance_highlights.map((h) => <li key={h}>{h}</li>)}
                </ul>
                <div className="text-[11px] text-[#94A3B8] pt-1 border-t border-slate-800">
                  <strong className="text-[#F8FAFC]">OEM Note:</strong> {active.example_manufacturers.join(', ')} · <strong>Manual:</strong> {active.manual_reference}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button onClick={() => setWorkspace('universal_parts_3d')} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                  Inspect Spare Parts in 3D
                </button>
                <button onClick={() => setWorkspace('india_factory_3d')} className="px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-[#F8FAFC] cursor-pointer hover:border-[#00C8E8]">
                  View India Factory Clusters
                </button>
                <button onClick={() => setWorkspace('sensor_fault_sim')} className="px-3 py-1.5 rounded bg-[#172437] border border-[#F59E0B]/50 text-[#F59E0B] cursor-pointer">
                  Simulate Fault in This Sector
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {modalAsset && (
        <UniversalAssetModal asset={modalAsset} onClose={() => setModalAsset(null)} />
      )}
    </div>
  );
};
