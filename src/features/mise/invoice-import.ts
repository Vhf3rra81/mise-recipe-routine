import { productKey } from './domain';
import { importUnit } from './recipe-import';
import type { InvoiceLine } from './purchases-ledger';

export const MAX_INVOICE_BYTES = 4 * 1024 * 1024;
export type InvoiceProposal = { supplier: string; number: string; date: string; lines: { product: string; quantity: string; price: string; unit: string }[] };
export function invoiceMime(name: string): string | null {
  const ext = name.toLowerCase().split('.').pop();
  return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<string, string>)[ext ?? ''] ?? null;
}
/** Blank/unreadable numbers stay invalid, never a guessed zero; no quantity rounding. */
export function invoiceNumber(raw: string): number {
  let value = raw.trim().replace(/[€\s]/g, '');
  if (!value) return NaN;
  if (value.includes(',') && value.includes('.')) {
    value = value.lastIndexOf(',') > value.lastIndexOf('.') ? value.replace(/\./g, '').replace(',', '.') : value.replace(/,/g, '');
  } else value = value.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : NaN;
}
export function invoiceUnit(raw: string): string {
  return importUnit(raw) || raw.trim();
}
/** Only an exact normalized name match is automatic; the cook associates other names explicitly. */
export function proposalLines(proposal: InvoiceProposal, catalog: { product: string }[]): InvoiceLine[] {
  return proposal.lines.map(line => ({
    product: catalog.find(item => productKey(item.product) === productKey(line.product))?.product ?? line.product.trim(),
    qty: invoiceNumber(line.quantity), price: invoiceNumber(line.price), unit: invoiceUnit(line.unit),
  }));
}
