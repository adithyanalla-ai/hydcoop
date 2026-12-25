"use client";
/** A failed request is shown as a failure. No other figures are put in its place. */
export default function Error({ reset }: { reset: () => void }) {
  return <div role="alert" className="card space-y-3"><h1 className="text-xl font-bold">The dashboard could not be loaded</h1>
    <p>The database did not answer, so no figures are shown.</p><button className="btn" onClick={reset}>Try again</button></div>;
}
