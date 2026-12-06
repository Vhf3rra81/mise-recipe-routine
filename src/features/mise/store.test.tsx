import { IDBFactory } from 'fake-indexeddb';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MiseProvider, useMise } from './store';
import { emptyData, type Data } from './domain';
import { applyRows, flatten, type EntityRow, type Operation, type Snapshot } from './sync-model';
import { readSync, writeSync } from './sync-db';
const mocks=vi.hoisted(()=>({ uid:null as string|null, rows:{} as Snapshot, offline:false, sends:vi.fn() }));
vi.mock('./auth',()=>({useAuth:()=>({user:mocks.uid?{id:mocks.uid}:null,canWrite:()=>Boolean(mocks.uid)})}));
vi.mock('./sync-api',()=>({
  getChanges:async()=>{if(mocks.offline) throw new Error('offline'); return {owner:mocks.uid,cursor:'2026-12-06T10:00:00Z',rows:Object.values(mocks.rows)};},
  sendOperations:async(operations:Operation[])=>{
    if(mocks.offline) throw new Error('offline'); mocks.sends(operations);
    const conflicts=operations.filter(op=>(mocks.rows[`${op.table}:${op.key}`]?.version??0)!==op.version).map(op=>({table:op.table,key:op.key,row:mocks.rows[`${op.table}:${op.key}`]??null}));
    if(conflicts.length) return {conflicts,rows:[]};
    const rows=operations.map(op=>({table:op.table,id:op.key,kitchen_owner:mocks.uid??'',entity_key:op.key,version:op.version+1,updated_at:'2026-12-06T11:00:00Z',deleted_at:op.deleted?'deleted':null,payload:op.value}));
    mocks.rows=applyRows(mocks.rows,rows); return {conflicts:[],rows};
  },
}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getUser:async()=>({data:{user:null}})}}}));
let observed:ReturnType<typeof useMise>|undefined;
function Probe(){observed=useMise();return null;}
const task={id:'task',name:'Preparar sopa',date:'2026-12-06',shift:'Manhã',time:'',type:'Produção',notes:''};
function seed(data:Data):Snapshot{return applyRows({},Object.values(flatten(data)).map(x=>({table:x.table,id:x.key,kitchen_owner:mocks.uid??'',entity_key:x.key,version:1,updated_at:'2026-12-06T09:00:00Z',deleted_at:null,payload:x.value})));}
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());mocks.uid=null;mocks.rows={};mocks.offline=false;mocks.sends.mockClear();observed=undefined;});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('trial never exposes another account cache or sends writes',async()=>{
  await writeSync('active:alice',{owner:'alice',rows:seed({...emptyData,tasks:[task]}),pending:[],cursor:null});
  render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.ready).toBe(true));
  expect(observed?.data.tasks).toEqual([]);expect(mocks.sends).not.toHaveBeenCalled();
});
it('a new account never imports another account cache',async()=>{
  await writeSync('active:alice',{owner:'alice',rows:seed({...emptyData,tasks:[task]}),pending:[],cursor:null});
  mocks.uid='bob';render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.ready).toBe(true));expect(observed?.data.tasks).toEqual([]);
});
it('sign-out clears private data immediately',async()=>{
  mocks.uid='alice';mocks.rows=seed({...emptyData,tasks:[task]});const view=render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.data.tasks).toHaveLength(1));mocks.uid=null;
  await act(async()=>view.rerender(<MiseProvider><Probe/></MiseProvider>));expect(observed?.data.tasks).toEqual([]);
});
it('detects a same-task conflict and reapplies only the user changed fields',async()=>{
  mocks.uid='alice';mocks.rows=seed({...emptyData,tasks:[task]});render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.data.tasks).toHaveLength(1));const base=observed?.capture();
  const row=mocks.rows['tasks:task'];if(!row) throw new Error('missing task');mocks.rows['tasks:task']={...row,version:2,payload:{...row.payload,notes:'A nota dela'}};
  let saved:Promise<boolean>|undefined;
  await act(async()=>{saved=observed?.save(d=>({...d,tasks:d.tasks.map(t=>({...t,name:'A minha sopa'}))}),[],base);});
  await screen.findByRole('button',{name:'Reaplicar a minha'});
  expect(mocks.rows['tasks:task']?.payload['name']).toBe('Preparar sopa');
  fireEvent.click(screen.getByRole('button',{name:'Reaplicar a minha'}));
  await waitFor(()=>expect(mocks.rows['tasks:task']?.version).toBe(3));expect(await saved).toBe(true);
  expect(mocks.rows['tasks:task']?.payload).toMatchObject({name:'A minha sopa',notes:'A nota dela'});
});
it('keeping the other edit discards the pending overwrite',async()=>{
  mocks.uid='alice';mocks.rows=seed({...emptyData,tasks:[task]});render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.data.tasks).toHaveLength(1));const base=observed?.capture();const row=mocks.rows['tasks:task'];if(!row)throw new Error('missing');
  mocks.rows['tasks:task']={...row,version:2,payload:{...row.payload,name:'A dela'}};
  await act(async()=>{void observed?.save(d=>({...d,tasks:d.tasks.map(t=>({...t,name:'A minha'}))}),[],base);});
  fireEvent.click(await screen.findByRole('button',{name:'Manter a dela'}));
  await waitFor(()=>expect(observed?.data.tasks[0]?.name).toBe('A dela'));
  expect(mocks.rows['tasks:task']?.version).toBe(2);
});
it('queues offline edits durably and sends them in order after reconnection',async()=>{
  mocks.uid='alice';mocks.rows=seed({...emptyData,tasks:[task]});render(<MiseProvider><Probe/></MiseProvider>);
  await waitFor(()=>expect(observed?.data.tasks).toHaveLength(1));mocks.offline=true;
  await act(async()=>{await observed?.save(d=>({...d,tasks:d.tasks.map(t=>({...t,name:'Primeira'}))}));});
  await act(async()=>{await observed?.save(d=>({...d,tasks:d.tasks.map(t=>({...t,name:'Segunda'}))}));});
  expect((await readSync('alice:alice'))?.pending).toHaveLength(2);
  mocks.offline=false;fireEvent(window,new Event('online'));
  await waitFor(()=>expect(mocks.rows['tasks:task']?.version).toBe(3));
  expect(mocks.rows['tasks:task']?.payload['name']).toBe('Segunda');
  expect((await readSync('alice:alice'))?.pending).toEqual([]);
});
