"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

/** A "show more" button. The stylesheet reveals what follows it (on phones only) while it is expanded. */
export function Disclose({ label, className }: { label: React.ReactNode; className: string }) {
  const [open, setOpen] = useState(false);
  return <button type="button" className={className} aria-expanded={open} onClick={() => setOpen(!open)}>{label}<ChevronDown size={16} aria-hidden className={open ? "rotate-180" : ""} /></button>;
}
