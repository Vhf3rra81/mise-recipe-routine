import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const TRIAL_KEY = "mise-trial";
type Auth = {
  ready: boolean;
  user: User | null;
  trial: boolean;
  name: string;
  startTrial: () => void;
  signIn: (email: string, password: string) => Promise<string>;
  signUp: (name: string, email: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
};
const Ctx = createContext<Auth | null>(null);

function message(e: { message: string } | null) {
  if (!e) return "";
  const m = e.message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou palavra-passe incorretos.";
  if (m.includes("not confirmed")) return "Confirme primeiro o seu e-mail através da mensagem que enviámos.";
  if (m.includes("already registered")) return "Já existe uma conta com este e-mail. Entre com a sua palavra-passe.";
  if (m.includes("password")) return "A palavra-passe deve ter pelo menos 6 caracteres.";
  return "Não foi possível concluir. Tente novamente.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [trial, setTrial] = useState(false);
  useEffect(() => {
    setTrial(window.sessionStorage.getItem(TRIAL_KEY) === "1");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      setUser(session?.user ?? null);
    });
    supabase.auth.getUser().then(({ data: d }) => {
      setUser(d.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const value: Auth = {
    ready,
    user,
    trial: !user && trial,
    name: (user?.user_metadata?.["username"] as string | undefined) ?? user?.email ?? "",
    startTrial() {
      window.sessionStorage.setItem(TRIAL_KEY, "1");
      setTrial(true);
    },
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) window.sessionStorage.removeItem(TRIAL_KEY);
      return message(error);
    },
    async signUp(username, email, password) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin, data: { username } },
      });
      return message(error);
    },
    async signOut() {
      window.sessionStorage.removeItem(TRIAL_KEY);
      setTrial(false);
      await supabase.auth.signOut();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("Sessão indisponível");
  return c;
}
