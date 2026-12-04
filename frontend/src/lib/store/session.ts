// The design session (legacy ui.js globals stores / key / proj / S). Same storage as the legacy app, so a browser
// that used it opens the same designs: txdesign-v1 = { stores, key, proj }, txdesign-ui = { set, closed }.
// Boot: the classic 6V6GT push-pull, unless "Open the last session at start" is set; a fresh boot leaves the saved
// session alone (holdSave) until the user changes something.
"use client";
import { useSyncExternalStore } from "react";
import { CLASSICS, healAll, healProj, keyOf, template, type App, type Core, type Design, type Outcome, type Project, type Topo } from "@/lib/domain";
import { createPipeline, type Session } from "@/lib/domain/pipeline";
import { translator, type Lang } from "@/lib/i18n";

const LS = "txdesign-v1";
const UIK = "txdesign-ui";
const BOOT_CLASSIC = "6v6pp";

export interface Settings {
  lang: Lang;
  theme: "auto" | "light" | "dark";
  readout: boolean;
  notes: boolean;
  bootLast: boolean;
  subs: boolean;
}
const SET0: Settings = { lang: "en", theme: "auto", readout: true, notes: true, bootLast: false, subs: true };

export interface State {
  sess: Session;
  /** bumped on every change, so inputs re-read the mutable case */
  rev: number;
  result: Outcome | null;
  /** paths filled in from the template when the saved session was opened */
  healed: string[];
  settings: Settings;
  closed: Record<string, boolean>;
}

const readJSON = (k: string) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch {
    return null;
  }
};

function bootSession(bootLast: boolean): { sess: Session; healed: string[] } {
  if (bootLast) {
    const j = readJSON(LS);
    if (j && j.stores && j.stores[j.key]) {
      const healed = healAll(j.stores);
      return { sess: { stores: j.stores, key: j.key, proj: healProj(j.proj, j.stores[j.key]) }, healed };
    }
  }
  const c = CLASSICS[BOOT_CLASSIC], key = keyOf(c.app, c.topo, c.core);
  return { sess: { stores: { [key]: c.make() }, key, proj: { topo: c.topo, cores: { OPT: c.core, PT: "EI" } } }, healed: [] };
}

export function createSessionStore() {
  const ui = readJSON(UIK) || {};
  const settings: Settings = { ...SET0, ...(ui.set || {}) };
  const bootLast = !!settings.bootLast || (typeof localStorage !== "undefined" && localStorage.getItem("txdesign-test-alltabs") === "1");
  let holdSave = !bootLast;
  const pipe = createPipeline();
  const boot = bootSession(bootLast);
  let state: State = { sess: boot.sess, rev: 0, result: null, healed: boot.healed, settings, closed: ui.closed || {} };
  const subs = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const emit = (patch: Partial<State> = {}) => {
    state = { ...state, ...patch, rev: state.rev + 1 };
    subs.forEach((f) => f());
  };
  const save = () => {
    if (holdSave) return;
    try {
      localStorage.setItem(LS, JSON.stringify(state.sess));
    } catch {}
  };
  const saveUI = () => {
    try {
      localStorage.setItem(UIK, JSON.stringify({ ...(readJSON(UIK) || {}), set: state.settings, closed: state.closed }));
    } catch {}
  };
  const S = (): Design => state.sess.stores[state.sess.key];

  function compute() {
    if (timer) clearTimeout(timer);
    timer = null;
    const result = pipe.compute(state.sess, translator(state.settings.lang));
    save();
    emit({ result });
  }
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(compute, 120);
  };

  function switchTo(app: App, topo: Topo, core: Core) {
    const { sess } = state;
    sess.proj.topo = topo;
    sess.proj.cores[app] = core;
    sess.key = keyOf(app, topo, core);
    if (!sess.stores[sess.key]) sess.stores[sess.key] = template(app, topo, core);
    pipe.bind(sess);
    if (app === "PT") pipe.linkPT();
    compute();
  }

  const api = {
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
    get: () => state,
    S,
    compute,
    /** Change the current case. `now` recomputes at once (toggles, selects); otherwise after 120 ms (typing). */
    edit(fn: (S: Design) => void, now = false) {
      holdSave = false;
      fn(S());
      pipe.bind(state.sess);
      pipe.ensureEl();
      emit();
      if (now) compute();
      else schedule();
    },
    toggle(t: "app" | "core" | "topo" | "dc" | "gapMode", v: string) {
      holdSave = false;
      const s = S(), p = state.sess.proj;
      if (t === "app") switchTo(v as App, p.topo, p.cores[v as App] || "EI");
      else if (t === "core") switchTo(s.app, p.topo, v as Core);
      else if (t === "topo") switchTo(s.app, v as Topo, s.core);
      else {
        if (t === "dc") s.dc = v === "1";
        else s.gapMode = v as Design["gapMode"];
        compute();
      }
    },
    /** Reset this case: its classic design if there is one, else the template. */
    resetCase() {
      holdSave = false;
      const s = S(), c = Object.values(CLASSICS).find((c) => c.app === s.app && c.topo === s.topo && c.core === s.core);
      state.sess.stores[state.sess.key] = c ? c.make() : template(s.app, s.topo, s.core);
      state = { ...state, healed: [] };
      compute();
    },
    setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
      emit({ settings: { ...state.settings, [k]: v } });
      saveUI();
      if (k === "lang") compute();
    },
    setClosed(id: string, closed: boolean) {
      emit({ closed: { ...state.closed, [id]: closed } });
      saveUI();
    },
  };
  return api;
}
type SessionStore = ReturnType<typeof createSessionStore>;

let store: SessionStore | null = null;
/** The one store of the page, created on the client the first time it is asked for (it reads localStorage). */
export function getStore(): SessionStore {
  if (!store) {
    store = createSessionStore();
    store.compute();
  }
  return store;
}

export function useSession<T>(sel: (s: State) => T): T {
  const st = getStore();
  return useSyncExternalStore(st.subscribe, () => sel(st.get()), () => sel(st.get()));
}

/** The current case and project. Re-renders on every change (the case is edited in place, see `rev`): for inputs. */
export function useDesign(): { S: Design; proj: Project } {
  const sess = useSession((s) => s.sess);
  useSession((s) => s.rev);
  return { S: sess.stores[sess.key], proj: sess.proj };
}
/** The last compute outcome, or null before the first one. */
export const useOutcome = () => useSession((s) => s.result);
/** The case and project as of the last compute. Re-renders only when a compute lands (every edit schedules one,
 *  and switching case computes at once), so views of the results skip the keystroke renders. */
export function useComputed(): { S: Design; proj: Project; out: Outcome | null } {
  const out = useOutcome(), { sess } = getStore().get();
  return { S: sess.stores[sess.key], proj: sess.proj, out };
}
