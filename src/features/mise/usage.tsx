import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from './shared';
import type { Snapshot } from './sync-model';
import { useMise } from './store';
import { useTranslation } from './use-language';
import { exactQuantity, recipeUnitLabel, money } from './domain';
import { closeUsage, currentUsage, type UsedRow } from './purchases-ledger';
export function UsageTable({ rows }: { rows: UsedRow[] }) {
  const tr = useTranslation();
  return <div className="table-wrap"><table className="shopping-table"><thead><tr><th>{tr('PRODUTO')}</th><th>{tr('TOTAL UTILIZADO')}</th></tr></thead><tbody>{rows.map(r => <tr key={`${r.productKey}|${r.unit}`}><td>{r.product}</td><td>{exactQuantity(r.amount)} {recipeUnitLabel(r.unit)}</td></tr>)}</tbody></table></div>;
}
export function UsageHistory() {
  const { data, save, capture } = useMise();
  const tr = useTranslation();
  const [base, setBase] = useState<Snapshot>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const rows = currentUsage(data);
  async function reset() {
    setBusy(true);
    try { const id = crypto.randomUUID(); const stamp = new Date().toISOString(); if (await save(d => closeUsage(d,id,stamp), [], base)) setOpen(false); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 mt-6">
    <h2 className="font-display text-xl">{tr('Consumo de mise-en-place')}</h2>
    <p className="hint">{tr('Consumos das tarefas concluídas desde o último reset. Reaberturas aparecem como correções, sem apagar o histórico.')}</p>
    <UsageTable rows={rows} />
    <Button variant="outline" disabled={!rows.length} onClick={() => { setBase(capture()); setOpen(true); }}>{tr('Reiniciar lista')}</Button>
    <details><summary className="cursor-pointer">{tr('Histórico de listas')}</summary>{(data.purchaseCycles ?? []).filter(c => c.id !== 'current').sort((a,b) => b.closedAt.localeCompare(a.closedAt)).map(c => <div key={c.id} className="mt-3"><h3>{new Date(c.closedAt).toLocaleString()}</h3><UsageTable rows={c.rows} /></div>)}</details>
    <details><summary className="cursor-pointer">{tr('Faturas registadas')}</summary>{(data.invoices ?? []).map(i => <div key={i.id} className="mt-3"><strong>{i.supplier} · {i.number} · {i.date}</strong><ul>{i.lines.map((l,j) => <li key={j}>{l.product} · {exactQuantity(l.qty)} {recipeUnitLabel(l.unit)} · {money(l.price)} / {recipeUnitLabel(l.unit)}</li>)}</ul></div>)}</details>
    <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={tr('Reiniciar lista')} description={tr('Arquivar os totais atuais e iniciar uma lista vazia? As tarefas, faturas e movimentos de stock serão mantidos.')}>
      <div className="form-actions"><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>{tr('Cancelar')}</Button><Button disabled={busy} onClick={reset}>{tr('Arquivar e reiniciar')}</Button></div>
    </Modal>
  </section>;
}
