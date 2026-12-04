"use client";
// A canvas plot. It redraws when its options, the size, the theme, the language or the pointer change.
import { useCallback, useEffect, useRef } from "react";
import { plot, type PlotOpts } from "@/lib/plot/plot";
import { useSession } from "@/lib/store/session";
import { cn } from "@/lib/utils";
import { T, useSubs, useT } from "../text";

export function Chart({ opts, label, tall }: { opts: PlotOpts; label: string; tall?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), cursorX = useRef<number | null>(null);
  const t = useT(), subs = useSubs(), theme = useSession((s) => s.settings.theme);

  const draw = useCallback(() => {
    const cv = ref.current;
    if (!cv) return;
    try {
      plot(cv, opts, { tr: t, subs, cursorX: cursorX.current });
    } catch (e) {
      console.error(e);
    }
  }, [opts, t, subs]);
  const latest = useRef(draw);

  // redraw when the options, language, subscripts or theme setting change
  useEffect(() => {
    latest.current = draw;
    draw();
  }, [draw, theme]);
  // and on resize or a system theme change, with listeners set up once
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const redraw = () => latest.current();
    const ro = new ResizeObserver(redraw), mq = matchMedia("(prefers-color-scheme: dark)");
    ro.observe(cv);
    mq.addEventListener("change", redraw);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", redraw);
    };
  }, []);

  const point = (x: number | null) => {
    cursorX.current = x;
    if (opts.cursor) draw();
  };
  return (
    <div className={tall ? "relative h-80" : "relative h-70 max-sm:h-60"}>
      <canvas
        ref={ref}
        role="img"
        aria-label={t(label)}
        className="absolute inset-0 size-full touch-pan-y"
        onPointerMove={(e) => point(e.nativeEvent.offsetX)}
        onPointerDown={(e) => point(e.nativeEvent.offsetX)}
        onPointerLeave={() => point(null)}
      />
    </div>
  );
}

type LegendItem = readonly [cssVar: string, label: string, dim?: boolean];

export function Legend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-mute">
      {items.map(([c, label, dim], i) => (
        <li key={i}>
          <i aria-hidden className={cn("mr-1.5 inline-block h-[3px] w-3.5 rounded-sm align-middle", dim && "opacity-60")} style={{ background: `var(${c})` }} />
          <T>{label}</T>
        </li>
      ))}
    </ul>
  );
}
