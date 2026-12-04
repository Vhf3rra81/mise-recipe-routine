import {
  Fragment,
  cloneElement,
  isValidElement,
  useId,
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type ReactElement,
} from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "./auth";
import { SignInPanel } from "./sign-in";
import { installedMode } from "./installed-mode";
import {
  Boxes,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChefHat,
  ClipboardList,
  CookingPot,
  Leaf,
  ShoppingBasket,
  HardDrive,
  ChevronRight,
  Pencil,
  Trash2,
  LogOut,
  Users,
  Share2,
  X,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import kitchen from "@/assets/kitchen.jpg";
import tasksArt from "@/assets/tasks.jpg";
import recipesArt from "@/assets/recipes.jpg";
import shoppingArt from "@/assets/shopping.jpg";
import { formatDate, today } from "./domain";
import { useMise } from "./store";
import { VoiceInput, type VoiceControlProps } from "./voice-input";
import { VoiceCommandButton } from "./voice-command-button";
export const navigation = [
  { to: "/plano", label: "Plano de hoje", shortLabel: "Hoje", icon: CalendarDays },
  { to: "/tarefas", label: "Tarefas diárias", shortLabel: "Tarefas", icon: ClipboardList },
  { to: "/fichas", label: "Fichas técnicas", shortLabel: "Fichas", icon: BookOpen },
  { to: "/mise", label: "Mise-en-place", shortLabel: "Mise", icon: CookingPot },
  { to: "/compras", label: "Compras", shortLabel: "Compras", icon: ShoppingBasket },
  { to: "/inventario", label: "Inventário", shortLabel: "Stock", icon: Boxes },
] as const;
export function Wordmark() {
  return (
    <span className="wordmark" role="img" aria-label="Mise">
      <span aria-hidden="true">
        M
        <span className="knife-i">
          <svg viewBox="0 0 18 52" aria-hidden="true">
            <path d="M13 1C5 8 2 20 2 32h11V1Z" fill="currentColor" />
            <path d="M8 34h5v15a2.5 2.5 0 0 1-5 0V34Z" fill="currentColor" />
            <path d="M5 30h6M10.5 38v1m0 5v1" className="knife-detail" />
          </svg>
        </span>
        se
      </span>
      <span className="brand-line" aria-hidden="true" />
    </span>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <ChefHat aria-hidden="true" />
      <Wordmark />
    </span>
  );
}
export function CopyrightNotice() {
  return <span>© 2026 Vitor Hugo Ferreira · Mise. Todos os direitos reservados.</span>;
}
function ProfileMenu() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [profile, setProfile] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  async function leave() {
    setOpen(false);
    await auth.signOut();
    navigate({ to: "/", replace: true });
  }
  if (!auth.user) return null;
  return (
    <div className="profile-wrap" ref={wrap}>
      <button
        type="button"
        className="profile-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Perfil"
        title="Perfil"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="avatar">{(auth.name || "M").charAt(0).toUpperCase()}</span>
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setProfile(true);
            }}
          >
            <UserRound /> Editar perfil
          </button>
          {auth.admin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setAdmin(true);
              }}
            >
              <ShieldCheck /> Gerir contas e grupos
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => void leave()}>
            <LogOut /> Fechar sessão
          </button>
        </div>
      )}
      <AdminPanel open={admin} onClose={() => setAdmin(false)} />
      <ProfilePanel open={profile} onClose={() => setProfile(false)} />
    </div>
  );
}
function ProfilePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const parts = auth.name.includes("@") ? [] : auth.name.split(" ");
    setFirst(auth.firstName || parts[0] || "");
    setLast(auth.lastName || parts.slice(1).join(" "));
    setMsg("");
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Perfil" description="Altere o nome e o apelido da sua conta.">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!first.trim()) return setMsg("Indique o seu nome.");
          if (!last.trim()) return setMsg("Indique o seu apelido.");
          setBusy(true);
          const err = await auth.updateProfile(first.trim(), last.trim());
          setBusy(false);
          if (err) return setMsg(err);
          onClose();
        }}
      >
        <Field label="Nome">
          <input value={first} maxLength={40} onChange={(e) => setFirst(e.target.value)} />
        </Field>
        <Field label="Apelido">
          <input value={last} maxLength={60} onChange={(e) => setLast(e.target.value)} />
        </Field>
        {msg && <p className="warning" role="alert">{msg}</p>}
        <p className="hint">E-mail: {auth.user?.email}</p>
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={busy}>{busy ? "A guardar…" : "Guardar"}</Button>
        </div>
      </form>
    </Modal>
  );
}
export function TeamButton() {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  if (!auth.user) return null;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="team-button"
        onClick={() => setOpen(true)}
        aria-label="Equipa"
        title="Equipa"
      >
        <Users />
        <span>Equipa</span>
      </Button>
      <TeamPanel open={open} onClose={() => setOpen(false)} />
    </>
  );
}
type Group = { id: string; owner_id: string; name: string; code: string };
type Member = { user_id: string; email: string };
function TeamPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const store = useMise();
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
    if (!open || !uid) return;
    void load();
    // Mantém a lista de membros atualizada enquanto a janela está aberta.
    const t = window.setInterval(() => void load(), 10000);
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, [open, uid]);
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
  async function share(g: Group) {
    const text = `Junte-se à cozinha «${g.name}» na Mise com o código ${g.code}: ${window.location.origin}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Código do grupo Mise", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setMsg("Convite copiado. Cole-o numa mensagem para a equipa.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setMsg(`Não foi possível partilhar. Envie este código: ${g.code}`);
    }
  }
  async function remove(userId: string) {
    await supabase.from("kitchen_members").delete().eq("user_id", userId);
    if (userId === uid) setMsg("Saiu do grupo.");
    await load();
    store.resync();
  }
  return (
    <Modal open={open} onClose={onClose} title="Equipa" description="Partilhe tarefas, fichas, mise-en-place e compras com a sua equipa.">
      {group ? (
        <div className="team-panel">
          <p><strong>{group.name}</strong> {isOwner ? "· conta principal" : "· membro"}</p>
          {isOwner && (
            <div className="team-code-row">
              <p>Código do grupo: <strong className="team-code">{group.code}</strong></p>
              <Button variant="outline" size="sm" onClick={() => void share(group)}>
                <Share2 /> Partilhar código
              </Button>
            </div>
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
          {!isOwner && uid && <Button variant="outline" onClick={() => void remove(uid)}>Sair do grupo</Button>}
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
  );
}
type AdminUser = { user_id: string; email: string; created_at: string; is_admin: boolean; group_name: string | null };
type AdminGroup = { id: string; name: string; code: string; owner_id: string };
function AdminPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const store = useMise();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [groups, setGroups] = useState<AdminGroup[]>([]);
  const [msg, setMsg] = useState("");
  const [confirmUser, setConfirmUser] = useState<AdminUser | null>(null);
  const [confirmGroup, setConfirmGroup] = useState<AdminGroup | null>(null);
  async function load() {
    const [{ data: u }, { data: g }] = await Promise.all([
      supabase.rpc("admin_list_users"),
      supabase.rpc("admin_list_groups"),
    ]);
    setUsers((u as AdminUser[] | null) ?? []);
    setGroups((g as AdminGroup[] | null) ?? []);
  }
  useEffect(() => {
    if (open) void load();
  }, [open]);
  async function dropUser() {
    if (!confirmUser) return;
    const who = confirmUser.email || "esta pessoa";
    setConfirmUser(null);
    const { error } = await supabase.rpc("admin_delete_user", { _user_id: confirmUser.user_id });
    await load();
    setMsg(error ? "Não foi possível eliminar esta conta." : `A conta de ${who} foi eliminada.`);
  }
  async function dropGroup() {
    if (!confirmGroup) return;
    const which = confirmGroup.name;
    setConfirmGroup(null);
    const { error } = await supabase.rpc("admin_delete_group", { _group_id: confirmGroup.id });
    await load();
    setMsg(error ? "Não foi possível eliminar este grupo." : `O grupo «${which}» foi eliminado.`);
    store.resync();
  }
  return (
    <>
      <Modal open={open} onClose={onClose} title="Gerir contas e grupos" description="Consulte quem se registou na app e elimine contas ou grupos.">
        <div className="team-panel">
          <h3>Registados ({users.length})</h3>
          {users.length === 0 ? <p>Ainda sem registos.</p> : (
            <ul className="team-members">
              {users.map((u) => (
                <li key={u.user_id}>
                  <span className="admin-user">
                    <strong>{u.email || "Sem e-mail"}</strong>
                    <small>
                      {u.is_admin ? "Administrador · " : ""}
                      {u.group_name ? `Grupo: ${u.group_name} · ` : ""}
                      registado em {new Date(u.created_at).toLocaleDateString("pt-PT")}
                    </small>
                  </span>
                  {u.user_id !== auth.user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar conta de ${u.email}`}
                      title="Eliminar conta"
                      onClick={() => setConfirmUser(u)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <h3>Grupos de cozinha ({groups.length})</h3>
          {groups.length === 0 ? <p>Ainda sem grupos.</p> : (
            <ul className="team-members">
              {groups.map((g) => (
                <li key={g.id}>
                  <span className="admin-user">
                    <strong>{g.name}</strong>
                    <small>Código {g.code}</small>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar grupo ${g.name}`}
                    title="Eliminar grupo"
                    onClick={() => setConfirmGroup(g)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {msg && <p role="status">{msg}</p>}
      </Modal>
      <ConfirmDelete
        open={!!confirmUser}
        onClose={() => setConfirmUser(null)}
        onConfirm={() => void dropUser()}
        text={`Eliminar definitivamente a conta de ${confirmUser?.email ?? ""}? Os dados de cozinha desta pessoa também serão apagados.`}
      />
      <ConfirmDelete
        open={!!confirmGroup}
        onClose={() => setConfirmGroup(null)}
        onConfirm={() => void dropGroup()}
        text={`Eliminar o grupo «${confirmGroup?.name ?? ""}»? Os membros deixam de partilhar a cozinha.`}
      />
    </>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const store = useMise();
  const auth = useAuth();
  const navigate = useNavigate();
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const display = window.matchMedia(
      "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)",
    );
    const update = () =>
      setInstalled(
        installedMode("standalone" in navigator && navigator.standalone === true, display.matches),
      );
    update();
    display.addEventListener("change", update);
    return () => display.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("mise-installed", installed);
    return () => document.documentElement.classList.remove("mise-installed");
  }, [installed]);
  async function leave() {
    await auth.signOut();
    navigate({ to: "/", replace: true });
  }
  if (auth.ready && !auth.user && !auth.trial) {
    return (
      <div className="access-gate">
        <Brand />
        {auth.sessionMessage ? (
          <SignInPanel />
        ) : (
          <p>Entre com a sua conta ou experimente a Mise sem conta.</p>
        )}
        <Button asChild>
          <Link to="/">Entrar ou criar conta</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className={installed ? "app-shell installed-app" : "app-shell"}>
      <aside className="sidebar no-print">
        <Link to="/" aria-label="Mise, início">
          <Brand />
        </Link>
        <div className="sidebar-caption">A SUA COZINHA, EM ORDEM</div>
        <nav aria-label="Navegação principal">
          {navigation.map((n, i) => (
            <Fragment key={n.to}>
            {installed && i === 3 && <VoiceCommandButton />}
            <Button variant={pathname === n.to ? "secondary" : "ghost"} asChild>
              <Link
                to={n.to}
                aria-label={n.label}
                aria-current={pathname === n.to ? "page" : undefined}
                className={pathname === n.to ? "nav-item active" : "nav-item"}
              >
                <n.icon />
                <span className="nav-full-label" aria-hidden="true">
                  {n.label}
                </span>
                <span className="nav-short-label" aria-hidden="true">
                  {n.shortLabel}
                </span>
                {pathname === n.to && <ChevronRight className="nav-chevron" />}
              </Link>
            </Button>
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Leaf />
          <p>
            Um bom serviço começa
            <br />
            com uma boa preparação.
          </p>
          <div className="local-tag">
            <HardDrive /> Dados na conta
          </div>
          <Link to="/">
            Apresentação <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar no-print">
          <div className="topbar-left">
            {installed ? (
              <>
                <Link to="/plano" className="topbar-brand" aria-label="Mise, Plano de hoje">
                  <Brand />
                </Link>
                <TeamButton />
              </>
            ) : (
              <>
                <TeamButton />
                <span className="topbar-spacer" aria-hidden="true" />
              </>
            )}
          </div>
          <div className="topbar-actions">
            <ProfileMenu />
          </div>
        </header>
        <main className="main-content">
          {auth.trial && (
            <p className="trial-banner no-print" role="note">
              Versão de experiência: pode ver tudo, mas nada é gravado.{" "}
              <Link to="/">Criar conta</Link> para usar a Mise a 100%.
            </p>
          )}
          {!store.ready || !auth.ready ? (
            <p role="status">A abrir o seu caderno de cozinha…</p>
          ) : (
            children
          )}
        </main>
        <footer className="workspace-footer no-print">
          <CopyrightNotice />
          <span>
            <span className="status-dot" /> {auth.user ? "Dados sincronizados com a sua conta" : "Versão de experiência: nada é gravado"}
          </span>
        </footer>
      </div>
      {store.error && (
        <div className="toast error" role="alert">
          {store.error}
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            Tentar novamente
          </Button>
        </div>
      )}
      {store.notice && (
        <div className="toast" role="status">
          {store.notice}
          <Button
            variant="ghost"
            size="sm"
            aria-label="Fechar mensagem"
            onClick={() => store.notify("")}
          >
            ×
          </Button>
        </div>
      )}
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
  art = "plan",
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
  art?: string;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="heading-actions no-print">{children}</div>
      </div>
      <div className={`kitchen-band art-${art}`}>
        <img
          src={
            art === "tasks"
              ? tasksArt
              : art === "recipes"
                ? recipesArt
                : art === "shopping"
                  ? shoppingArt
                  : kitchen
          }
          width={1536}
          height={768}
          alt=""
        />
        <div>
          <span className="eyebrow">
            {art === "plan" ? "CADA COISA NO SEU LUGAR" : "O CADERNO DA SUA COZINHA"}
          </span>
          <h2>
            {art === "plan"
              ? "Preparar bem. Servir melhor."
              : art === "tasks"
                ? "Tudo pronto, a seu tempo."
                : art === "recipes"
                  ? "O saber que fica."
                  : art === "mise"
                    ? "Antes do primeiro pedido."
                    : "Só o que a cozinha precisa."}
          </h2>
          <p>
            {art === "plan"
              ? "Um olhar sobre o dia, para uma cozinha mais tranquila."
              : "Do planeamento ao serviço, sem perder o fio à meada."}
          </p>
        </div>
      </div>
    </>
  );
}
export function Empty({
  icon: Icon = ClipboardList,
  title,
  text,
  children,
}: {
  icon?: typeof ClipboardList;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  keepTabs = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
  /** Deixa as abas do fundo utilizáveis: sem bloqueio exterior e sem fechar ao tocar fora. */
  keepTabs?: boolean;
}) {
  return (
    <Dialog
      open={open}
      modal={!keepTabs}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent
        className={keepTabs ? "mise-modal keep-tabs" : "mise-modal"}
        onInteractOutside={(e) => {
          if (keepTabs) e.preventDefault();
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Field({
  label,
  children,
  voice = true,
}: {
  label: string;
  children: ReactNode;
  voice?: boolean;
}) {
  const id = useId();
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<VoiceControlProps>, { id })
    : null;
  const canDictate =
    voice &&
    control &&
    ["input", "textarea", "select"].includes(String(control.type)) &&
    !["file", "hidden", "password", "email", "checkbox", "radio"].includes(
      control.props.type ?? "",
    );
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {canDictate && control ? (
        <VoiceInput label={label}>{control}</VoiceInput>
      ) : (
        (control ?? children)
      )}
    </div>
  );
}
export function Actions({ edit, remove }: { edit: () => void; remove: () => void }) {
  return (
    <div className="item-actions">
      <Button variant="ghost" size="icon" aria-label="Editar" title="Editar" onClick={edit}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Eliminar" title="Eliminar" onClick={remove}>
        <Trash2 />
      </Button>
    </div>
  );
}
export function ConfirmDelete({
  open,
  onClose,
  onConfirm,
  text,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  text: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Confirmar eliminação" description={text}>
      <div className="form-actions">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          Eliminar
        </Button>
      </div>
    </Modal>
  );
}
export function meta(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · Mise` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · Mise` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
