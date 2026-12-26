import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/client';
import { useSendEmail } from '../api/hooks';
import { TONES, type EmailDraft, type Tone } from '../types';

export default function EmailCopilot({ leadId, email }: { leadId: string; email: string }) {
  const [tone, setTone] = useState<Tone>('consultivo');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState('');
  const send = useSendEmail(leadId);
  const draft = useMutation({
    mutationFn: () => api<EmailDraft>(`/leads/${leadId}/draft-email`, 'POST', { tone }),
    onSuccess: (d) => {
      setSubject(d.subject);
      setBody(d.body);
      setCopied('');
      send.reset();
    },
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied('Copiado');
    } catch {
      setCopied('No se pudo copiar');
    }
  }

  const failure = draft.error ?? send.error;

  return (
    <div className="card space-y-2">
      <h3 className="text-sm font-semibold">Copiloto de correo</h3>
      <div className="flex gap-2">
        <select className="input" aria-label="Tono" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
          {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="btn whitespace-nowrap" disabled={draft.isPending} onClick={() => draft.mutate()}>{draft.isPending ? 'Generando…' : 'Generar'}</button>
      </div>
      {draft.data && (
        <>
          <p className="text-xs text-slate-500">
            {draft.data.source === 'template' ? 'Borrador de plantilla (sin IA).' : `Borrador generado con ${draft.data.source}.`} Revísalo antes de enviar a {email}.
          </p>
          <input className="input" aria-label="Asunto" maxLength={200} value={subject} onChange={(e) => { setSubject(e.target.value); send.reset(); }} />
          <textarea className="input" aria-label="Cuerpo" rows={9} maxLength={5000} value={body} onChange={(e) => { setBody(e.target.value); send.reset(); }} />
          <div className="flex items-center gap-2">
            <button className="btn" disabled={send.isPending || send.isSuccess || !subject.trim() || !body.trim()} onClick={() => send.mutate({ subject, body })}>{send.isPending ? 'Enviando…' : 'Enviar'}</button>
            <button className="btn-ghost" onClick={() => void copy()}>Copiar</button>
            <span role="status" className="text-sm text-emerald-700">
              {send.isSuccess ? (send.data.mode === 'mock' ? 'Envío simulado' : 'Enviado') : copied}
            </span>
          </div>
        </>
      )}
      {failure && <p role="alert" className="text-sm text-red-600">{failure.message}</p>}
    </div>
  );
}
