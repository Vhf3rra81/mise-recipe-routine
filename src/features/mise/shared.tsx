import {
  Fragment,
  cloneElement,
  isValidElement,
  useId,
  useState,
  useEffect,
  type ReactNode,
  type ReactElement,
} from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "./auth";
import { SignInPanel } from "./sign-in";
import { installedMode } from "./installed-mode";
import {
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import kitchen from "@/assets/kitchen.jpg";
import tasksArt from "@/assets/tasks.jpg";
import recipesArt from "@/assets/recipes.jpg";
import shoppingArt from "@/assets/shopping.jpg";
import { formatDate, today } from "./domain";
import { useMise } from "./store";
import { VoiceInput, type VoiceControlProps } from "./voice-input";
import { VoiceCommandButton } from "./voice-command-button";
import { TeamButton } from "./team";
export const navigation = [
  { to: "/plano", label: "Plano de hoje", shortLabel: "Hoje", icon: CalendarDays },
  { to: "/tarefas", label: "Tarefas diárias", shortLabel: "Tarefas", icon: ClipboardList },
  { to: "/fichas", label: "Fichas técnicas", shortLabel: "Fichas", icon: BookOpen },
  { to: "/mise", label: "Mise-en-place", shortLabel: "Mise", icon: CookingPot },
  { to: "/compras", label: "Compras", shortLabel: "Compras", icon: ShoppingBasket },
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
            {installed && i === 2 && <VoiceCommandButton />}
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
          {installed ? (
            <Link to="/plano" className="topbar-brand" aria-label="Mise, Plano de hoje">
              <Brand />
            </Link>
          ) : (
            <span>O seu espaço de cozinha</span>
          )}
          <div>
            <CalendarDays size={16} />
            <span>{formatDate(today(), true)}</span>
            <span className="session-tag">{auth.user ? auth.name : "Versão de experiência"}</span>
            {auth.admin && <span className="session-tag">Administrador</span>}
            <span className="avatar">{(auth.name || "M").charAt(0).toUpperCase()}</span>
            <TeamButton />
            <Button
              variant="outline"
              size="icon"
              className="logout-button"
              onClick={() => void leave()}
              aria-label="Fechar sessão"
              title="Fechar sessão"
            >
              <LogOut />
            </Button>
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
