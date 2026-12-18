import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { readInvoiceDocument } from '@/lib/invoice-import.functions';
import { invoiceMime, MAX_INVOICE_BYTES, proposalLines } from './invoice-import';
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
  const [status, setStatus] = useState('');
  const readDocument = useServerFn(readInvoiceDocument);
  useEffect(() => { if (open) { setBase(capture()); setSupplier(''); setNumber(''); setDate(today()); setLines([]); setPick(''); setError(''); setStatus(''); } }, [open]);
  const catalog = stockProducts(data).filter((r,i,a) => a.findIndex(x => productKey(x.product) === productKey(r.product)) === i);
  function add() {
    const r = catalog.find(x => productKey(x.product) === pick);
    if (!r) return;
    const rule = data.products?.[pick];
    const unit = toStockUnit(0, r.unit, rule)?.unit ?? r.unit;
    setLines([...lines, { product: r.product, unit, qty: 0, price: Number(rule?.price ?? 0) }]); setPick('');
  }
  async function importFile(file: File) {
    if (busy) return;
    const mime = invoiceMime(file.name);
    if (!mime || file.size > MAX_INVOICE_BYTES || !file.size) {
      setError(tr('Escolha um PDF ou imagem JPG, PNG ou WebP até 4 MB.')); return;
    }
    setBusy(true); setError(''); setStatus(tr('A ler a fatura…'));
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < buffer.length; offset += 8192) binary += String.fromCharCode(...buffer.subarray(offset, offset + 8192));
      const result = await readDocument({ data: { name: file.name, mime, file: btoa(binary) } });
      if (!result.ok) {
        const messages = { forbidden: 'Este perfil não pode importar faturas.', credits: 'A leitura de faturas está indisponível por falta de créditos de inteligência artificial.', busy: 'Demasiados pedidos de leitura. Aguarde um momento e tente novamente.', failed: 'Não foi possível ler a fatura. Use um documento mais nítido ou preencha os campos à mão.' };
        setError(tr(messages[result.reason])); setStatus(''); return;
      }
      const proposal = result.proposal;
      if (!proposal.lines.length) { setError(tr('Não foram identificados produtos na fatura.')); setStatus(''); return; }
      setSupplier(value => value || proposal.supplier);
      setNumber(value => value || proposal.number);
      if (/^\d{4}-\d{2}-\d{2}$/.test(proposal.date)) setDate(proposal.date);
      setLines(value => [...value, ...proposalLines(proposal, catalog)]);
      setStatus(tr('Fatura lida. Reveja os produtos, quantidades, preços e unidades antes de guardar.'));
    } catch {
      setError(tr('Não foi possível ler a fatura. Use um documento mais nítido ou preencha os campos à mão.')); setStatus('');
    } finally { setBusy(false); }
  }
  async function submit() {
    if (busy) return;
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
    <fieldset disabled={busy} className="stock-form min-w-0">
      <Field label={tr('Importar fatura (PDF ou imagem)')} voice={false}><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} /></Field>
      <p className="hint">{tr('O documento é enviado para leitura por inteligência artificial, com custo por leitura. Nada entra no Stock antes de guardar. Máximo 4 MB.')}</p>
      {status && <p role="status">{status}</p>}
      <Field label={tr('Fornecedor')}><input value={supplier} onChange={e => setSupplier(e.target.value)} /></Field>
      <Field label={tr('Número da fatura')}><input value={number} onChange={e => setNumber(e.target.value)} /></Field>
      <Field label={tr('Data de receção')} voice={false}><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label={tr('Produto das fichas')} voice={false}><select value={pick} onChange={e => setPick(e.target.value)}><option value="">{tr('Escolher produto')}</option>{catalog.map(r => <option key={productKey(r.product)} value={productKey(r.product)}>{r.product}</option>)}</select></Field>
      <Button variant="outline" disabled={!pick || busy} onClick={add}>{tr('Adicionar produto')}</Button>
      {lines.map((line,i) => <div key={i} className="rounded-lg border border-border p-3 space-y-2">
        <strong>{line.product} · {line.unit}</strong>
        <Field label={tr('Produto da fatura {0}', [String(i + 1)])} voice={false}>
          <select value={catalog.some(r => r.product === line.product) ? line.product : ''} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, product: e.target.value } : x))}>
            <option value="">{tr('Associar a um produto das fichas')}</option>
            {catalog.map(r => <option key={productKey(r.product)} value={r.product}>{r.product}</option>)}
          </select>
        </Field>
        <Field label={tr('Unidade de compra de {0}', [line.product])} voice={false}>
          <select value={line.unit} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, unit: e.target.value } : x))}>
            <option value="">{tr('Escolher unidade')}</option>
            {[...new Set(['g','kg','ml','L','un', ...Object.values(data.products ?? {}).map(r => r.packUnit ?? ''), line.unit])].filter(Boolean).map(unit => <option key={unit} value={unit}>{unit === 'un' ? tr('Unid') : unit}</option>)}
          </select>
        </Field>
        {(() => {
          const product = catalog.find(r => r.product === line.product);
          const rule = product ? data.products?.[productKey(product.product)] : undefined;
          const expected = product ? rule?.packUnit || toStockUnit(0, product.unit, rule)?.unit : null;
          return !product ? <p className="warning">{tr('Associe este artigo a um produto das fichas técnicas.')}</p> : expected && expected !== line.unit ? <p className="warning">{tr('A compra deste produto usa {0}. Confirme a quantidade e o preço nessa unidade; não são convertidos automaticamente.', [expected])}</p> : null;
        })()}
        <Field label={tr('Quantidade recebida de {0}', [line.product])} voice={false}><input type="number" min="0" step="any" value={Number.isFinite(line.qty) ? line.qty || '' : ''} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, qty: e.target.value === '' ? NaN : Number(e.target.value) } : x))} /></Field>
        <Field label={tr('Preço unitário de {0} (€)', [line.product])} voice={false}><input type="number" min="0" step="any" value={Number.isFinite(line.price) ? line.price : ''} onChange={e => setLines(lines.map((x,j) => j === i ? { ...x, price: e.target.value === '' ? NaN : Number(e.target.value) } : x))} /></Field>
        <Button variant="ghost" disabled={busy} onClick={() => setLines(lines.filter((_,j) => j !== i))}>{tr('Remover')}</Button>
      </div>)}
      <p>{tr('Total')} · {lines.every(l => Number.isFinite(l.qty) && Number.isFinite(l.price)) ? money(lines.reduce((sum,l) => sum + l.qty * l.price, 0)) : '—'}</p>
      {error && <p role="alert" className="warning">{error}</p>}
      <div className="form-actions"><Button variant="outline" disabled={busy} onClick={onClose}>{tr('Cancelar')}</Button><Button disabled={busy} onClick={submit}>{tr('Guardar fatura')}</Button></div>
    </fieldset>
  </Modal>;
}
