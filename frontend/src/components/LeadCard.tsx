import { useDraggable } from '@dnd-kit/core';
import { money, SOURCE_LABEL, type Lead } from '../types';

export const scoreColor = (score: number) =>
  score >= 70 ? 'bg-emerald-100 text-emerald-800' : score >= 40 ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700';

export function LeadCardBody({ lead }: { lead: Lead }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold">{lead.fullName}</p>
        <span className={`rounded-full px-2 text-xs font-bold ${scoreColor(lead.leadScore)}`} title="Lead score">{lead.leadScore}</span>
      </div>
      <p className="truncate text-xs text-slate-500">{lead.company ?? 'Sin empresa'}</p>
      <p className="mt-2 flex justify-between text-xs">
        <span className="text-indigo-700">{SOURCE_LABEL[lead.campaignSource]}</span>
        <span>{money(lead.budgetEstimated)}</span>
      </p>
    </>
  );
}

export default function LeadCard({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      // Enter abre el detalle; la barra espaciadora toma y suelta la tarjeta.
      onKeyDown={(e) => (e.key === 'Enter' && !isDragging ? onOpen() : listeners?.['onKeyDown']?.(e))}
      className={`card cursor-grab touch-manipulation p-3 hover:border-indigo-400 ${isDragging ? 'opacity-30' : ''}`}
    >
      <LeadCardBody lead={lead} />
    </div>
  );
}
