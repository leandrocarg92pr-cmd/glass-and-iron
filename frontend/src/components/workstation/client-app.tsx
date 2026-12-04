"use client";
// The workstation reads localStorage when its store is created, so it renders on the client only.
import dynamic from "next/dynamic";

const Workstation = dynamic(() => import("./workstation"), { ssr: false, loading: () => <p className="p-8 text-mute">Loading…</p> });

export default function ClientApp() {
  return <Workstation />;
}
