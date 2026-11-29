import { useEffect, useState } from "react";
import { Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { useMise } from "./store";
import { Field, Modal } from "./shared";

type Group = { id: string; owner_id: string; name: string; code: string };
type Member = { user_id: string; email: string };

export function TeamButton() {
  const auth = useAuth();
  const store = useMise();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const uid = auth.user?.id;

  async function load() {
    const { data } = await supabase.from("kitchen_groups").select("id, owner_id, name, code").maybeSingle();
    setGroup(data);
    if (data) {
      const { data: m } = await supabase.from("kitchen_members").select("user_id, email").eq("group_id", data.id);
      setMembers(m ?? []);
    } else setMembers([]);
  }
  useEffect(() => {
    if (open && uid) void load();
  }, [open, uid]);
  if (!uid) return null;
  const isOwner = group?.owner_id === uid;

  async function create() {
    const { error } = await supabase.rpc("create_kitchen_group", { _name: name });
    setMsg(error ? "Não foi possível criar o grupo." : "Grupo criado. Partilhe o código com a equipa.");
    await load();
    store.resync();
  }
  async function join() {
    const { data, error } = await supabase.rpc("join_kitchen_group", { _code: code });
    if (error || !data) return setMsg("Código inválido.");
    setMsg("Entrou no grupo. Os dados da cozinha principal já estão visíveis.");
    await load();
    store.resync();
  }
  async function remove(userId: string) {
    await supabase.from("kitchen_members").delete().eq("user_id", userId);
    if (userId === uid) setMsg("Saiu do grupo.");
    await load();
    store.resync();
  }

  return (
    <>
      <Button variant="outline" size="icon" onClick={() => setOpen(true)} aria-label="Equipa" title="Equipa">
        <Users />
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Equipa" description="Partilhe tarefas, fichas, mise-en-place e compras com a sua equipa.">
        {group ? (
          <div className="team-panel">
            <p><strong>{group.name}</strong> {isOwner ? "· conta principal" : "· membro"}</p>
            {isOwner && (
              <p>Código do grupo: <strong className="team-code">{group.code}</strong></p>
            )}
            <h3>Membros</h3>
            {members.length === 0 ? <p>Ainda sem membros.</p> : (
              <ul className="team-members">
                {members.map((m) => (
                  <li key={m.user_id}>
                    <span>{m.email || "Membro"}</span>
                    {isOwner && (
                      <Button variant="ghost" size="icon" aria-label={`Remover ${m.email}`} onClick={() => void remove(m.user_id)}><X /></Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!isOwner && <Button variant="outline" onClick={() => void remove(uid)}>Sair do grupo</Button>}
          </div>
        ) : (
          <div className="team-panel">
            <h3>Criar grupo</h3>
            <p>A sua conta fica como principal e os seus dados passam a ser partilhados.</p>
            <Field label="Nome do grupo" voice={false}><input value={name} onChange={(e) => setName(e.target.value)} placeholder="A minha cozinha" /></Field>
            <Button onClick={() => void create()}>Criar grupo</Button>
            <h3>Entrar num grupo</h3>
            <Field label="Código do grupo" voice={false}><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MISE-000000" /></Field>
            <Button variant="outline" onClick={() => void join()}>Entrar no grupo</Button>
          </div>
        )}
        {msg && <p role="status">{msg}</p>}
      </Modal>
    </>
  );
}
