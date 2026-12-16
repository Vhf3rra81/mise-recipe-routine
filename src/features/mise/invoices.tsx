import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal, Field } from './shared';
import type { Snapshot } from './sync-model';
import { useMise } from './store';
import { useTranslation } from './use-language';
import { productKey, today, money } from './domain';
import { toStockUnit } from './movements';
import { stockProducts, receiveInvoice, type InvoiceLine } from './purchases-ledger';
export function InvoiceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, save, capture } = useMise();
  const tr = useTranslation();
  const [base, setBase] = useState<Snapshot>();
  const [supplier, setSupplier] = useState('');
  const [number, setNumber] = useState('');
  const [date, setDate] = useState('');
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setBase(capture()); setSupplier(''); setNumber(''); setDate(today()); setLines([]); setPick(''); setError(''); } }, [open]);
  const catalog = stockProducts(data).filter((r,i,a) => a.findIndex(x => productKey(x.product) === productKey(r.product)) === i);
  function add() {
    const r = catalog.find(x => productKey(x.product) === pick);
    if (!r) return;
    const rule = data.products?.[pick];
    const unit = toStockUnit(0, r.unit, rule)?.unit ?? r.unit;
    setLines([...lines, { product: r.product, unit, qty: 0, price: Number(rule?.price ?? 0) }]); setPick('');
  }
  async function submit() {
    setBusy(true); setError('');
    try {
      const invoice = { id: crypto.randomUUID(), supplier, number, date, lines };
      receiveInvoice(data, invoice);
      if (await save(d => receiveInvoice(d, invoice), [], base)) onClose();
      else setError(tr("Não foi possível guardar. Verifique o aviso da conta e se a fatura já foi registada."));
    } catch(e) { setError(tr(e instanceof Error ? e.message : 'Não foi possível guardar.')); }
    finally { setBusy(false); }
  }
  return <Modal open={open} onClose={() => { if (!busy) onClose(); }} title={tr('Inserir fatura')} description={tr('Registe os artigos recebidos. As quantidades entram no stock e o preço atualiza o custo de compra.')}>
    <div className="stock-form">
      <Field label={tr('Fornecedor')}><input value={supplier} onChange={e => setSupplier(e.target.value)} /></Field>
      <Field label={tr('Número da fatura')}><input value={number} onChange={e => setNumber(e.target.value)} /></Field>
      <Field label={tr('Data de receção')} voice={false}><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label={tr('Produto das fichas')} voice={false}><select value={pick} onChange={e => setPick(e.target.value)}><option value="">{tr('Escolher produto')}</option>{catalog.map(r => <option key={productKey(r.product)} value={productKey(r.product)}>{r.product}</option>)}</select></Field>
      <Button variant="outline" disabled={!pick || busy} onClick={add}>{tr('Adicionar produto')}</Button>
      {lines.map((line,i) => <div key={i} className="rounded-lg border border-border p-3 space-y-2">
        <strong>{line.product} · {line.unit}</strong>
        <Field label={tr('Quantidade recebida de {0}', [line.product])} voice={false}><input type="number" min="0" step="any" value={line.qty || ''} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, qty: Number(e.target.value) } : x))} /></Field>
        <Field label={tr('Preço unitário de {0} (€)', [line.product])} voice={false}><input type="number" min="0" step="any" value={line.price} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, price: Number(e.target.value) } : x))} /></Field>
        <Button variant="ghost" disabled={busy} onClick={() => setLines(lines.filter((_,j) => j !== i))}>{tr('Remover')}</Button>
      </div>)}
      <p>{tr('Total')} · {money(lines.reduce((sum,l) => sum + l.qty * l.price, 0))}</p>
      {error && <p role="alert" className="warning">{error}</p>}
      <div className="form-actions"><Button variant="outline" disabled={busy} onClick={onClose}>{tr('Cancelar')}</Button><Button disabled={busy} onClick={submit}>{tr('Guardar fatura')}</Button></div>
    </div>
  </Modal>;
}
