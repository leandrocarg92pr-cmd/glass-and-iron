// Plot definitions for the result cards (legacy ui.js draw). Each takes the design and its result and returns
// the options for plot(); pure, so the curves can be tested without a canvas.
import { TX } from "@/lib/engine/transformer";
import type { Design, DesignResult, Response, ResponseParts } from "@/lib/domain";
import type { PlotOpts, Pt, Series } from "@/lib/plot/plot";
import { fx, SI } from "./format";

/** Winding colours, in build order. */
export const WCOL = ["--acc", "--c2", "--c3", "--c4", "--c5", "--c6"] as const;
const hz = (v: number) => SI(v, "Hz");

export function windowChart(r: DesignResult): PlotOpts {
  const L = r.b.layers, xmax = Math.max(r.b.build, r.geo.type === "EI" ? r.geo.w : r.geo.ID / 2) * 1e3;
  return {
    x: { min: 0, max: xmax, label: "distance from core (mm)" }, y: { min: 0, max: 1, label: "layer fill" }, y2: { label: "MMF (A·t)" },
    series: [{ x: r.profile.map((p) => p[0] * 1e3), y: r.profile.map((p) => p[1]), c: "--ink", axis: "y2", w: 2 }],
    under: (g, X, Y, _Y2, _f, css) => {
      L.forEach((l) => {
        g.fillStyle = css(WCOL[l.k % 6]); g.globalAlpha = 0.75;
        const h = Math.min(1, l.n / l.cap);
        g.fillRect(X(l.x0 * 1e3), Y(h), Math.max(1, X(l.x1 * 1e3) - X(l.x0 * 1e3) - 0.5), Y(0) - Y(h));
      });
      g.globalAlpha = 1;
      if (r.geo.type === "EI") {
        g.strokeStyle = css("--acc"); g.setLineDash([3, 3]); g.beginPath();
        g.moveTo(X(r.geo.w * 1e3), Y(0)); g.lineTo(X(r.geo.w * 1e3), Y(1)); g.stroke(); g.setLineDash([]);
      }
    },
  };
}

export type RespView = "tx" | "st" | "all";
export function responseChart(q: Response, parts: ResponseParts | null, view: RespView): PlotOpts {
  const cur = view === "st" && parts?.st ? parts.st : view === "all" && parts?.all ? parts.all : { mag: q.mag, ph: q.ph, fL: q.fL, fH: q.fH };
  const top = Math.max(...cur.mag.map((v, i) => (q.fr[i] >= 1000 ? v : -1e9)));
  const lvl = view === "tx" ? q.mag[q.fr.findIndex((f) => f >= 1000)] : 0;
  const extra: Series[] = view === "all" && parts?.st
    ? [{ x: q.fr, y: parts.tx.mag, c: "--c3", w: 1.3, dash: 1, name: "Transformer", unit: " dB" }, { x: q.fr, y: parts.st.mag, c: "--c6", w: 1.3, dash: 1, name: "Tube stage", unit: " dB" }]
    : [];
  const pts: Pt[] = [cur.fL, cur.fH].filter((f): f is number => !!f).map((f) => ({ x: f, y: lvl - 3, label: hz(f) }));
  return {
    x: { log: true, min: 1, max: 2e6, label: "frequency (Hz)", cname: "f", cfmt: hz },
    y: { min: -15, max: Math.max(3, Math.ceil(top + 1)), label: "dB" }, y2: { min: -180, max: 180, label: "phase (°)" },
    series: [{ x: q.fr, y: cur.ph, c: "--c2", axis: "y2", w: 1.2, dash: 1, name: "Phase", unit: "°" }, ...extra, { x: q.fr, y: cur.mag, c: "--acc", w: 2.5, name: view === "all" ? "Combined" : "Gain", unit: " dB" }],
    hl: [{ y: lvl - 3 }], cursor: true, pts,
  };
}

export function copperChart(q: Response, view: { xlog: boolean; ylog: boolean }): PlotOpts {
  const F0 = 100, F1 = 1e5, i0 = Math.max(0, q.fr.findIndex((f) => f >= F0)), i1 = q.fr.findIndex((f) => f > F1 * 1.0001), j = i1 < 0 ? q.fr.length : i1;
  const a0 = view.xlog ? i0 : 0, fr = q.fr.slice(a0, j), rp = q.rp.slice(a0, j), rs = q.rs.slice(a0, j), top = Math.max(...rp, ...rs);
  const ratio = (v: number) => fx(v, 3) + " ×";
  return {
    x: { log: view.xlog, min: view.xlog ? F0 : 0, max: F1, label: "frequency (Hz)", cname: "f", cfmt: hz },
    y: view.ylog ? { log: true, min: 1, max: Math.max(2, top * 1.2), label: "R ac / R dc" } : { min: 0.9, max: Math.max(1.2, top * 1.08), label: "R ac / R dc" },
    cursor: true,
    series: [{ x: fr, y: rp, c: "--acc", name: "Primary side", fmt: ratio }, { x: fr, y: rs, c: "--c2", name: "Load winding", fmt: ratio }],
  };
}

