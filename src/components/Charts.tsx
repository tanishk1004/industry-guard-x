import React from 'react';

interface Series {
  name: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

export const TimeSeriesChart: React.FC<{
  title: string;
  subtitle?: string;
  labels: string[];
  series: Series[];
  unit?: string;
  height?: number;
}> = ({ title, subtitle, labels, series, unit = '', height = 175 }) => {
  const width = 560;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = series.flatMap((s) => s.values);
  const rawMin = allVals.length ? Math.min(...allVals) : 0;
  const rawMax = allVals.length ? Math.max(...allVals) : 100;
  const minVal = rawMin === rawMax ? rawMin - 5 : rawMin - (rawMax - rawMin) * 0.1;
  const maxVal = rawMin === rawMax ? rawMax + 5 : rawMax + (rawMax - rawMin) * 0.1;
  const span = Math.max(0.001, maxVal - minVal);

  const count = Math.max(1, ...series.map((s) => s.values.length));

  const buildPath = (vals: number[]) => {
    if (vals.length === 0) return '';
    return vals
      .map((v, i) => {
        const x = padL + (vals.length === 1 ? innerW / 2 : (i / (count - 1)) * innerW);
        const y = padT + innerH - ((v - minVal) / span) * innerH;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-[#F8FAFC]">{title}</h3>
          {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-0.5 inline-block" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      </div>

      {allVals.length === 0 ? (
        <div className="h-[150px] flex items-center justify-center text-xs text-[#94A3B8] border border-dashed border-slate-800 rounded">
          No telemetry points recorded yet
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible" role="img" aria-label={title}>
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + innerH * (1 - frac);
            const val = minVal + span * frac;
            return (
              <g key={frac}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#1E293B" strokeWidth="1" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#64748B" fontSize="10" className="font-mono tabular-nums">
                  {val.toFixed(val >= 100 ? 0 : 1)}
                  {unit && frac === 1 ? unit : ''}
                </text>
              </g>
            );
          })}

          {series.map((s) => (
            <path
              key={s.name}
              d={buildPath(s.values)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeDasharray={s.dashed ? '5 4' : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {labels.length > 0 && (
            <>
              <text x={padL} y={height - 6} textAnchor="start" fill="#64748B" fontSize="10" className="font-mono">
                {labels[0]}
              </text>
              {labels.length > 2 && (
                <text x={padL + innerW / 2} y={height - 6} textAnchor="middle" fill="#64748B" fontSize="10" className="font-mono">
                  {labels[Math.floor(labels.length / 2)]}
                </text>
              )}
              <text x={width - padR} y={height - 6} textAnchor="end" fill="#64748B" fontSize="10" className="font-mono">
                {labels[labels.length - 1]}
              </text>
            </>
          )}
        </svg>
      )}
    </div>
  );
};

export const BarMetricChart: React.FC<{
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number; color: string; unit?: string }>;
}> = ({ title, subtitle, items }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-[#F8FAFC]">{title}</h3>
        {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
      </div>
      <div className="space-y-2.5">
        {items.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] truncate">{item.label}</span>
              <span className="font-mono tabular-nums text-[#F8FAFC]">
                {item.value}
                {item.unit || ''}
              </span>
            </div>
            <div className="h-2 bg-[#0B1220] rounded overflow-hidden">
              <div
                className="h-full rounded transition-all duration-300"
                style={{ width: `${Math.min(100, (item.value / maxVal) * 100)}%`, backgroundColor: item.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SpectrogramGrid: React.FC<{ matrix: number[][] }> = ({ matrix }) => {
  if (!matrix || matrix.length === 0) return null;
  const flat = matrix.flat();
  const max = Math.max(0.01, ...flat);
  return (
    <div className="grid gap-0.5 bg-[#0B1220] p-2 rounded border border-slate-800" style={{ gridTemplateColumns: `repeat(${matrix.length}, minmax(0, 1fr))` }}>
      {Array.from({ length: 16 }).map((_, bandIdx) =>
        matrix.map((frame, frameIdx) => {
          const val = frame[15 - bandIdx] ?? 0;
          const intensity = Math.min(1, val / max);
          const bg =
            intensity > 0.72
              ? 'bg-[#EF4444]'
              : intensity > 0.45
                ? 'bg-[#F59E0B]'
                : intensity > 0.2
                  ? 'bg-[#00C8E8]'
                  : 'bg-[#172437]';
          return <div key={`${frameIdx}-${bandIdx}`} className={`h-2.5 rounded-[1px] ${bg}`} style={{ opacity: 0.25 + intensity * 0.75 }} />;
        })
      )}
    </div>
  );
};
