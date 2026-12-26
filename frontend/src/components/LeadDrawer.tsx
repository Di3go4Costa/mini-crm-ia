import { useEffect } from 'react';
import { useAddEvent, useLead, useMoveStage } from '../api/hooks';
import { EVENT_LABEL, INTERACTIONS, money, SOURCE_LABEL, STAGE_LABEL, STAGES, type Stage } from '../types';
import EmailCopilot from './EmailCopilot';
import { scoreColor } from './LeadCard';

export default function LeadDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: lead, error } = useLead(id);
  const addEvent = useAddEvent(id);
  const move = useMoveStage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const failure = error ?? addEvent.error ?? move.error;

  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-slate-900/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="Detalle del lead" className="h-full w-full max-w-lg space-y-4 overflow-y-auto bg-slate-50 p-4" onClick={(e) => e.stopPropagation()}>
        <button className="btn-ghost float-right" onClick={onClose}>Cerrar</button>
        {failure && <p role="alert" className="text-sm text-red-600">{failure.message}</p>}
        {!lead ? <p className="text-slate-500">Cargando…</p> : (
          <>
            <header>
              <h2 className="text-lg font-semibold">{lead.fullName}</h2>
              <p className="text-sm text-slate-500">{lead.company ?? 'Sin empresa'} · {lead.email} · {lead.phone ?? 'sin teléfono'}</p>
            </header>
            <div className="card space-y-2 text-sm">
              <p><span className={`rounded-full px-2 font-bold ${scoreColor(lead.leadScore)}`}>Score {lead.leadScore}</span></p>
              <p>{SOURCE_LABEL[lead.campaignSource]} · {money(lead.budgetEstimated)} · {lead.assignedTo?.fullName ?? 'Sin asignar'}</p>
              <label className="block">Etapa
                <select className="input mt-1" value={lead.stage} disabled={move.isPending} onChange={(e) => move.mutate({ id, from: lead.stage, to: e.target.value as Stage })}>
                  {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                </select>
              </label>
              {lead.notes && <p className="whitespace-pre-wrap text-slate-600">{lead.notes}</p>}
            </div>
            <div className="card">
              <h3 className="mb-2 text-sm font-semibold">Registrar interacción</h3>
              <div className="flex flex-wrap gap-2">
                {INTERACTIONS.map((type) => (
                  <button key={type} className="btn-ghost" disabled={addEvent.isPending} onClick={() => addEvent.mutate(type)}>{EVENT_LABEL[type]}</button>
                ))}
              </div>
            </div>
            <EmailCopilot leadId={id} email={lead.email} />
            <div className="card">
              <h3 className="mb-2 text-sm font-semibold">Historial</h3>
              <ul className="space-y-2 text-sm">
                {lead.events.map((e) => (
                  <li key={e.id} className="border-l-2 border-indigo-300 pl-3">
                    <p>{e.description} {e.points !== 0 && <span className={e.points > 0 ? 'text-emerald-600' : 'text-red-600'}>{e.points > 0 ? '+' : ''}{e.points}</span>}</p>
                    <p className="text-xs text-slate-400">{new Date(e.createdAt).toLocaleString('es-CO')} · score {e.scoreAfter}</p>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