/** Auto H range for the linear B–H view: a round number past the knee. */
export function bhAutoRange(S: Design, r: DesignResult): number {
  const m = S.mat, hk = TX.HofB(Math.min(Math.max(r.Bpk, 0.6 * m.Js), 0.97 * m.Js), m);
  const v = Math.min(1e5, Math.max(5, 2.5 * hk)), e = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 2, 2.5, 5, 10].find((k) => k * e >= v)! * e;
}

export function bhChart(S: Design, r: DesignResult, mode: "lin" | "log", Hmax: number): PlotOpts {
  const m = S.mat, lin = mode === "lin", Hs: number[] = [];
  if (lin) for (let i = -300; i <= 300; i++) { const u = i / 300; Hs.push(Hmax * Math.sign(u) * Math.pow(Math.abs(u), 1.6)); }
  else for (let i = 0; i <= 220; i++) Hs.push(10 ** (-1 + (6 * i) / 220));
  const J = Hs.map((H) => TX.Jof(H, m)), V = Hs.map((H) => TX.MU0 * H), B = J.map((j, i) => j + V[i]);
  // the operating excursion B_dc ± B_ac traced on the curve
  const bl = r.Bdc - r.Bac, bh = r.Bpk, sw = Array.from({ length: 81 }, (_, i) => bl + ((bh - bl) * i) / 80), swH = sw.map((b) => TX.HofB(b, m));
  const pts: Pt[] = [{ x: TX.HofB(bh, m), y: bh, c: "--c5", label: fx(bh, 2) + " T" }];
  if (Math.abs(r.Bdc) > 0.01) pts.push({ x: TX.HofB(r.Bdc, m), y: r.Bdc, c: "--c2", label: "DC " + fx(r.Bdc, 2) + " T" });
  if (lin || bl > 0) pts.push({ x: TX.HofB(bl, m), y: bl, c: "--c5", label: fx(bl, 2) + " T" });
  const top = lin ? Math.max(Math.abs(TX.BofH(Hmax, m)), Math.abs(bh), Math.abs(bl)) * 1.08 : Math.max(m.Js * 1.08, bh * 1.05, 0.2);
  const swing: Series = lin ? { x: swH, y: sw, c: "--c5", w: 5 } : { x: swH.filter((h) => h > 0), y: sw.filter((_b, i) => swH[i] > 0), c: "--c5", w: 5 };
  return {
    x: lin ? { min: -Hmax, max: Hmax, label: "H (A/m)" } : { log: true, min: 0.1, max: 1e5, label: "H (A/m)" },
    y: { min: lin ? -top : 0, max: top, label: "B, J (T)" },
    series: [{ x: Hs, y: V, c: "--c6", w: 1.5 }, { x: Hs, y: J, c: "--c2", w: 2, dash: 1 }, swing, { x: Hs, y: B, c: "--acc", w: 2 }],
    pts, ...(lin ? { hl: [{ y: 0 }], vl: [{ x: 0 }] } : {}),
  };
}

export function permeabilityChart(S: Design, r: DesignResult): PlotOpts {
  const m = S.mat, top = Math.min(m.Js * 1.15, 2.6), Bs: number[] = [], ma: number[] = [], md: number[] = [];
  for (let i = 1; i <= 160; i++) {
    const b = (top * i) / 160, H = TX.HofB(b, m), dH = Math.max(H * 1e-3, 1e-4);
    Bs.push(b); ma.push(b / (TX.MU0 * H)); md.push((TX.BofH(H + dH, m) - TX.BofH(H - dH, m)) / (2 * dH * TX.MU0));
  }
  return {
    x: { min: 0, max: top, label: "B peak (T)" }, y: { log: true, label: "μ_r" },
    series: [{ x: Bs, y: ma, c: "--acc" }, { x: Bs, y: md, c: "--c2", dash: 1 }],
    pts: [{ x: Math.max(r.Bdc, 0.01), y: r.mud, c: "--c4", label: "μ_Δ " + fx(r.mud, 0) }],
  };
}

export function gapChart(S: Design, r: DesignResult): PlotOpts {
  const s = r.scan || [], lg = s.map((p) => p.lg * 1e3);
  return {
    x: { log: true, label: "total gap (mm)" }, y: { log: true, label: "L (H)" },
    y2: { min: 0, max: Math.max(S.el.Bmax * 1.15, Math.min(3, Math.max(...s.map((p) => p.Bpk)))), label: "B peak (T)" },
    series: [{ x: lg, y: s.map((p) => p.L), c: "--acc" }, { x: lg, y: s.map((p) => Math.min(p.Bpk, 3)), c: "--c2", axis: "y2", dash: 1 }],
    hl: [{ y: S.el.Bmax, axis: "y2" }], vl: [{ x: r.lg * 1e3, c: "--acc" }], pts: [{ x: r.lg * 1e3, y: r.Lm, label: fx(r.lg * 1e3, 3) + " mm" }],
  };
}
