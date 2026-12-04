"use client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ABOUT_HTML, ABOUT_HTML_ES } from "@/lib/domain/about";
import { useSession } from "@/lib/store/session";
import { T } from "../text";

/** Author, licence and credits. The text is the app's own, verbatim from the legacy About box. */
export function AboutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const lang = useSession((s) => s.settings.lang);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle><T>About Glass &amp; Iron</T></DialogTitle></DialogHeader>
        <div
          className="text-sm [&_a]:text-acct [&_a]:underline [&_h3]:mt-4 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:my-1.5"
          dangerouslySetInnerHTML={{ __html: lang === "es" ? ABOUT_HTML_ES : ABOUT_HTML }}
        />
      </DialogContent>
    </Dialog>
  );
}
