import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readSync, writeSync } from './sync-db';
import type { SyncState } from './sync-model';
beforeEach(()=>vi.stubGlobal('indexedDB',new IDBFactory()));
afterEach(()=>vi.unstubAllGlobals());
it('keeps ordered pending create/edit/delete operations after reopening the database',async()=>{
  const operations: SyncState={owner:'kitchen',rows:{},cursor:null,pending:['create','edit','delete'].map((id,i)=>({id,operations:[{table:'tasks',key:'task',version:i,value:{name:id},deleted:i===2,patch:{name:id},removed:[]}]}))};
  await writeSync('alice:kitchen',operations);
  expect(await readSync('alice:kitchen')).toEqual(operations);
  expect(await readSync('bob:kitchen')).toBeNull();
});
