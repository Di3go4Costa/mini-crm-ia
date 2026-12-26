import { useState, type FormEvent } from 'react';
import { useCreateLead } from '../api/hooks';
import { SOURCE_LABEL, SOURCES, type CampaignSource } from '../types';

export default function NewLeadModal({ onClose }: { onClose: () => void }) {
  const create = useCreateLead();
  const [source, setSource] = useState<CampaignSource>('ORGANIC');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (name: string) => String(data.get(name) ?? '').trim();
    create.mutate(
      {
        fullName: get('fullName'),
        email: get('email'),
        phone: get('phone') || undefined,
        company: get('company') || undefined,
        notes: get('notes') || undefined,
        budgetEstimated: Number(get('budget') || 0),
        campaignSource: source,
      },
      { onSuccess: onClose },
    );
  }

  return (
    <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-slate-900/40 p-4">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label="Nuevo lead" className="card w-full max-w-md space-y-2">
        <h2 className="font-semibold">Nuevo lead</h2>
        <input className="input" name="fullName" placeholder="Nombre completo" required minLength={2} maxLength={120} autoFocus />
        <input className="input" name="email" type="email" placeholder="Correo" required />
        <input className="input" name="phone" placeholder="Teléfono" maxLength={30} />
        <input className="input" name="company" placeholder="Empresa" maxLength={120} />
        <select className="input" aria-label="Campaña" value={source} onChange={(e) => setSource(e.target.value as CampaignSource)}>
          {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
        <input className="input" name="budget" type="number" min={0} placeholder="Presupuesto estimado (USD)" />
        <textarea className="input" name="notes" placeholder="Notas" maxLength={2000} />
        {create.error && <p role="alert" className="text-sm text-red-600">{create.error.message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={create.isPending}>Guardar</button>
        </div>
      </form>
    </div>
  );
}
