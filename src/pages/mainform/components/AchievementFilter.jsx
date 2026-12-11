import { useRef, useState } from "react";
import { Search, X } from "lucide-react";

export default function AchievementFilter({ rows, selected, loading, onApply }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const matches = rows.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase()));
  function open() {
    setDraft(selected ? String(selected.id) : "");
    setQuery("");
    dialog.current.showModal();
  }
  return <>
    <div role="group" aria-label="Name of achievement">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">Name of achievement</span>
        {!!rows.length && <button type="button" onClick={open} aria-haspopup="dialog"
          className="px-2 py-1 text-sm font-semibold text-accent">View All</button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {rows.slice(0, 6).map(row => <button key={row.id} type="button"
          aria-pressed={selected?.id === row.id}
          className={`rounded-full border px-3 py-2 text-sm ${selected?.id === row.id ? "border-accent bg-accent text-white" : "border-border"}`}
          onClick={() => onApply(String(row.id))}>{row.name}</button>)}
        {selected && !rows.slice(0, 6).some(row => row.id === selected.id) &&
          <span className="rounded-full bg-accent px-3 py-2 text-sm text-white">{selected.name}</span>}
        {!rows.length && <p role="status">{loading ? "Loading achievements…" : "No achievements available"}</p>}
      </div>
    </div>
    <dialog ref={dialog} aria-labelledby="achievement-filter-title"
      className="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,400px)] rounded-2xl bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50">
      <div className="flex max-h-[85dvh] flex-col gap-3 p-4">
        <header className="flex items-center justify-between">
          <h2 id="achievement-filter-title" className="font-bold">Filter achievements</h2>
          <button type="button" aria-label="Close filter" onClick={() => dialog.current.close()} className="p-2"><X size={18}/></button>
        </header>
        <label className="flex items-center gap-2 rounded-full border border-border px-3 py-2">
          <Search size={16} aria-hidden="true" />
          <input type="search" aria-label="Search achievements" placeholder="Search achievements" value={query}
            onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm" />
        </label>
        <div className="flex min-h-0 flex-wrap gap-2 overflow-y-auto py-1">
          {matches.map(row => {
            const id = String(row.id);
            return <button type="button" key={id} aria-pressed={draft === id} onClick={() => setDraft(id)}
              className={`rounded-full border px-3 py-2 text-sm ${draft === id ? "border-accent bg-accent text-white" : "border-border"}`}>{row.name}</button>;
          })}
          {!matches.length && <p role="status" className="text-sm">No matching achievements</p>}
        </div>
        <button type="button" disabled={!rows.some(row => String(row.id) === draft)}
          className="rounded-xl bg-accent py-2 font-bold text-white disabled:opacity-50"
          onClick={() => { onApply(draft); dialog.current.close(); }}>Apply</button>
      </div>
    </dialog>
  </>;
}
