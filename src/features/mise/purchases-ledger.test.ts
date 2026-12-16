import { describe, expect, it } from 'vitest';
import { emptyData, type Data } from './domain';
import { closeUsage, currentUsage, receiveInvoice, stockCatalog, type Invoice } from './purchases-ledger';
import { flatten, hydrate, type Snapshot } from './sync-model';
const fixture = (): Data => ({ ...structuredClone(emptyData), recipes: [{ id:'r', name:'Sopa', category:'', yield:'1', instructions:'', notes:'', attachments:[], ingredients:[{id:'i',product:'Farinha',quantity:'1',unit:'kg'},{id:'a',product:'Água',quantity:'1',unit:'L'}]}] });
const invoice: Invoice = { id:'f', supplier:'Fornecedor', number:'F1', date:'2026-12-16', lines:[{product:'Farinha',qty:5,unit:'kg',price:2}] };
it('Stock nasce dos produtos das fichas, incluindo os saldos zero', () => {
  expect(stockCatalog(fixture()).map(r => [r.product,r.qty])).toEqual([['Água',0],['Farinha',0]]);
});
it('fatura entra no stock e atualiza o custo de compra', () => {
  const data = receiveInvoice(fixture(),invoice);
  expect(stockCatalog(data).find(r => r.product === 'Farinha')?.qty).toBe(5);
  expect(data.products?.['farinha']?.price).toBe('2');
  expect(data.invoices).toEqual([invoice]);
});
it('a mesma fatura não volta a creditar stock', () => {
  const data = receiveInvoice(fixture(),invoice);
  expect(receiveInvoice(data,invoice)).toBe(data);
  expect(() => receiveInvoice(data,{...invoice,id:'other'})).toThrow('já foi registada');
});
it('impressão considera consumo real, descontando reaberturas e ignorando entradas', () => {
  const data=receiveInvoice(fixture(),invoice);
  data.movements?.push({id:'c',product:'Farinha',productKey:'farinha',kind:'consumption',qty:-2,unit:'kg'}, {id:'u',product:'Farinha',productKey:'farinha',kind:'consumption',qty:0.5,unit:'kg'});
  expect(currentUsage(data)[0]?.amount).toBe(1.5);
});
it('reset arquiva totais, deixa lista vazia e preserva stock e tarefas', () => {
  const data=fixture(); data.movements=[{id:'c',product:'Farinha',productKey:'farinha',kind:'consumption',qty:-2,unit:'kg'}];
  const next=closeUsage(data,'cycle','2026-12-16T19:00:00Z');
  expect(next.purchaseCycles?.find(c => c.id==='cycle')?.rows[0]?.amount).toBe(2);
  expect(currentUsage(next)).toEqual([]);
  expect(next.movements).toEqual(data.movements); expect(next.tasks).toEqual(data.tasks);
  next.movements?.push({id:'c2',product:'Farinha',productKey:'farinha',kind:'consumption',qty:-1,unit:'kg'});
  expect(currentUsage(next)[0]?.amount).toBe(1);
});
it('faturas e históricos sobrevivem à sincronização', () => {
  const data=receiveInvoice(fixture(),invoice); data.movements?.push({id:'c',product:'Farinha',productKey:'farinha',kind:'consumption',qty:-2,unit:'kg'});
  const closed=closeUsage(data,'cycle','2026-12-16T19:00:00Z'); const rows: Snapshot={};
  for (const [key,x] of Object.entries(flatten(closed))) rows[key]={table:x.table,entity_key:x.key,payload:x.value,id:key,kitchen_owner:'owner',version:1,updated_at:'',deleted_at:null};
  const restored=hydrate(rows); expect(restored.invoices).toEqual(closed.invoices); expect(restored.purchaseCycles).toEqual(closed.purchaseCycles); expect(currentUsage(restored)).toEqual([]);
});
it('recusa produtos alheios às fichas e quantidades negativas', () => {
  expect(() => receiveInvoice(fixture(),{...invoice,lines:[{product:'Novo',qty:2,unit:'kg',price:1}]})).toThrow('fichas técnicas');
  expect(() => receiveInvoice(fixture(),{...invoice,lines:[{product:'Farinha',qty:-2,unit:'kg',price:1}]})).toThrow('quantidades positivas');
});
