// Translation (legacy i18n.js): exact-text keys, then the same text with its numbers as ⟨n⟩, then pattern rules.
// The dictionary es.json is extracted from the legacy I18N.es; numbers are carried over from the English text.
import es from "./es.json";

export type Lang = "en" | "es";
const DICT: Record<string, Record<string, string>> = { es: es as Record<string, string> };

const NUM = /(?<![\p{L}_\d.])[-−+]?\d+(?:[.,]\d+)*(?:e[-+]?\d+)?(?![\p{L}\d])/gu;
function tmpl(s: string) {
  const nums: string[] = [];
  const key = s.replace(NUM, (m) => {
    nums.push(m);
    return "⟨n⟩";
  });
  return { key, nums };
}
const fill = (v: string, nums: string[]) => {
  let k = 0;
  return v.replace(/⟨n⟩/g, () => nums[k++] ?? "");
};

const UNIT = /^(?:[^A-Za-z]*|V pk|V rms|mA|mm|V|W|Hz|kHz|Ω|kΩ|A|T|°C|dB|pF|nF|kg|A\/mm²|mA\/V|W\/kg|cm²|cm³|ms|mH|H|kH|A·t)$/;
type Rule = [RegExp, (m: RegExpExecArray, look: (s: string) => string | null) => string | null];
const RULES: Record<string, Rule[]> = {
  es: [
    [/^Sort by (.+)$/, (m, l) => "Ordenar por " + (l(m[1]) ?? m[1])],
    [/^Highlight the inputs for (.+)$/, (m, l) => "Resaltar las entradas de «" + (l(m[1]) ?? m[1]) + "»"],
    [/^(.+) (max|min|step)$/, (m, l) => {
      const b = l(m[1]);
      return b == null ? null : b + " " + ({ max: "máx", min: "mín", step: "paso" } as Record<string, string>)[m[2]];
    }],
    [/^(.+) \((pentode|beam|triode)\)$/, (m) => m[1] + " (" + ({ pentode: "pentodo", beam: "tetrodo de haz", triode: "triodo" } as Record<string, string>)[m[2]] + ")"],
    [/^(.+?) \(([^()]{1,14})\)$/, (m, l) => {
      if (!UNIT.test(m[2])) return null;
      const b = l(m[1]);
      return b == null ? null : b + " (" + m[2] + ")";
    }],
    [/^(.+?): (J_s .+)$/, (m, l) => {
      const r = l(m[2]);
      return r == null ? null : (l(m[1]) ?? m[1]) + ": " + r;
    }],
  ],
};

export function lookup(lang: Lang, core: string, depth = 0): string | null {
  const d = DICT[lang];
  if (!d || !core) return null;
  if (d[core] != null) return d[core];
  if (/\d/.test(core)) {
    const t = tmpl(core);
    if (d[t.key] != null) return fill(d[t.key], t.nums);
  }
  if (depth > 3) return null;
  for (const [re, fn] of RULES[lang] || []) {
    const m = re.exec(core);
    if (m) {
      const v = fn(m, (s) => lookup(lang, s, depth + 1));
      if (v != null) return v;
    }
  }
  return null;
}

/** Translate a whole string; untranslated text comes back unchanged. Surrounding whitespace is kept. */
export function translate(lang: Lang, s: string): string {
  if (lang === "en" || s == null) return s;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(s))!;
  const v = lookup(lang, m[2].replace(/\s+/g, " "));
  return v != null ? m[1] + v + m[3] : s;
}

export const translator = (lang: Lang) => (s: string) => translate(lang, s);
