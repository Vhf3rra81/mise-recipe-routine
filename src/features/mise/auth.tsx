import { useTranslation } from "./use-language";
import { t as translateText } from "./language";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { adminSessionActive } from "./admin-session";
import { sections, creatorProfiles } from "./domain";
import { signInWithUsername } from "./username.functions";
import { signInWithSection } from "./section-sign-in.functions";
import { isEmailLogin } from "./username";

const TRIAL_KEY = "mise-trial";
// A denial-only marker: it never grants access and is checked against the verified user.
const RECOVERY_KEY = "mise-password-recovery-user";
function recoveryUser() {
  try { return window.localStorage.getItem(RECOVERY_KEY); } catch { return null; }
}
function markRecovery(userId: string | null) {
  try {
    if (userId) window.localStorage.setItem(RECOVERY_KEY, userId);
    else window.localStorage.removeItem(RECOVERY_KEY);
  } catch { /* The current page still isolates recovery if storage is unavailable. */ }
}
const EXPIRED = "A palavra-passe deste perfil expirou. Peça uma nova ao administrador.";
type Auth = {
  ready: boolean;
  recovery: boolean;
  user: User | null;
  trial: boolean;
  name: string;
  admin: boolean;
  sessionMessage: string;
  reauthEmail: string;
  canWrite: () => boolean;
  /** Restricted kitchen section of this login (read-only, filtered), or null for full access. */
  section: string | null;
  startTrial: () => void;
  signIn: (email: string, password: string) => Promise<string>;
  signInSection: (section: (typeof sections)[number], password: string) => Promise<string>;
  firstName: string;
  lastName: string;
  signUp: (first: string, last: string, email: string, password: string) => Promise<string>;
  updateProfile: (first: string, last: string) => Promise<string>;
  signOut: () => Promise<void>;
};
// Mantém o mesmo contexto entre recarregamentos do editor, para não perder a sessão.
const g = globalThis as { __miseAuthCtx?: ReturnType<typeof createContext<Auth | null>> };
const Ctx = (g.__miseAuthCtx ??= createContext<Auth | null>(null));

