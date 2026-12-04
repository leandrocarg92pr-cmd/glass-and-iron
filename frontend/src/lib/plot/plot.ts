// Canvas line plots (legacy ui.js plot): linear or log axes, an optional right axis, guide lines, marked points,
// and a cursor read-out. Colours are CSS variable names ('--acc'), resolved on the canvas so themes apply.
import { segs } from "@/lib/view/subs";

export interface Axis { min?: number; max?: number; log?: boolean; label?: string; cname?: string; cfmt?: (v: number) => string }
export interface Series { x: number[]; y: number[]; c: string; w?: number; dash?: boolean | number; axis?: "y2"; name?: string; unit?: string; fmt?: (v: number) => string }
export interface Pt { x: number; y: number; c?: string; label?: string; axis?: "y2" }
interface Guide { x?: number; y?: number; c?: string; axis?: "y2" }
type Map1 = (v: number) => number;
interface Frame { x0: number; x1: number; y0: number; y1: number }
export interface PlotOpts {
  x: Axis; y: Axis; y2?: Axis;
  series: Series[]; pts?: Pt[]; hl?: Guide[]; vl?: Guide[]; cursor?: boolean;
  under?: (g: CanvasRenderingContext2D, X: Map1, Y: Map1, Y2: Map1 | null, f: Frame, css: (name: string) => string) => void;
}
export interface PlotEnv { tr: (s: string) => string; subs: boolean; cursorX: number | null }

const tickFmt = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return +(v / 1e6).toPrecision(3) + "M";
  if (a >= 1e3) return +(v / 1e3).toPrecision(3) + "k";
  if (a > 0 && a < 1e-2) return v.toExponential(0);
  return String(+v.toPrecision(3));
};
function ticks(lo: number, hi: number, log?: boolean) {
  if (log) {
    const t: number[] = [];
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
      const v = 10 ** e;
      if (v >= lo * 0.999 && v <= hi * 1.001) t.push(v);
    }
    return t;
  }
  const span = hi - lo, mag = 10 ** Math.floor(Math.log10(span / 5)), st = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= 6) || span / 5;
  const t: number[] = [];
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9 * st; v += st) t.push(+v.toPrecision(12));
  return t;
}

const fontPx = (f: string) => { const m = /(\d+(?:\.\d+)?)px/.exec(f); return m ? +m[1] : 12; };
const subFont = (f: string) => f.replace(/(\d+(?:\.\d+)?)px/, (_a, n) => (+n * 0.72).toFixed(1) + "px");
function measure(g: CanvasRenderingContext2D, t: string, on: boolean) {
  if (!on || t.indexOf("_") < 0) return g.measureText(t).width;
  const f0 = g.font, fs = subFont(f0);
  return segs(t).reduce((a, [s, sub]) => { g.font = sub ? fs : f0; const w = g.measureText(s).width; g.font = f0; return a + w; }, 0);
}
function text(g: CanvasRenderingContext2D, t: string, x: number, y: number, on: boolean) {
  if (!on || t.indexOf("_") < 0) return g.fillText(t, x, y);
  const ps = segs(t); if (!ps.some((p) => p[1])) return g.fillText(t, x, y);
  const W = measure(g, t, on), al = g.textAlign, f0 = g.font, fs = subFont(f0), dy = fontPx(f0) * 0.3;
  let x0 = al === "center" ? x - W / 2 : al === "right" || al === "end" ? x - W : x;
  g.save(); g.textAlign = "left";
  ps.forEach(([s, sub]) => { g.font = sub ? fs : f0; g.fillText(s, x0, sub ? y + dy : y); x0 += g.measureText(s).width; });
  g.restore();
}

// Colours resolve through one hidden probe element: the palette uses light-dark(), which only a computed colour
// resolves. Cached per theme (the <html> data-theme that the page sets), so a redraw does no style recalculation.
let pal: { key: string; memo: Record<string, string>; probe: HTMLElement; font: string } | null = null;
function palette() {
  const key = document.documentElement.dataset.theme ?? "";
  if (!pal || pal.key !== key || !pal.probe.isConnected) {
    const probe = pal?.probe.isConnected ? pal.probe : document.body.appendChild(Object.assign(document.createElement("i"), { hidden: true }));
    pal = { key, memo: {}, probe, font: getComputedStyle(document.body).fontFamily || "sans-serif" };
  }
  const { memo, probe } = pal;
  const css = (n: string) => (memo[n] ??= (probe.style.color = n.startsWith("--") ? `var(${n})` : n, getComputedStyle(probe).color || "#888"));
  return { css, font: pal.font };
}

