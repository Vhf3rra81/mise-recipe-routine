import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronUp, CircleHelp, Pause, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { useTranslation } from "./use-language";
import { AUTO_CHOICES, areaStart, createButton, guideAreas, guidePending, guideSteps, guideStore, pathStart, unionBox, type Box, type GuideStep } from "./guide-tour";


function findTarget(step: GuideStep): HTMLElement | null {
  for (const selector of step.targets) {
    const found = document.querySelector<HTMLElement>(selector);
    if (found) return found;
  }
  return null;
}
/** The area kept bright: every region control on screen, or the highlighted control itself. */
function findRegion(step: GuideStep): Box | null {
  const parts = (step.region ?? []).flatMap((selector) => [...document.querySelectorAll<HTMLElement>(selector)]);
  const target = findTarget(step);
  return unionBox(parts.map((part) => part.getBoundingClientRect())) ?? (target ? unionBox([target.getBoundingClientRect()]) : null);
}
const sameBox = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);
const secondsKey = "mise-guide-seconds";
const formOpen = () => document.querySelector(".mise-modal") !== null;

/** Opens the guide from anywhere in the app, optionally on the first step of a tab. */
function openGuide(pathname?: string) {
  window.dispatchEvent(new CustomEvent("mise-guide", { detail: pathname }));
}

