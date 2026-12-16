import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMise } from './store';
import { useTranslation } from './use-language';
import { stockCatalog } from './purchases-ledger';
import { purchaseDisplay } from './purchase-display';
import { exactQuantity, recipeUnitLabel, today } from './domain';
export function InventoryPdfButton() {
  const { data } = useMise();
  const tr = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    setBusy(true); setError('');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      let y = 20;
      const header = () => {
        pdf.setFontSize(18); pdf.text(`Mise · ${tr('Inventário')}`, 15, y); y += 9;
        pdf.setFontSize(10); pdf.text(new Date().toLocaleString(), 15, y); y += 12;
        pdf.text(tr('PRODUTO'), 15, y); pdf.text(tr('EM STOCK'), 145, y); y += 8;
      };
      header();
      for (const r of stockCatalog(data)) {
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
  return <div><Button disabled={busy} onClick={download}><FileDown />{tr('Criar inventário')}</Button>{error && <p role="alert">{error}</p>}</div>;
}
