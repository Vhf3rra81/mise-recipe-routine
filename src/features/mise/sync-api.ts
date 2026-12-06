import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { EntityRow, Operation } from './sync-model';
export type Conflict = { table: EntityRow['table']; key: string; row: EntityRow | null };
export async function getChanges(cursor: string | null) {
  const { data, error } = await supabase.rpc('kitchen_changes', cursor ? { _since: cursor } : {});
  if (error) throw new Error(error.message);
  return data as unknown as { owner: string; cursor: string; rows: EntityRow[] };
}
export async function sendOperations(operations: Operation[], owner: string, batchId: string) {
  const { data, error } = await supabase.rpc('apply_kitchen_batch', { _operations: operations as unknown as Json, _kitchen_owner: owner, _batch_id: batchId });
  if (error) throw new Error(error.message);
  return data as unknown as { conflicts: Conflict[]; rows: EntityRow[] };
}
