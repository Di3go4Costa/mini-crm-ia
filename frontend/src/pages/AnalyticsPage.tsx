import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import { toQuery } from '../api/hooks';
import { money, SOURCE_LABEL, SOURCES, STAGE_LABEL, type CampaignSource, type Funnel } from '../types';

export default function AnalyticsPage() {
  const [filters, setFilters] = useState({ from: '', to: '', source: '' });
  const { data, error } = useQuery({
    queryKey: ['funnel', filters],
    queryFn: () => api<Funnel>(`/analytics/funnel?${toQuery(filters)}`),
    placeholderData: (previous) => previous,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-semibold">Métricas del embudo</h1>
        <input className="input !w-40" type="date" aria-label="Desde" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <input className="input !w-40" type="date" aria-label="Hasta" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        <select className="input !w-52" aria-label="Campaña" value={filters.source} onChange={(e) => setFilters({ ...filters, source: e.target.value })}>
          <option value="">Todas las campañas</option>
          {SOURCES.map((s: CampaignSource) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Leads', String(data.total)],
              ['Tasa de cierre', `${data.winRate}%`],
              ['Pipeline abierto', money(data.pipelineValue)],
              ['Pipeline ponderado', money(data.weightedPipelineValue)],
            ].map(([label, value]) => (
              <div key={label} className="card">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <div className="card">
            <h2 className="mb-2 text-sm font-semibold">Leads por etapa actual</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.stages.map((s) => ({ name: STAGE_LABEL[s.stage], Leads: s.count }))} margin={{ top: 20 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} width={30} />
                <Tooltip />
                <Bar dataKey="Leads" fill="#4f46e5" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="Leads" position="top" fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="mb-2 text-sm font-semibold">Conversión entre etapas</h2>
              {data.conversions.map((c) => (
                <div key={c.to} className="mb-3 text-sm">
                  <p className="flex justify-between"><span>{STAGE_LABEL[c.from]} → {STAGE_LABEL[c.to]}</span><strong>{c.rate}%</strong></p>
                  <div className="h-2 rounded bg-slate-200"><div className="h-2 rounded bg-indigo-600" style={{ width: `${c.rate}%` }} /></div>
                </div>
              ))}
            </div>
            <div className="card">
              <h2 className="mb-2 text-sm font-semibold">Fuentes por lead score promedio</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th>Fuente</th><th>Leads</th><th>Score</th></tr></thead>
                <tbody>
                  {data.topSources.map((s) => (
                    <tr key={s.source} className="border-t border-slate-100"><td className="py-1">{SOURCE_LABEL[s.source]}</td><td>{s.leads}</td><td>{s.avgScore}</td></tr>
                  ))}
                </tbody>
              </table>
              {data.total === 0 && <p className="text-sm text-slate-500">No hay leads con estos filtros.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
