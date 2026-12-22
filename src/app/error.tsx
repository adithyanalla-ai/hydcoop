"use client";
export default function Error({ reset }: { reset: () => void }) {
  return <main id="main" className="wrap grid min-h-[60vh] place-content-center gap-3 text-center"><h1 className="text-2xl font-bold">Something went wrong. Please try again.</h1><button className="btn" onClick={reset}>Try again</button></main>;
}