export function plot(cv: HTMLCanvasElement, o: PlotOpts, env: PlotEnv) {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1, cw = Math.round(W * dpr), ch = Math.round(H * dpr);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } // resizing clears and reallocates
  const g = cv.getContext("2d"); if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const { css, font } = palette();
  const narrow = W < 420, ink = css("--ink"), mute = css("--mute"), rule = css("--rule");
  const pad = { l: narrow ? 46 : 58, r: o.y2 ? (narrow ? 46 : 58) : 12, t: 10, b: 40 };
  const x0 = pad.l, x1 = W - pad.r, y0 = H - pad.b, y1 = pad.t;
  const rng = (axis: Axis, sel: (s: Series) => boolean): [number, number] => {
    let lo = axis.min, hi = axis.max;
    if (lo == null || hi == null) {
      let a = Infinity, b = -Infinity;
      o.series.filter(sel).forEach((s) => (axis === o.x ? s.x : s.y).forEach((v) => { if (isFinite(v) && (!axis.log || v > 0)) { a = Math.min(a, v); b = Math.max(b, v); } }));
      if (!isFinite(a)) { a = axis.log ? 1 : 0; b = axis.log ? 10 : 1; }
      if (a === b) { b = a + (Math.abs(a) || 1) * 0.5; a = a - (Math.abs(a) || 1) * 0.5; if (axis.log && a <= 0) a = b / 10; }
      if (!axis.log) { const p = (b - a) * 0.06; if (lo == null) a -= p; if (hi == null) b += p; }
      if (lo == null) lo = a; if (hi == null) hi = b;
    }
    return [lo, hi];
  };
  const map = (axis: Axis, lo: number, hi: number, p0: number, p1: number): Map1 => axis.log
    ? (v) => p0 + (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * (p1 - p0)
    : (v) => p0 + (v - lo) / (hi - lo) * (p1 - p0);
  const [xl, xh] = rng(o.x, () => true), [yl, yh] = rng(o.y, (s) => s.axis !== "y2");
  const X = map(o.x, xl, xh, x0, x1), Y = map(o.y, yl, yh, y0, y1);
  let Y2: Map1 | null = null, y2l = 0, y2h = 1;
  if (o.y2) { [y2l, y2h] = rng(o.y2, (s) => s.axis === "y2"); Y2 = map(o.y2, y2l, y2h, y0, y1); }
  const YY = (a?: "y2") => (a === "y2" && Y2 ? Y2 : Y);
  g.font = `12px ${font}`; g.lineWidth = 1;
  g.strokeStyle = rule; g.fillStyle = mute;
  ticks(xl, xh, o.x.log).forEach((v) => { const p = X(v); g.beginPath(); g.moveTo(p, y0); g.lineTo(p, y1); g.stroke(); g.textAlign = "center"; g.fillText(tickFmt(v), p, y0 + 15); });
  ticks(yl, yh, o.y.log).forEach((v) => { const p = Y(v); g.beginPath(); g.moveTo(x0, p); g.lineTo(x1, p); g.stroke(); g.textAlign = "right"; g.fillText(tickFmt(v), x0 - 6, p + 4); });
  if (o.y2 && Y2) ticks(y2l, y2h, o.y2.log).forEach((v) => { g.textAlign = "left"; g.fillText(tickFmt(v), x1 + 6, Y2!(v) + 4); });
  g.textAlign = "center"; text(g, env.tr(o.x.label || ""), (x0 + x1) / 2, H - 6, env.subs);
  g.save(); g.translate(12, (y0 + y1) / 2); g.rotate(-Math.PI / 2); text(g, env.tr(o.y.label || ""), 0, 0, env.subs); g.restore();
  if (o.y2) { g.save(); g.translate(W - 8, (y0 + y1) / 2); g.rotate(Math.PI / 2); text(g, env.tr(o.y2.label || ""), 0, 0, env.subs); g.restore(); }
  g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip();
  if (o.under) o.under(g, X, Y, Y2, { x0, x1, y0, y1 }, css);
  const dashed = (fn: () => void, c?: string) => { g.strokeStyle = css(c || "--mute"); g.setLineDash([4, 4]); g.beginPath(); fn(); g.stroke(); g.setLineDash([]); };
  (o.hl || []).forEach((h) => { const yy = YY(h.axis)(h.y!); dashed(() => { g.moveTo(x0, yy); g.lineTo(x1, yy); }, h.c); });
  (o.vl || []).filter((h) => !(o.x.log && h.x! <= 0)).forEach((h) => { const xx = X(h.x!); dashed(() => { g.moveTo(xx, y0); g.lineTo(xx, y1); }, h.c); });
  o.series.forEach((s) => {
    const F = YY(s.axis), ylog = (s.axis === "y2" ? o.y2! : o.y).log;
    g.strokeStyle = css(s.c); g.lineWidth = s.w || 2; g.setLineDash(s.dash ? [6, 4] : []);
    g.beginPath(); let pen = false;
    s.x.forEach((xv, i) => {
      const yv = s.y[i];
      if (!isFinite(xv) || !isFinite(yv) || (o.x.log && xv <= 0) || (ylog && yv <= 0)) { pen = false; return; }
      const px = X(xv), py = F(yv); if (pen) g.lineTo(px, py); else g.moveTo(px, py); pen = true;
    });
    g.stroke(); g.setLineDash([]);
  });
  const ptsOk = (p: Pt) => isFinite(p.x) && isFinite(p.y) && !(o.x.log && p.x <= 0);
  (o.pts || []).filter(ptsOk).forEach((p) => { g.fillStyle = css(p.c || "--acc"); g.beginPath(); g.arc(X(p.x), YY(p.axis)(p.y), 4.5, 0, 7); g.fill(); });
  g.restore();
  (o.pts || []).filter((p) => p.label && ptsOk(p)).forEach((p) => {
    const px = X(p.x), py = YY(p.axis)(p.y); g.font = `500 12px ${font}`; const tw = measure(g, p.label!, env.subs);
    let lx = px + 8, ly = py - 8; if (lx + tw > x1) lx = px - 8 - tw; if (ly < y1 + 12) ly = py + 18;
    g.fillStyle = css("--panel"); g.fillRect(lx - 3, ly - 12, tw + 6, 16); g.fillStyle = ink; g.textAlign = "left"; text(g, p.label!, lx, ly, env.subs);
  });
  const cx = env.cursorX;
  if (o.cursor && cx != null && cx >= x0 && cx <= x1) {
    const u = (cx - x0) / (x1 - x0), xv = o.x.log ? Math.pow(10, Math.log10(xl) + u * (Math.log10(xh) - Math.log10(xl))) : xl + u * (xh - xl);
    g.strokeStyle = ink; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(cx, y1); g.lineTo(cx, y0); g.stroke(); g.setLineDash([]);
    const lines = [env.tr(o.x.cname || "x") + " = " + (o.x.cfmt ? o.x.cfmt(xv) : tickFmt(xv))];
    o.series.forEach((s) => {
      if (!s.name) return; const i = s.x.findIndex((v) => v >= xv); if (i <= 0) return;
      const t = (xv - s.x[i - 1]) / (s.x[i] - s.x[i - 1]), yv = s.y[i - 1] + t * (s.y[i] - s.y[i - 1]); if (!isFinite(yv)) return;
      g.fillStyle = css(s.c); g.beginPath(); g.arc(cx, YY(s.axis)(yv), 4, 0, 7); g.fill();
      lines.push(env.tr(s.name) + ": " + (s.fmt ? s.fmt(yv) : +yv.toPrecision(4) + (s.unit || "")));
    });
    g.font = `12px ${font}`;
    const wmax = Math.max(...lines.map((l) => measure(g, l, env.subs))) + 14, hh = lines.length * 16 + 8;
    let bx = cx + 10; const by = y1 + 6; if (bx + wmax > x1) bx = cx - 10 - wmax;
    g.fillStyle = css("--panel"); g.strokeStyle = rule; g.fillRect(bx, by, wmax, hh); g.strokeRect(bx, by, wmax, hh);
    g.textAlign = "left"; lines.forEach((l, k) => { g.fillStyle = k ? mute : ink; text(g, l, bx + 7, by + 18 + 16 * k, env.subs); });
  }
}
