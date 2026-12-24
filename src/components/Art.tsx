import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ART, type ArtName } from "@/lib/assets";

/** A supplied illustration. Decorative unless `alt` is given. `size` is the largest width it is shown at. */
export function Art({ name, size, alt = "", className = "", priority }: { name: ArtName; size: number; alt?: string; className?: string; priority?: boolean }) {
  return <Image src={ART[name]} alt={alt} width={size} height={size} priority={priority} className={`shrink-0 ${className}`} />;
}
/** Large destination card: illustration, title, one line of explanation. */
export function ServiceCard({ art, title, text, href }: { art: ArtName; title: string; text: string; href: string }) {
  return (
    <Link href={href} className="card art-card group flex h-full flex-col items-center text-center">
      <Art name={art} size={112} className="art size-20 sm:size-28" />
      <h3 className="mt-2 font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted">{text}</p>
      <ArrowRight size={18} aria-hidden className="mt-auto pt-1 text-society transition group-hover:translate-x-1" />
    </Link>
  );
}
/** Compact row used for member shortcuts. */
export function ShortcutCard({ art, title, href }: { art: ArtName; title: string; href: string }) {
  return (
    <Link href={href} className="card art-card flex h-full items-center gap-2 !p-2.5 sm:gap-3 sm:!p-3">
      <Art name={art} size={56} className="art size-10 sm:size-14" />
      <span className="min-w-0 text-sm font-semibold leading-snug sm:text-base">{title}</span>
    </Link>
  );
}
