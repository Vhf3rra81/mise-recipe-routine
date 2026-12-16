import { expect, it } from 'vitest';
import { emptyData, type Data } from './domain';
import { applyRows, diff, flatten, hydrate, project, rebase, type EntityRow, type Snapshot } from './sync-model';
function rows(data: Data, version = 1): Snapshot {
  return applyRows({},Object.values(flatten(data)).map(item => ({ table:item.table, id:item.key, kitchen_owner:'owner', entity_key:item.key, version, updated_at:'2026-12-06T10:00:00Z', deleted_at:null, payload:item.value })));
}
const task = { id:'task', name:'Preparar sopa', date:'2026-12-06', shift:'Manhã', time:'', type:'Produção', notes:'' };
const initial: Data = { ...emptyData, tasks:[task], people:{ '2026-12-06':'100' } };
it('sends only the edited entity with its read version, never the entire kitchen', () => {
  const base = rows(initial,3);
  const operations = diff(base,{ ...initial,tasks:[{ ...task,name:'Preparar caldo' }] });
  expect(operations).toHaveLength(1);
  expect(operations[0]).toMatchObject({ table:'tasks',key:'task',version:3,patch:{ name:'Preparar caldo' } });
});
it('keeps the version read before another device edits the same task', () => {
  const base = rows(initial,1);
  const other = rows({ ...initial,tasks:[{ ...task,name:'Alterada noutro dispositivo' }] },2);
  expect(other['tasks:task']?.version).toBe(2);
  expect(diff(base,{ ...initial,tasks:[{ ...task,name:'A minha alteração' }] })[0]?.version).toBe(1);
});
it('reapplication preserves unrelated fields edited by the other person', () => {
  const operations=diff(rows(initial),{ ...initial,tasks:[{ ...task,name:'A minha sopa' }] });
  const other=rows({ ...initial,tasks:[{ ...task,notes:'A nota dela' }] },2);
  const result=rebase({ id:'batch',operations },other);
  expect(result.operations[0]).toMatchObject({ version:2,value:{ name:'A minha sopa',notes:'A nota dela' } });
});
it('uses a separate day plan row without changing stored task headcounts', () => {
  const data={ ...initial,tasks:[{ ...task,people:'100' }] };
  const operations=diff(rows(data),{ ...data,people:{ '2026-12-06':'150' } });
  expect(operations).toHaveLength(1);
  expect(operations[0]).toMatchObject({ table:'day_plans',key:'2026-12-06',value:{ people:'150' } });
  expect(hydrate(rows(data)).tasks[0]?.people).toBe('100');
});
it('preserves every recipe ingredient, legacy ID, product, stock receipt and preparation', () => {
  const data: Data={ ...initial, recipes:[{ id:'legacy-recipe',name:'Sopa',category:'Sopas',yield:'10',instructions:'Cozinhar',notes:'',attachments:[{id:'file',name:'ficha.pdf',type:'pdf'}],ingredients:[{id:'legacy-i',product:'Sal',quantity:'0,02',unit:'kg'}] }], stock:[{id:'stock',product:'Sal',amount:1.5,unit:'kg',date:'2026-12-06'}], products:{sal:{unit:'kg',minUse:'0,001',pack:'1',fraction:false}},productions:[{id:'p',name:'Sopa',date:'2026-12-06',type:'Produção',time:'',thawTime:'',notes:'',recipeId:'legacy-recipe'}] };
  expect(hydrate(rows(data))).toEqual(data);
});
it('merges incremental tombstones and does not resurrect deleted entities', () => {
  const base=rows(initial);
  const row=base['tasks:task']; if (!row) throw new Error('missing task');
  const deleted: EntityRow={ ...row,version:2,deleted_at:'2026-12-06T11:00:00Z' };
  expect(hydrate(applyRows(base,[deleted,row])).tasks).toEqual([]);
});
it('projects pending operations in order with sequential expected versions', () => {
  const base=rows(initial);
  const first={id:'a',operations:diff(base,{ ...initial,tasks:[{ ...task,name:'Primeira' }] })};
  const state={owner:'owner',rows:base,pending:[first],cursor:null};
  const second={id:'b',operations:diff(project(state),{ ...initial,tasks:[{ ...task,name:'Segunda' }] })};
  expect(second.operations[0]?.version).toBe(2);
  expect(hydrate(project({...state,pending:[first,second]})).tasks[0]?.name).toBe('Segunda');
});

import { flatten as flattenAll, hydrate as hydrateAll } from "./sync-model";
it("keeps a recipe's section through a save and reload", () => {
  const recipe = { id: "r", name: "Tarte", category: "", yield: "", instructions: "", notes: "", attachments: [], ingredients: [], section: "Patisserie" };
  const rows = Object.fromEntries(Object.entries(flattenAll({ recipes: [recipe], tasks: [], productions: [], people: {} } as never)).map(([k, r]) =>
    [k, { table: r.table, id: "", kitchen_owner: "o", entity_key: r.key, version: 1, updated_at: "", deleted_at: null, payload: r.value }]));
  expect(hydrateAll(rows).recipes[0]?.section).toBe("Patisserie");
});
