import { T } from "./T";
import { Disclose } from "./Disclose";

/** On a phone, secondary details wait behind a button; from tablet width upwards they are always shown.
    Hidden form fields are still submitted. */
export function More({ label = "More details", children, className = "" }: { label?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`more ${className}`}>
      <Disclose className="more-label" label={<T s={label} />} />
      <div className="more-body">{children}</div>
    </div>
  );
}
