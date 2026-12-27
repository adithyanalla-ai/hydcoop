import { T } from "@/components/T";
export function SearchBar({ q, c, categories }: { q: string; c?: string; categories?: string[] }) {
  return (
    <form method="get" role="search" className="mb-5 flex flex-col gap-2 sm:flex-row">
      <input className="input" type="search" name="q" defaultValue={q} aria-label="Search" placeholder="Search" />
      {categories && <select name="c" defaultValue={c} aria-label="Category" className="input sm:max-w-xs"><option value=""><T s="All categories" /></option>{categories.map((x) => <option key={x}>{x}</option>)}</select>}
      <button className="btn"><T s="Search" /></button>
    </form>
  );
}
