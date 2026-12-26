import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { useDeferredValue, useState } from 'react';
import { useLeads, useMoveStage, type LeadFilters } from '../api/hooks';
import KanbanColumn from '../components/KanbanColumn';
import { LeadCardBody } from '../components/LeadCard';
import LeadDrawer from '../components/LeadDrawer';
import NewLeadModal from '../components/NewLeadModal';
import { SOURCE_LABEL, SOURCES, STAGES, type CampaignSource, type Stage } from '../types';

export default function KanbanPage() {
  const [filters, setFilters] = useState<LeadFilters>({ source: '', minScore: 0, search: '' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const { data: leads = [], isLoading, error } = useLeads(useDeferredValue(filters));
  const move = useMoveStage();

  // El umbral evita que un clic se tome como arrastre; en táctil se mantiene presionado.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], end: ['Space'], cancel: ['Escape'] } }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragId(null);
    const lead = leads.find((l) => l.id === active.id);
    const to = over?.id as Stage | undefined;
    if (lead && to && lead.stage !== to) move.mutate({ id: lead.id, from: lead.stage, to });
  }

  const dragged = leads.find((l) => l.id === dragId);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-semibold">Tablero de ventas</h1>
        <input className="input !w-48" placeholder="Buscar…" aria-label="Buscar" maxLength={100} value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select className="input !w-52" aria-label="Campaña" value={filters.source} onChange={(e) => setFilters({ ...filters, source: e.target.value as CampaignSource | '' })}>
          <option value="">Todas las campañas</option>
          {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm">
          Score ≥ {filters.minScore}
          <input type="range" min={0} max={100} step={5} value={filters.minScore} onChange={(e) => setFilters({ ...filters, minScore: Number(e.target.value) })} />
        </label>
        <button className="btn" onClick={() => setCreating(true)}>Nuevo lead</button>
      </div>

      {(error ?? move.error) && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{(error ?? move.error)?.message}</p>}
      {isLoading && <p className="text-slate-500">Cargando leads…</p>}

      <DndContext sensors={sensors} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
        <div className="flex items-start gap-3 overflow-x-auto pb-4">
          {STAGES.map((stage) => (
            <KanbanColumn key={stage} stage={stage} leads={leads.filter((l) => l.stage === stage)} onOpen={setOpenId} />
          ))}
        </div>
        <DragOverlay>{dragged && <div className="card rotate-2 p-3 shadow-xl"><LeadCardBody lead={dragged} /></div>}</DragOverlay>
      </DndContext>

      {openId && <LeadDrawer key={openId} id={openId} onClose={() => setOpenId(null)} />}
      {creating && <NewLeadModal onClose={() => setCreating(false)} />}
    </>
  );
}