function message(e: { message: string } | null) {
  if (!e) return "";
  const m = e.message.toLowerCase();
  if (m.includes("retry later")) return translateText("Tente novamente dentro de alguns minutos.");
  if (m.includes("invalid login")) return translateText("E-mail ou palavra-passe incorretos.");
  if (m.includes("not confirmed"))
    return translateText("Confirme primeiro o seu e-mail através da mensagem que enviámos.");
  if (m.includes("already registered"))
    return translateText("Já existe uma conta com este e-mail. Entre com a sua palavra-passe.");
  if (m.includes("password")) return translateText("A palavra-passe deve ter pelo menos 6 caracteres.");
  return translateText("Não foi possível concluir. Tente novamente.");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const tr = useTranslation();
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const recoveryRef = useRef(false);
  const [user, setUser] = useState<User | null>(null);
  const [trial, setTrial] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [section, setSection] = useState<string | null>(null);
  const sectionRef = useRef<string | null>(null);
  /** When this profile's generated password stops being valid; null for accounts that never expire. */
  const [expiry, setExpiry] = useState<number | null>(null);
  const expiryRef = useRef<number | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [sessionMessage, setSessionMessage] = useState("");
  const [reauthEmail, setReauthEmail] = useState("");
  const access = useRef<{ user: User | null; admin: boolean; deadline: number | null }>({
    user: null,
    admin: false,
    deadline: null,
  });
  const generation = useRef(0);
  const expire = useCallback(() => {
    generation.current += 1;
    setReauthEmail(access.current.user?.email ?? "");
    access.current = { user: null, admin: false, deadline: null };
    setUser(null);
    setAdmin(false);
    setDeadline(null);
    setTrial(false);
    window.sessionStorage.removeItem(TRIAL_KEY);
    setSessionMessage(
      tr("A sessão de administrador terminou. Introduza novamente a sua palavra-passe."),
    );
    void supabase.auth.signOut({ scope: "local" });
  }, []);
  const validateSession = useCallback(async () => {
    const version = ++generation.current;
    try {
      const { data: identity, error: identityError } = await supabase.auth.getUser();
      const nextUser = identityError ? null : identity.user;
      let nextAdmin = false;
      let nextDeadline: number | null = null;
      if (nextUser && recoveryUser() === nextUser.id) recoveryRef.current = true;
      if (recoveryRef.current) {
        if (version === generation.current) {
          if (nextUser) markRecovery(nextUser.id);
          access.current = { user: null, admin: false, deadline: null };
          setUser(null); setAdmin(false); setDeadline(null);
          setRecovery(!!nextUser); setReady(true);
        }
        return;
      }
      if (nextUser) {
        const { data: role, error: roleError } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", nextUser.id)
          .eq("role", "admin")
          .maybeSingle();
        if (roleError) throw roleError;
        if (role) {
          const { data: date, error } = await supabase.rpc("current_admin_session_deadline");
          if (error) throw error;
          nextDeadline = date ? Date.parse(date) : null;
          if (version !== generation.current) return;
          if (!adminSessionActive(nextDeadline)) {
            access.current = { user: nextUser, admin: true, deadline: nextDeadline };
            expire();
            setReady(true);
            return;
          }
          nextAdmin = true;
        }
      }
      let nextSection: string | null = null;
      if (nextUser) {
        // Team passwords last a limited time; the server denies an expired profile, so end its session here.
        const { data: member } = await supabase.from("kitchen_members").select("access_expires_at").eq("user_id", nextUser.id).maybeSingle();
        const until = member?.access_expires_at ? Date.parse(member.access_expires_at) : null;
        if (version === generation.current) { expiryRef.current = until; setExpiry(until); }
        if (until !== null && until <= Date.now()) {
          if (version !== generation.current) return;
          generation.current += 1;
          access.current = { user: null, admin: false, deadline: null };
          setUser(null); setAdmin(false); setDeadline(null);
          setSessionMessage(tr(EXPIRED));
          void supabase.auth.signOut({ scope: "local" });
          setReady(true);
          return;
        }
      }
      if (nextUser) {
        const { data: s, error: sectionError } = await supabase.rpc("my_section");
        if (sectionError) throw sectionError;
        nextSection = (s as string | null) || null;
      }
      if (version !== generation.current || recoveryRef.current) return;
      sectionRef.current = nextSection;
      setSection(nextSection);
      access.current = { user: nextUser, admin: nextAdmin, deadline: nextDeadline };
      setUser(nextUser);
      setAdmin(nextAdmin);
      setDeadline(nextDeadline);
      if (nextUser) {
        setTrial(false);
        window.sessionStorage.removeItem(TRIAL_KEY);
        setSessionMessage("");
      }
    } catch {
      if (version !== generation.current) return;
      access.current = { user: null, admin: false, deadline: null };
      setUser(null);
      setAdmin(false);
      setDeadline(null);
      setSessionMessage(tr("Não foi possível verificar a sessão. Tente entrar novamente."));
    }
    if (version === generation.current) setReady(true);
  }, [expire]);
  useEffect(() => {
    if (!admin || deadline === null) return;
    const check = () => {
      if (!adminSessionActive(deadline)) expire();
    };
    const timer = window.setTimeout(check, Math.max(0, deadline - Date.now()));
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [admin, deadline, expire]);
  useEffect(() => {
    // A profile already signed in loses access the moment its password expires.
    if (!user || expiry === null) return;
    const check = () => { if (expiry <= Date.now()) void validateSession(); };
    const timer = window.setTimeout(check, Math.min(Math.max(0, expiry - Date.now()) + 500, 2_000_000_000));
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user, expiry, validateSession]);
  useEffect(() => {
    setTrial(window.sessionStorage.getItem(TRIAL_KEY) === "1");
    const hash = new URLSearchParams(window.location.hash.slice(1));
    recoveryRef.current = window.location.pathname === "/reset-password" && hash.get("type") === "recovery" && !!hash.get("access_token");
    let queued: number | undefined;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "INITIAL_SESSION") return;
      if (event === "PASSWORD_RECOVERY") {
        recoveryRef.current = true;
        generation.current += 1;
        access.current = { user: null, admin: false, deadline: null };
        setUser(null); setAdmin(false); setDeadline(null);
        window.clearTimeout(queued);
        queued = window.setTimeout(() => void validateSession(), 0);
        return;
      }
      if (event === "SIGNED_OUT") {
        recoveryRef.current = false; setRecovery(false); markRecovery(null);
        generation.current += 1;
        access.current = { user: null, admin: false, deadline: null };
        setUser(null);
        setAdmin(false);
        setDeadline(null);
        setReady(true);
        return;
      }
      // Auth callbacks run inside an auth lock: defer queries until it is released.
      window.clearTimeout(queued);
      queued = window.setTimeout(() => void validateSession(), 0);
    });
    void validateSession();
    return () => {
      generation.current += 1;
      window.clearTimeout(queued);
      data.subscription.unsubscribe();
    };
  }, [validateSession]);
  const value: Auth = {
    ready,
    recovery,
    user,
    trial: !user && trial,
    name:
      [user?.user_metadata?.["first_name"], user?.user_metadata?.["last_name"]].filter(Boolean).join(" ") ||
      (user?.user_metadata?.["username"] as string | undefined) ||
      user?.email ||
      "",
    firstName: (user?.user_metadata?.["first_name"] as string | undefined) ?? "",
    lastName: (user?.user_metadata?.["last_name"] as string | undefined) ?? "",
    admin,
    sessionMessage,
    reauthEmail,
    section: user ? section : null,
    canWrite() {
      const current = access.current;
      return !recoveryRef.current && !!current.user && (expiryRef.current === null || expiryRef.current > Date.now()) && (!sectionRef.current || creatorProfiles.includes(sectionRef.current)) && (!current.admin || adminSessionActive(current.deadline));
    },
    startTrial() {
      window.sessionStorage.setItem(TRIAL_KEY, "1");
      setTrial(true);
    },
    async signIn(email, password) {
      let error: { message: string } | null = null;
      if (isEmailLogin(email)) {
        ({ error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }));
      } else {
        try {
          const r = await signInWithUsername({ data: { username: email.trim(), password } });
          if (!r.ok && r.expired) return tr(EXPIRED);
          if (!r.ok) error = { message: r.retryLater ? "retry later" : "invalid login" };
          else ({ error } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token }));
        } catch { error = { message: "invalid login" }; }
      }
      if (!error) {
        recoveryRef.current = false; setRecovery(false); markRecovery(null);
        window.sessionStorage.removeItem(TRIAL_KEY);
        await validateSession();
      }
      return message(error);
    },
    async signInSection(section, password) {
      try {
        const result = await signInWithSection({ data: { section, password } });
        if (!result.ok && result.expired) return tr(EXPIRED);
        if (!result.ok) return tr(result.retryLater ? "Tente novamente dentro de alguns minutos." : "Secção ou palavra-passe incorretas.");
        const { error } = await supabase.auth.setSession({ access_token: result.access_token, refresh_token: result.refresh_token });
        if (error) return tr("Secção ou palavra-passe incorretas.");
        recoveryRef.current = false; setRecovery(false); markRecovery(null);
        window.sessionStorage.removeItem(TRIAL_KEY);
        await validateSession();
        return "";
      } catch { return tr("Secção ou palavra-passe incorretas."); }
    },
    async signUp(first, last, email, password) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { first_name: first, last_name: last, username: `${first} ${last}`.trim(), mise_guide_pending: true },
        },
      });
      return message(error);
    },
    async updateProfile(first, last) {
      const { data, error } = await supabase.auth.updateUser({
        data: { first_name: first, last_name: last, username: `${first} ${last}`.trim() },
      });
      if (error) return tr("Não foi possível guardar o perfil. Tente novamente.");
      if (data.user) {
        access.current = { ...access.current, user: data.user };
        setUser(data.user);
      }
      return "";
    },
    async signOut() {
      recoveryRef.current = false; setRecovery(false); markRecovery(null);
      generation.current += 1;
      access.current = { user: null, admin: false, deadline: null };
      setUser(null);
      setAdmin(false);
      setDeadline(null);
      setSessionMessage("");
      window.sessionStorage.removeItem(TRIAL_KEY);
      setTrial(false);
      await supabase.auth.signOut();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
/** Restricted profile of this login; null for full access or outside a session provider. */
export function useAuthSection() {
  const c = useContext(Ctx);
  return c?.user ? c.section : null;
}
export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error(translateText("Sessão indisponível"));
  return c;
}
