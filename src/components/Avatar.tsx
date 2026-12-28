"use client";
import { useEffect, useRef, useState } from "react";
import { initials } from "@/lib/rules";

/** A member or nominee photograph. With no photograph, or one that cannot be opened, the initials are shown. */
export function Avatar({ name, src, className = "size-14 text-lg" }: { name: string; src?: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string>();
  // An image that failed before the page became interactive raises no error event, so it is checked once.
  useEffect(() => { const i = ref.current; if (i?.complete && !i.naturalWidth) setFailed(src); }, [src]);
  return src && failed !== src
    // eslint-disable-next-line @next/next/no-img-element -- private files must not pass through the public image optimiser
    ? <img ref={ref} src={src} alt={name} onError={() => setFailed(src)} className={`${className} shrink-0 rounded-2xl object-cover`} />
    : <span role="img" aria-label={name} data-testid="initials" className={`${className} grid shrink-0 place-items-center rounded-2xl border border-line bg-pale font-bold text-navy`}>{initials(name)}</span>;
}
