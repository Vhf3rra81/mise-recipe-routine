import { expect, it } from 'vitest';
import { invoiceMime, invoiceNumber, proposalLines } from './invoice-import';
import { receiveInvoice } from './purchases-ledger';
import type { Data } from './domain';
it('accepts invoice PDFs and images, not unsupported files', () => {
  expect(['x.PDF','x.jpg','x.jpeg','x.png','x.webp'].map(invoiceMime)).toEqual(['application/pdf','image/jpeg','image/jpeg','image/png','image/webp']);
  expect(invoiceMime('x.xlsx')).toBeNull();
});
it('preserves decimal quantities and unit prices including explicit zero, with missing values invalid', () => {
  expect(invoiceNumber('0,123456789')).toBe(0.123456789);
  expect(invoiceNumber('1.234,56 €')).toBe(1234.56);
  expect(invoiceNumber('1,234.56')).toBe(1234.56);
  expect(invoiceNumber('0')).toBe(0);
  expect(invoiceNumber('')).toBeNaN();
  expect(invoiceNumber('q.b.')).toBeNaN();
});
const data: Data = { recipes: [{ id: 'r', name: 'Sopa', category: '', yield: '1', instructions: '', notes: '', attachments: [], ingredients: [{ id: 'i', product: 'Farinha', quantity: '100', unit: 'g' }] }], tasks: [], productions: [], people: {}, products: { farinha: { unit: 'kg', minUse: '', pack: '', fraction: true, packUnit: 'kg' } } };
it('saves extracted products, quantities and unit prices as stock entries after explicit confirmation', () => {
  const lines = proposalLines({ supplier: 'Fornecedor', number: 'F1', date: '2026-12-18', lines: [{ product: 'FARINHA', quantity: '2,125', price: '3,45', unit: 'Kg' }] }, [{ product: 'Farinha' }]);
  const result = receiveInvoice(data, { id: 'invoice', supplier: 'Fornecedor', number: 'F1', date: '2026-12-18', lines });
  expect(data.movements).toBeUndefined();
  expect(result.movements?.[0]).toMatchObject({ product: 'Farinha', qty: 2.125, unit: 'kg', kind: 'entry' });
  expect(result.products?.['farinha']?.price).toBe('3.45');
});
it('refuses unknown products or mismatched purchase units instead of inventing stock equivalences', () => {
  const invoice = { id: 'invoice', supplier: 'Fornecedor', number: 'F1', date: '2026-12-18', lines: [{ product: 'Farinha marca X', qty: 2, price: 3, unit: 'kg' }] };
  expect(() => receiveInvoice(data, invoice)).toThrow('Escolha um produto das fichas técnicas.');
  expect(() => receiveInvoice(data, { ...invoice, lines: [{ ...invoice.lines[0]!, product: 'Farinha', unit: 'caixa' }] })).toThrow('A unidade da fatura deve corresponder à unidade de compra.');
});

it('without a purchase rule, rejects litres for a mass recipe rather than deriving a unit from the invoice', () => {
  const withoutRules = { ...data, products: {} };
  const invoice = { id: 'invoice', supplier: 'Fornecedor', number: 'F1', date: '2026-12-18', lines: [{ product: 'Farinha', qty: 2, price: 3, unit: 'L' }] };
  expect(() => receiveInvoice(withoutRules, invoice)).toThrow('A unidade da fatura deve corresponder à unidade de compra.');
  expect(receiveInvoice(withoutRules, { ...invoice, lines: [{ ...invoice.lines[0]!, unit: 'kg' }] }).movements?.[0]).toMatchObject({ qty: 2, unit: 'kg' });
});
