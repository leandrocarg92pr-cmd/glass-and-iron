"use client";
// Footer: credit, licence and About (keep them, see CLAUDE.md).
import { useState } from "react";
import { T } from "../text";
import { AboutDialog } from "./about-dialog";

const link = "text-ink underline decoration-rule underline-offset-4 transition-colors hover:decoration-acc focus-visible:decoration-acc";

export function Footer() {
  const [about, setAbout] = useState(false);
  return (
    <footer className="border-t border-rule bg-panel px-page py-8 text-sm text-mute">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <p>
          <span className="font-semibold text-ink"><T>Glass &amp; Iron</T></span>
          <span aria-hidden> · </span>
          <T>Tube amp magnetics workstation</T>
        </p>
        <button type="button" className={link} aria-haspopup="dialog" onClick={() => setAbout(true)}><T>About</T></button>
      </div>
      <p className="mt-3 text-xs leading-relaxed">
        <span className="text-ink">Leandro Cargnelutti</span>
        <span aria-hidden> · </span>
        <a className={link} href="mailto:leandrocarg92pr@gmail.com">leandrocarg92pr@gmail.com</a>
        <br />
        <T>© 2026 · free for non-commercial use, no derivatives</T>
        <span aria-hidden> · </span>
        <a className={link} href="https://creativecommons.org/licenses/by-nc-nd/4.0/" target="_blank" rel="noopener license">CC BY-NC-ND 4.0</a>
      </p>
      <AboutDialog open={about} onOpenChange={setAbout} />
    </footer>
  );
}
