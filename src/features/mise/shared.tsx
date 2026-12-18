import { useTranslation } from "./use-language";
import { getLanguage } from "./language";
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
  type CSSProperties,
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
import { formatDate, today, teamProfiles as sectionNames, profileLabel, ACCESS_DAYS } from "./domain";
import { useMise } from "./store";
import { VoiceInput, type VoiceControlProps } from "./voice-input";
import { VoiceCommandButton } from "./voice-command-button";
import { KitchenAssistant } from "./assistant";
import { useServerFn } from "@tanstack/react-start";
import { issueSectionAccounts, listSectionAccounts, teamLoginStatus, unlockTeamAccess } from "./section-accounts.functions";
import { usernamePattern } from "./username";
import { UsageGuide, GuideHelpLink } from "./usage-guide";
export const navigation = [
  { to: "/plano", label: "Plano de hoje", shortLabel: "Hoje", icon: CalendarDays },
  { to: "/tarefas", label: "Tarefas diárias", shortLabel: "Tarefas", icon: ClipboardList },
  { to: "/fichas", label: "Fichas técnicas", shortLabel: "Fichas", icon: BookOpen },
  { to: "/mise", label: "Mise-en-place", shortLabel: "Mise", icon: CookingPot },
  { to: "/compras", label: "Compras", shortLabel: "Compras", icon: ShoppingBasket },
  { to: "/inventario", label: "Stock", shortLabel: "Stock", icon: Boxes },
] as const;
export function Wordmark() {
  const tr = useTranslation();
  return (
    <span className="wordmark" role="img" aria-label={tr("Mise")}>
      <span aria-hidden="true">{tr("M")}<span className="knife-i">
          <svg viewBox="0 0 18 52" aria-hidden="true">
            <path d="M13 1C5 8 2 20 2 32h11V1Z" fill="currentColor" />
            <path d="M8 34h5v15a2.5 2.5 0 0 1-5 0V34Z" fill="currentColor" />
            <path d="M5 30h6M10.5 38v1m0 5v1" className="knife-detail" />
          </svg>
        </span>{tr("se")}</span>
      <span className="brand-line" aria-hidden="true" />
    </span>
  );
}
export function Brand() {
  const tr = useTranslation();
  return (
    <span className="brand">
      <ChefHat aria-hidden="true" />
      <Wordmark />
    </span>
  );
}
export function CopyrightNotice() {
  const tr = useTranslation();
  return <span>{tr("© 2026 Vitor Hugo Ferreira · Mise. Todos os direitos reservados.")}</span>;
}
function ProfileMenu() {
  const tr = useTranslation();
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
        aria-label={tr("Perfil")}
        title={tr("Perfil")}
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
            <UserRound />{tr(" Editar perfil")}</button>
          {auth.admin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setAdmin(true);
              }}
            >
              <ShieldCheck />{tr(" Gerir contas e grupos")}</button>
          )}
          <button type="button" role="menuitem" onClick={() => void leave()}>
            <LogOut />{tr(" Fechar sessão")}</button>
        </div>
      )}
      <AdminPanel open={admin} onClose={() => setAdmin(false)} />
      <ProfilePanel open={profile} onClose={() => setProfile(false)} />
    </div>
  );
}
function ProfilePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useTranslation();
  const auth = useAuth();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  useEffect(() => {
    if (!open) return;
    const parts = auth.name.includes("@") ? [] : auth.name.split(" ");
    setFirst(auth.firstName || parts[0] || "");
    setLast(auth.lastName || parts.slice(1).join(" "));
    setMsg("");
    if (auth.user) void supabase.from("usernames").select("username").eq("user_id", auth.user.id).maybeSingle()
      .then(({ data }) => setUsername(data?.username ?? ""));
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={tr("Perfil")} description={tr("Altere o nome e o apelido da sua conta.")}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!first.trim()) return setMsg(tr("Indique o seu nome."));
          if (!last.trim()) return setMsg(tr("Indique o seu apelido."));
          const handle = username.trim();
          if (handle && !usernamePattern.test(handle)) return setMsg(tr("O username deve ter 3 a 30 letras, números, pontos, hífenes ou sublinhados."));
          setBusy(true);
          if (handle && auth.user) {
            const { error } = await supabase.from("usernames").upsert({ user_id: auth.user.id, username: handle });
            if (error) { setBusy(false); return setMsg(tr(error.code === "23505" ? "Esse username já está a ser usado." : "Não foi possível guardar o perfil. Tente novamente.")); }
          }
          const err = await auth.updateProfile(first.trim(), last.trim());
          setBusy(false);
          if (err) return setMsg(err);
          onClose();
        }}
      >
        <Field label={tr("Nome")}>
          <input value={first} maxLength={40} onChange={(e) => setFirst(e.target.value)} />
        </Field>
        <Field label={tr("Apelido")}>
          <input value={last} maxLength={60} onChange={(e) => setLast(e.target.value)} />
        </Field>
        <Field label={tr("Username")} voice={false}>
          <input value={username} maxLength={30} autoComplete="username" onChange={(e) => setUsername(e.target.value)} />
        </Field>
        {msg && <p className="warning" role="alert">{tr(msg)}</p>}
        <p className="hint">{tr("E-mail: ")}{auth.user?.email}</p>
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
          <Button type="submit" disabled={busy}>{busy ? tr("A guardar…") : tr("Guardar")}</Button>
        </div>
      </form>
    </Modal>
  );
}
export function TeamButton() {
  const tr = useTranslation();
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
        aria-label={tr("Equipa")}
        title={tr("Equipa")}
      >
        <Users />
        <span>{tr("Equipa")}</span>
      </Button>
      <TeamPanel open={open} onClose={() => setOpen(false)} />
    </>
  );
}
type Group = { id: string; owner_id: string; name: string; code: string };
type Member = { user_id: string; email: string; access_expires_at?: string | null };
function TeamPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useTranslation();
  const auth = useAuth();
  const store = useMise();
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const issue = useServerFn(issueSectionAccounts);
  const [issued, setIssued] = useState<{ section: string; username: string; password: string; expires: string }[]>([]);
  const accessRequest = useRef(0);
  const [issuing, setIssuing] = useState(false);
  const listAccess = useServerFn(listSectionAccounts);
  const loginStatus = useServerFn(teamLoginStatus);
  const unlock = useServerFn(unlockTeamAccess);
  const [failedLogins, setFailedLogins] = useState<{ label: string; blocked: boolean }[]>([]);
  async function loadLogins() { try { setFailedLogins((await loginStatus()).items); } catch { /* sem permissão */ } }
  async function loadAccess() {
    const request = ++accessRequest.current;
    try {
      const result = await listAccess();
      if (request !== accessRequest.current) return;
      setIssued(result.accounts);
      if (result.error) setMsg(result.error);
    } catch {
      if (request === accessRequest.current) setIssued([]);
    }
  }
  async function unlockAccess() { try { await unlock(); setFailedLogins([]); setMsg("Acesso desbloqueado."); } catch { setMsg("Não foi possível desbloquear."); } }
  async function createAccess(section?: (typeof sectionNames)[number]) {
    accessRequest.current += 1;
    setIssuing(true);
    try {
      const result = await issue({ data: { section } });
      setIssued(result.accounts);
      setMsg(result.error);
      await Promise.all([load(), loadAccess()]);
    } catch { setMsg("Não foi possível criar os acessos."); }
    finally { setIssuing(false); }
  }
  const uid = auth.user?.id;
  const [pending, setPending] = useState<{ user_id: string; email: string } | null>(null);
  async function load() {
    const { data } = await supabase.from("kitchen_groups").select("id, owner_id, name, code").maybeSingle();
    setGroup(data);
    if (data) {
      const { data: m } = await supabase.from("kitchen_members").select("user_id, email, access_expires_at").eq("group_id", data.id);
      setMembers(m ?? []);
    } else setMembers([]);
  }
  useEffect(() => {
    if (!open || !uid) return;
    void load();
    void loadLogins();
    void loadAccess();
    // Mantém membros e acessos atualizados enquanto a janela está aberta.
    const t = window.setInterval(() => { void load(); void loadAccess(); }, 10000);
    const refresh = () => { void load(); void loadAccess(); };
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
    if (error || !data) return setMsg(tr("Código inválido."));
    setMsg(tr("Entrou no grupo. Os dados da cozinha principal já estão visíveis."));
    await load();
    store.resync();
  }
  async function share(g: Group) {
    const text = tr("Junte-se à cozinha «{0}» na Mise com o código {1}: {2}", [g.name, g.code, window.location.origin]);
    try {
      if (navigator.share) {
        await navigator.share({ title: tr("Código do grupo Mise"), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setMsg(tr("Convite copiado. Cole-o numa mensagem para a equipa."));
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setMsg(tr("Não foi possível partilhar. Envie este código: {0}", [g.code]));
    }
  }
  async function remove(userId: string) {
    await supabase.from("kitchen_members").delete().eq("user_id", userId);
    if (userId === uid) setMsg(tr("Saiu do grupo."));
    else setMsg(tr("Membro retirado. O código de partilha foi renovado e o antigo deixou de funcionar."));
    await load();
    store.resync();
  }
  return (
    <>
    <ConfirmDelete open={!!pending} onClose={() => setPending(null)}
      onConfirm={() => { const m = pending; setPending(null); if (m) void remove(m.user_id); }}
      text={tr("Tem a certeza de que pretende remover «{0}» da equipa?", [pending?.email || tr("Membro")])} />
    <Modal open={open} onClose={onClose} title={tr("Equipa")} description={tr("Partilhe tarefas, fichas, mise-en-place e compras com a sua equipa.")}>
      {group ? (
        <div className="team-panel">
          <p><strong>{group.name}</strong> {isOwner ? tr("· conta principal") : tr("· membro")}</p>
          {isOwner && (
            <div className="team-code-row">
              <p>{tr("Código do grupo: ")}<strong className="team-code">{group.code}</strong></p>
              <Button variant="outline" size="sm" onClick={() => void share(group)}>
                <Share2 />{tr(" Partilhar código")}</Button>
            </div>
          )}
          <h3>{tr("Membros")}</h3>
          {members.length === 0 ? <p>{tr("Ainda sem membros.")}</p> : (
            <ul className="team-members">
              {members.map((m) => (
                <li key={m.user_id}>
                  <span>{profileLabel(m.email) || tr("Membro")}{m.access_expires_at ? ` · ${Date.parse(m.access_expires_at) <= Date.now() ? tr("palavra-passe expirada") : tr("válida até {0}", [formatDate(m.access_expires_at.slice(0, 10))])}` : ""}</span>
                  {isOwner && (
                    <Button variant="ghost" size="icon" aria-label={tr("Remover {0}", [m.email])} onClick={() => setPending(m)}><X /></Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!isOwner && uid && <Button variant="outline" onClick={() => void remove(uid)}>{tr("Sair do grupo")}</Button>}
          {isOwner && (
            <>
              <h3>{tr("Acessos das secções")}</h3>
              <p>{tr("Entram apenas com a secção e a palavra-passe gerada, sem código do grupo. As palavras-passe ficam visíveis aqui durante os 7 dias de validade, mesmo depois de fechar sessão; pode gerar uma nova a qualquer momento.")}</p>
              <p>{tr("Só o administrador gera estas palavras-passe. Cada uma é válida durante {0} dias; depois o perfil deixa de entrar até gerar uma nova.", [String(ACCESS_DAYS)])}</p>
              <Button disabled={issuing} onClick={() => void createAccess()}>{tr(issuing ? "Aguarde…" : "Criar ou renovar os acessos da equipa")}</Button>
              {failedLogins.length > 0 && (
                <div role="status">
                  <p>{tr("Tentativas de entrada falhadas recentes:")} {failedLogins.map((f) => f.label + (f.blocked ? ` (${tr("bloqueado")})` : "")).join(", ")}</p>
                  <Button variant="outline" onClick={() => void unlockAccess()}>{tr("Desbloquear acesso")}</Button>
                </div>
              )}
              {issued.length > 0 && (
                <ul className="team-members" aria-label={tr("Acessos gerados")}>
                  {issued.map((a) => (
                    <li key={a.section}><span>{a.username === a.section ? profileLabel(a.section) : a.username} · {tr("válida até {0}", [formatDate(a.expires.slice(0, 10))])}</span><strong className="team-code">{a.password}</strong></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="team-panel">
          <h3>{tr("Criar grupo")}</h3>
          <p>{tr("A sua conta fica como principal e os seus dados passam a ser partilhados.")}</p>
          <Field label={tr("Nome do grupo")} voice={false}><input value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("A minha cozinha")} /></Field>
          <Button onClick={() => void create()}>{tr("Criar grupo")}</Button>
          <h3>{tr("Entrar num grupo")}</h3>
          <Field label={tr("Código do grupo")} voice={false}><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={tr("MISE-000000")} /></Field>
          <Button variant="outline" onClick={() => void join()}>{tr("Entrar no grupo")}</Button>
        </div>
      )}
      {msg && <p role="status">{tr(msg)}</p>}
    </Modal>
    </>
  );
}
type AdminUser = { user_id: string; email: string; created_at: string; is_admin: boolean; group_name: string | null };
type AdminGroup = { id: string; name: string; code: string; owner_id: string };
function AdminPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useTranslation();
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
    setMsg(error ? tr("Não foi possível eliminar esta conta.") : tr("A conta de {0} foi eliminada.", [who]));
  }
  async function dropGroup() {
    if (!confirmGroup) return;
    const which = confirmGroup.name;
    setConfirmGroup(null);
    const { error } = await supabase.rpc("admin_delete_group", { _group_id: confirmGroup.id });
    await load();
    setMsg(error ? tr("Não foi possível eliminar este grupo.") : tr("O grupo «{0}» foi eliminado.", [which]));
    store.resync();
  }
  return (
    <>
      <Modal open={open} onClose={onClose} title={tr("Gerir contas e grupos")} description={tr("Consulte quem se registou na app e elimine contas ou grupos.")}>
        <div className="team-panel">
          <h3>{tr("Registados (")}{users.length})</h3>
          {users.length === 0 ? <p>{tr("Ainda sem registos.")}</p> : (
            <ul className="team-members">
              {users.map((u) => (
                <li key={u.user_id}>
                  <span className="admin-user">
                    <strong>{u.email || tr("Sem e-mail")}</strong>
                    <small>
                      {u.is_admin ? tr("Administrador · ") : ""}
                      {u.group_name ? `Grupo: ${u.group_name} · ` : ""}{tr("registado em ")}{new Date(u.created_at).toLocaleDateString(getLanguage())}
                    </small>
                  </span>
                  {u.user_id !== auth.user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tr("Eliminar conta de {0}", [u.email])}
                      title={tr("Eliminar conta")}
                      onClick={() => setConfirmUser(u)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <h3>{tr("Grupos de cozinha (")}{groups.length})</h3>
          {groups.length === 0 ? <p>{tr("Ainda sem grupos.")}</p> : (
            <ul className="team-members">
              {groups.map((g) => (
                <li key={g.id}>
                  <span className="admin-user">
                    <strong>{g.name}</strong>
                    <small>{tr("Código ")}{g.code}</small>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={tr("Eliminar grupo {0}", [g.name])}
                    title={tr("Eliminar grupo")}
                    onClick={() => setConfirmGroup(g)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {msg && <p role="status">{tr(msg)}</p>}
      </Modal>
      <ConfirmDelete
        open={!!confirmUser}
        onClose={() => setConfirmUser(null)}
        onConfirm={() => void dropUser()}
        text={tr("Eliminar definitivamente a conta de {0}? Os dados de cozinha desta pessoa também serão apagados.", [confirmUser?.email ?? ""])}
      />
      <ConfirmDelete
        open={!!confirmGroup}
        onClose={() => setConfirmGroup(null)}
        onConfirm={() => void dropGroup()}
        text={tr("Eliminar o grupo «{0}»? Os membros deixam de partilhar a cozinha.", [confirmGroup?.name ?? ""])}
      />
    </>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const tr = useTranslation();
  const { pathname } = useLocation();
  const store = useMise();
  const auth = useAuth();
  const navigate = useNavigate();
  const visibleNavigation = navigation.filter((n) => !auth.section || (n.to !== "/compras" && n.to !== "/inventario"));
  const navMidpoint = visibleNavigation.length / 2;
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
          <p>{tr("Entre com a sua conta ou experimente a Mise sem conta.")}</p>
        )}
        <Button asChild>
          <Link to="/">{tr("Entrar ou criar conta")}</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className={installed ? "app-shell installed-app" : "app-shell"}>
      <aside className="sidebar no-print">
        <Link to="/" aria-label={tr("Mise, início")}>
          <Brand />
        </Link>
        <div className="sidebar-caption">{tr("A SUA COZINHA, EM ORDEM")}</div>
        <nav
          className={auth.section ? "section-nav" : undefined}
          aria-label={tr("Navegação principal")}
          style={{ "--nav-columns": visibleNavigation.length, "--nav-side-columns": navMidpoint } as CSSProperties}
        >
          {visibleNavigation.map((n, i) => (
            <Fragment key={n.to}>
            {installed && i === navMidpoint && <VoiceCommandButton />}
            <Button variant={pathname === n.to ? "secondary" : "ghost"} asChild>
              <Link
                to={n.to}
                aria-label={tr(n.label)}
                aria-current={pathname === n.to ? "page" : undefined}
                className={pathname === n.to ? "nav-item active" : "nav-item"}
              >
                <n.icon />
                <span className="nav-full-label" aria-hidden="true">
                  {tr(n.label)}
                </span>
                <span className="nav-short-label" aria-hidden="true">
                  {tr(n.shortLabel)}
                </span>
                {pathname === n.to && <ChevronRight className="nav-chevron" />}
              </Link>
            </Button>
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Leaf />
          <p>{tr("Um bom serviço começa")}<br />{tr("com uma boa preparação.")}</p>
          <div className="local-tag">
            <HardDrive />{tr(" Dados na conta")}</div>
          <Link to="/">{tr("Apresentação ")}<ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar no-print">
          <div className="topbar-left">
            {installed ? (
              <>
                <Link to="/plano" className="topbar-brand" aria-label={tr("Mise, Plano de hoje")}>
                  <Brand />
                </Link>
                <TeamButton />
              </>
            ) : (
              <>
                <Link to="/plano" className="browser-mobile-brand" aria-label={tr("Mise, Plano de hoje")}><Brand /></Link>
                <TeamButton />
                <span className="topbar-spacer" aria-hidden="true" />
              </>
            )}
          </div>
          <div className="topbar-actions">
            <UsageGuide />
            <KitchenAssistant />
            <ProfileMenu />
          </div>
        </header>
        <main className="main-content">
          {auth.trial && (
            <p className="trial-banner no-print" role="note">{tr("Versão de experiência: pode ver tudo, mas nada é gravado.")}{" "}
              <Link to="/">{tr("Criar conta")}</Link>{tr(" para usar a Mise a 100%.")}</p>
          )}
          {!store.ready || !auth.ready ? (
            <p role="status">{tr("A abrir o seu caderno de cozinha…")}</p>
          ) : auth.section && (pathname === "/compras" || pathname === "/inventario") ? (
            <p role="status">{tr("Este perfil não tem acesso a esta área.")}</p>
          ) : (
            children
          )}
        </main>
        <footer className="workspace-footer no-print">
          <CopyrightNotice />
          <span>
            <span className="status-dot" /> {auth.user ? tr("Dados sincronizados com a sua conta") : tr("Versão de experiência: nada é gravado")}
          </span>
        </footer>
      </div>
      {store.error && (
        <div className="toast error" role="alert">
          {tr(store.error)}
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>{tr("Tentar novamente")}</Button>
        </div>
      )}
      {store.notice && (
        <div className="toast" role="status">
          {tr(store.notice)}
          <Button
            variant="ghost"
            size="sm"
            aria-label={tr("Fechar mensagem")}
            onClick={() => store.notify("")}
          >{tr("×")}</Button>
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
  const tr = useTranslation();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{tr(eyebrow)}</div>
          <h1>{tr(title)}</h1>
          <p>{tr(description)}</p>
          <GuideHelpLink />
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
          alt={tr("")}
        />
        <div>
          <span className="eyebrow">
            {art === "plan" ? tr("CADA COISA NO SEU LUGAR") : tr("O CADERNO DA SUA COZINHA")}
          </span>
          <h2>
            {art === "plan"
              ? tr("Preparar bem. Servir melhor.")
              : art === "tasks"
                ? tr("Tudo pronto, a seu tempo.")
                : art === "recipes"
                  ? tr("O saber que fica.")
                  : art === "mise"
                    ? tr("Antes do primeiro pedido.")
                    : tr("Só o que a cozinha precisa.")}
          </h2>
          <p>
            {art === "plan"
              ? tr("Um olhar sobre o dia, para uma cozinha mais tranquila.")
              : tr("Do planeamento ao serviço, sem perder o fio à meada.")}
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
  const tr = useTranslation();
  return (
    <div className="empty">
      <Icon />
      <h3>{tr(title)}</h3>
      <p>{tr(text)}</p>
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
  const tr = useTranslation();
  return (
    <Dialog
      open={open}
      modal={!keepTabs}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent
        closeLabel={tr("Fechar")}
        className={keepTabs ? "mise-modal keep-tabs" : "mise-modal"}
        onInteractOutside={(e) => {
          if (keepTabs) e.preventDefault();
        }}
      >
        <DialogTitle>{tr(title)}</DialogTitle>
        <DialogDescription>{tr(description)}</DialogDescription>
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
  const tr = useTranslation();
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
      <label htmlFor={id}>{tr(label)}</label>
      {canDictate && control ? (
        <VoiceInput label={tr(label)}>{control}</VoiceInput>
      ) : (
        (control ?? children)
      )}
    </div>
  );
}
export function Actions({ edit, remove }: { edit: () => void; remove: () => void }) {
  const tr = useTranslation();
  return (
    <div className="item-actions">
      <Button variant="ghost" size="icon" aria-label={tr("Editar")} title={tr("Editar")} onClick={edit}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" aria-label={tr("Eliminar")} title={tr("Eliminar")} onClick={remove}>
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
  const tr = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={tr("Confirmar eliminação")} description={tr(text)}>
      <div className="form-actions">
        <Button variant="outline" onClick={onClose}>{tr("Cancelar")}</Button>
        <Button variant="destructive" onClick={onConfirm}>{tr("Eliminar")}</Button>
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
