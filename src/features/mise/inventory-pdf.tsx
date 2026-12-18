import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMise } from './store';
import { useTranslation } from './use-language';
import { stockCatalog } from './purchases-ledger';
import { purchaseDisplay } from './purchase-display';
import { exactQuantity, recipeUnitLabel, today } from './domain';
import { Modal } from './shared';
export function InventoryPdfButton() {
  const { data } = useMise();
  const tr = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ rows: ReturnType<typeof stockCatalog>; createdAt: Date } | null>(null);
  async function download() {
    if (!preview || busy) return;
    setBusy(true); setError('');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      let y = 20;
      const header = () => {
        pdf.setFontSize(18); pdf.text(`Mise · ${tr('Inventário')}`, 15, y); y += 9;
        pdf.setFontSize(10); pdf.text(preview.createdAt.toLocaleString(), 15, y); y += 12;
        pdf.text(tr('PRODUTO'), 15, y); pdf.text(tr('EM STOCK'), 145, y); y += 8;
      };
      header();
      for (const r of preview.rows) {
        const display = purchaseDisplay({ amount: r.qty, unit: r.unit });
        const lines = pdf.splitTextToSize(r.product, 120) as string[];
        if (y + lines.length * 5 > 275) { pdf.addPage(); y = 20; header(); }
        pdf.text(lines, 15, y);
        pdf.text(`${exactQuantity(display.amount)} ${recipeUnitLabel(r.unit)}`, 145, y);
        if (display.amount !== r.qty) { pdf.text(`${tr('Saldo real')}: ${exactQuantity(r.qty)}`, 145, y + 5); }
        y += Math.max(display.amount !== r.qty ? 13 : 8, lines.length * 5 + 3);
      }
      pdf.save(`Mise-inventario-${today()}.pdf`);
    } catch { setError(tr('Não foi possível criar o PDF. Tente novamente.')); }
    finally { setBusy(false); }
  }
  return <div>
    <Button onClick={() => { setError(''); setPreview({ rows: stockCatalog(data), createdAt: new Date() }); }}><FileDown />{tr('Criar inventário')}</Button>
    <Modal open={preview !== null} onClose={() => { if (!busy) setPreview(null); }} title={tr('Pré-visualização do inventário')} description={tr('Reveja os produtos e saldos antes de descarregar o PDF.')}>
      {preview && <>
        <p className="hint">Mise · {tr('Inventário')} · {preview.createdAt.toLocaleString()}</p>
        {preview.rows.length ? <div className="table-wrap min-w-0">
          <table className="shopping-table">
            <thead><tr><th>{tr('PRODUTO')}</th><th>{tr('EM STOCK')}</th></tr></thead>
            <tbody>{preview.rows.map(r => {
              const display = purchaseDisplay({ amount: r.qty, unit: r.unit });
              return <tr key={`${r.productKey}|${r.unit}`}><td>{r.product}</td><td>{exactQuantity(display.amount)} {recipeUnitLabel(r.unit)}
                {display.amount !== r.qty && <div className="hint">{tr('Saldo real')}: {exactQuantity(r.qty)} {recipeUnitLabel(r.unit)}</div>}
              </td></tr>;
            })}</tbody>
          </table>
        </div> : <p>{tr('Sem produtos no inventário.')}</p>}
        {error && <p role="alert">{error}</p>}
        <div className="form-actions">
          <Button variant="outline" disabled={busy} onClick={() => setPreview(null)}>{tr('Fechar')}</Button>
          <Button disabled={busy} onClick={download}><FileDown />{tr('Descarregar PDF')}</Button>
        </div>
      </>}
    </Modal>
  </div>;
}
