import { useDroppable } from '@dnd-kit/core';
import { money, STAGE_LABEL, type Lead, type Stage } from '../types';
import LeadCard from './LeadCard';

export default function KanbanColumn({ stage, leads, onOpen }: { stage: Stage; leads: Lead[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const total = leads.reduce((sum, l) => sum + l.budgetEstimated, 0);
  return (
    <section ref={setNodeRef} className={`flex w-64 shrink-0 flex-col gap-2 rounded-xl p-2 ${isOver ? 'bg-indigo-100' : 'bg-slate-100'}`}>
      <header className="px-1">
        <h2 className="text-sm font-semibold">{STAGE_LABEL[stage]} <span className="text-slate-400">{leads.length}</span></h2>
        <p className="text-xs text-slate-500">{money(total)}</p>
      </header>
      <div className="flex min-h-[8rem] flex-col gap-2">
        {leads.map((lead) => <LeadCard key={lead.id} lead={lead} onOpen={() => onOpen(lead.id)} />)}
      </div>
    </section>
  );
}