export function UsageGuide() {
  const auth = useAuth();
  const tr = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const guide = useSyncExternalStore(guideStore.subscribe, guideStore.get, guideStore.server);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [canTry, setCanTry] = useState(false);
  const [spot, setSpot] = useState<Box | null>(null);
  const userId = auth.user?.id ?? "";
  const items = useMemo(() => guideSteps(auth.section, auth.admin), [auth.section, auth.admin]);
  const areas = useMemo(() => guideAreas(items), [items]);
  const step = items[guide.index] ?? items[0];
  const pending = guidePending(auth.user?.user_metadata);
  const key = `mise-guide-dismissed:${userId}`;
  const touring = guide.open && guide.mode === "tour";

  const go = useCallback((index: number, extra: Partial<ReturnType<typeof guideStore.get>> = {}) => {
    const next = items[index];
    if (!next) return;
    const moves = next.to !== pathname;
    guideStore.set({ open: true, mode: "tour", index, area: next.area, collapsed: false, trying: false, remaining: guideStore.get().seconds * 1000, pendingPath: moves ? next.to : null, ...extra });
    if (moves) void navigate({ to: next.to });
  }, [items, pathname, navigate]);

  const openMenu = useCallback(() => {
    setError("");
    const here = items.find((item) => item.to === pathname);
    guideStore.set({ open: true, mode: "menu", auto: false, paused: false, collapsed: false, trying: false, pendingPath: null, area: here?.area ?? areas[0] ?? "" });
  }, [items, areas, pathname]);

  // The chosen step duration is a preference of this device.
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(secondsKey));
      if ((AUTO_CHOICES as readonly number[]).includes(saved) && saved !== guideStore.get().seconds && guideStore.get().mode === "menu") guideStore.set({ seconds: saved, remaining: saved * 1000 });
    } catch { /* The default duration applies. */ }
  }, []);
  function chooseSeconds(seconds: number) {
    guideStore.set({ seconds, remaining: seconds * 1000 });
    try { localStorage.setItem(secondsKey, String(seconds)); } catch { /* Kept for this visit only. */ }
  }

  // First entry: open the menu once per page load, unless it was closed in this session.
  useEffect(() => {
    if (!userId || !pending || guideStore.get().greeted === userId) return;
    guideStore.set({ greeted: userId });
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(key) === "yes"; } catch { /* Storage is optional for temporary dismissal. */ }
    if (!dismissed) openMenu();
  }, [userId, pending, key, openMenu]);

  // Contextual help buttons in the pages open the guide on their own tab.
  useEffect(() => {
    function onOpen(event: Event) {
      const path = (event as CustomEvent<string | undefined>).detail;
      const start = path ? pathStart(items, path) : -1;
      if (start >= 0) go(start, { auto: false, paused: false }); else openMenu();
    }
    window.addEventListener("mise-guide", onOpen);
    return () => window.removeEventListener("mise-guide", onOpen);
  }, [items, go, openMenu]);

  // The user changed tab by hand: follow them to that tab's first step.
  useEffect(() => {
    const current = guideStore.get();
    if (current.pendingPath) {
      if (current.pendingPath === pathname) guideStore.set({ pendingPath: null });
      return;
    }
    if (!current.open || current.mode !== "tour") return;
    if (items[current.index]?.to === pathname) return;
    const start = pathStart(items, pathname);
    if (start >= 0) guideStore.set({ index: start, area: items[start]?.area ?? current.area, remaining: current.seconds * 1000 });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Highlight the real control once the tab has rendered it.
  const stepId = step?.id;
  const onTab = step?.to === pathname;
  useEffect(() => {
    if (!touring || !step || !onTab) { setCanTry(false); return; }
    let target: HTMLElement | null = null;
    let tries = 0;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    function mark() {
      target = findTarget(step!);
      if (!target) return false;
      target.classList.add("guide-highlight");
      target.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
      setCanTry(!!step!.tryIt && document.querySelector(`${createButton}:not(:disabled)`) !== null);
      return true;
    }
    // A tab change can reset the scroll after the first attempt: bring the control back above the panel.
    const settle = [400, 1000].map((delay) => window.setTimeout(() => {
      const top = target?.getBoundingClientRect().top;
      if (top !== undefined && (top < 0 || top > window.innerHeight * 0.45)) target?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }, delay));
    let timer: number | undefined;
    if (!mark()) {
      setCanTry(false);
      timer = window.setInterval(() => { if (mark() || ++tries > 40) window.clearInterval(timer); }, 250);
    }
    return () => { window.clearInterval(timer); settle.forEach((id) => window.clearTimeout(id)); target?.classList.remove("guide-highlight"); };
  }, [touring, stepId, onTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dim everything except the presented area, following it through scrolling and resizing.
  const lit = touring && onTab && !guide.trying;
  useEffect(() => {
    if (!lit || !step) { setSpot(null); return; }
    let frame = 0;
    const measure = () => {
      const next = formOpen() ? null : findRegion(step);
      setSpot((old) => (sameBox(old, next) ? old : next));
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const timer = window.setInterval(measure, 200);
    window.addEventListener("scroll", soon, true);
    window.addEventListener("resize", soon);
    return () => { window.clearInterval(timer); cancelAnimationFrame(frame); window.removeEventListener("scroll", soon, true); window.removeEventListener("resize", soon); };
  }, [lit, stepId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Automatic presentation: counts down the chosen time per step; Pausar freezes what is left.
  const playing = touring && guide.auto && !guide.paused && !guide.trying && !guide.collapsed;
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    if (!playing) return;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const current = guideStore.get();
      const left = current.remaining - (now - last);
      last = now;
      if (left > 0) { guideStore.set({ remaining: left }); return; }
      // Never leave a page while the user has a form open: unsaved input would be lost.
      if (formOpen()) { guideStore.set({ paused: true, remaining: 0 }); return; }
      if (current.index < items.length - 1) goRef.current(current.index + 1); else guideStore.set({ auto: false, remaining: 0 });
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing, items.length]);

  // Experimentar: the panel stays out of the way while the real form is open.
  useEffect(() => {
    if (!guide.trying) return;
    let seen = formOpen();
    let waits = 0;
    const timer = window.setInterval(() => {
      const openNow = formOpen();
      if (openNow) seen = true;
      else if (seen || ++waits > 8) guideStore.set({ trying: false, collapsed: false });
    }, 300);
    return () => window.clearInterval(timer);
  }, [guide.trying]);

  function close() {
    try { sessionStorage.setItem(key, "yes"); } catch { /* Does not affect account completion. */ }
    guideStore.set({ open: false, auto: false, paused: false, trying: false, collapsed: false, pendingPath: null });
  }
  async function finish() {
    setBusy(true); setError("");
    try {
      const { error: failed } = await supabase.auth.updateUser({ data: { mise_guide_pending: false } });
      if (failed) setError(tr("Não foi possível concluir o guia. Tente novamente."));
      else close();
    } catch { setError(tr("Não foi possível concluir o guia. Tente novamente.")); }
    finally { setBusy(false); }
  }
  function tryIt() {
    if (!step) return;
    const target = document.querySelector<HTMLElement>(`${createButton}:not(:disabled)`);
    if (!target) return;
    guideStore.set({ trying: true, collapsed: true, paused: guide.auto });
    target.click();
  }

  if (!step || !auth.user) return null;
  const last = guide.index >= items.length - 1;
  const position = tr("Passo {0} de {1}", [guide.index + 1, items.length]);
  const total = guide.seconds * 1000;
  const duration = (
    <div className="guide-duration" role="group" aria-label={tr("Duração de cada passo")}>
      <span>{tr("Duração de cada passo")}</span>
      {AUTO_CHOICES.map((seconds) => <Button key={seconds} size="sm" variant={seconds === guide.seconds ? "secondary" : "outline"} aria-pressed={seconds === guide.seconds} onClick={() => chooseSeconds(seconds)}>{`${seconds} s`}</Button>)}
    </div>
  );
  return <>
    <Button variant="ghost" size="sm" className="guide-button" aria-label={tr("Guia interativo")} title={tr("Guia interativo")} aria-expanded={guide.open} onClick={() => (guide.open && guide.collapsed ? guideStore.set({ collapsed: false, trying: false }) : openMenu())}>
      <CircleHelp /><span>{tr("Guia interativo")}</span>
    </Button>
    {/* Rendered at the page root so the dimming and the panel sit above every part of the shell. */}
    {(spot || guide.open) && createPortal(<>
    {spot && <div className="guide-spot no-print" aria-hidden="true" style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }} />}
    {guide.open && guide.collapsed && (
      <Button className="guide-pill no-print" onClick={() => guideStore.set({ collapsed: false, trying: false })}>
        <ChevronUp />{tr("Mostrar guia")}{guide.mode === "tour" ? ` · ${position}` : ""}
      </Button>
    )}
    {guide.open && !guide.collapsed && (
      <aside className="guide-panel no-print" role="region" aria-label={tr("Guia interativo")}>
        <header className="guide-panel-head">
          <span className="guide-panel-eyebrow">{guide.mode === "menu" ? tr("Guia interativo") : tr(step.area)}</span>
          <Button variant="ghost" size="icon" aria-label={tr("Recolher guia")} title={tr("Recolher guia")} onClick={() => guideStore.set({ collapsed: true })}><ChevronDown /></Button>
          <Button variant="ghost" size="icon" aria-label={tr("Fechar guia")} title={tr("Fechar guia")} disabled={busy} onClick={close}><X /></Button>
        </header>
        {guide.mode === "menu" ? <>
          <h2>{tr("Como trabalhar na Mise")}</h2>
          <p className="guide-text">{tr("Escolha por onde começar. O guia abre as abas, destaca os botões reais e explica cada operação, sem criar nem alterar nada.")}</p>
          <div className="guide-areas" role="group" aria-label={tr("Áreas do guia")}>
            {areas.map((area) => <Button key={area} size="sm" variant={area === guide.area ? "secondary" : "outline"} aria-pressed={area === guide.area} onClick={() => guideStore.set({ area })}>{tr(area)}</Button>)}
          </div>
          <details className="guide-questions">
            <summary>{tr("Perguntas frequentes")}</summary>
            {items.map((item, index) => item.question && <Button key={item.id} variant="link" size="sm" onClick={() => go(index, { auto: false, paused: false })}>{tr(item.question)}</Button>)}
          </details>
          {duration}
          <div className="guide-actions">
            <Button onClick={() => go(areaStart(items, guide.area), { auto: false, paused: false })}>{tr("Iniciar guia")}</Button>
            <Button variant="outline" onClick={() => go(areaStart(items, guide.area), { auto: true, paused: false })}><Play />{tr("Apresentação automática")}</Button>
            <Button variant="ghost" onClick={close}>{tr("Fechar")}</Button>
          </div>
        </> : <>
          <div className="guide-progress" aria-live="polite">{position}{guide.auto ? ` · ${tr(guide.paused ? "Em pausa" : "Apresentação automática")} · ${tr("Faltam {0} s", [Math.ceil(guide.remaining / 1000)])}` : ""}</div>
          {guide.auto && <div className="guide-timer" aria-hidden="true"><span className={playing ? "running" : undefined} style={{ width: `${Math.min(100, Math.max(0, 100 - (guide.remaining / total) * 100))}%` }} /></div>}
          <h2>{tr(step.title)}</h2>
          <p className="guide-text" aria-live="polite">{tr(step.text)}</p>
          {error && <p role="alert" className="warning">{error}</p>}
          <div className="guide-actions">
            <Button variant="outline" disabled={guide.index === 0 || busy} onClick={() => go(guide.index - 1)}>{tr("Anterior")}</Button>
            {last
              ? <Button disabled={busy} onClick={() => void finish()}>{tr(busy ? "A guardar…" : "Concluir guia")}</Button>
              : <Button onClick={() => go(guide.index + 1)}>{tr("Seguinte")}</Button>}
            <Button variant="ghost" disabled={busy} onClick={openMenu}>{tr("Áreas")}</Button>
            {guide.auto && (guide.paused
              ? <Button variant="outline" onClick={() => guideStore.set({ paused: false })}><Play />{tr("Continuar")}</Button>
              : <Button variant="outline" onClick={() => guideStore.set({ paused: true })}><Pause />{tr("Pausar")}</Button>)}
            {canTry && <Button variant="secondary" onClick={tryIt}>{tr("Experimentar")}</Button>}
            {guide.auto && duration}
            <Button variant="ghost" disabled={busy} onClick={close}>{tr("Fechar")}</Button>
          </div>
        </>}
      </aside>
    )}
    </>, document.body)}
  </>;
}

/** Small contextual help link shown under each page title. */
export function GuideHelpLink() {
  const auth = useAuth();
  const tr = useTranslation();
  const { pathname } = useLocation();
  if (!auth.user) return null;
  return <button type="button" className="guide-help-link no-print" onClick={() => openGuide(pathname)}><CircleHelp />{tr("Como funciona esta área?")}</button>;
}
