import { useEffect, useRef } from "react";
import { api } from "./api";
import type { Draft } from "./Composer";
const url = "/me/notes/draft";
export function useDrafts(restore: (drafts: Record<string, Draft>) => void) {
  const apply = useRef(restore);
  apply.current = restore;
  const timers = useRef(new Map<string, number>());
  const changed = useRef(new Set<string>());
  const known = useRef(new Set<string>());
  const revision = useRef(0);
  const pending = useRef(new Map<string, Promise<unknown>>());
  useEffect(() => {
    let live = true;
    async function sync() {
      try {
        const rev = revision.current;
        const rows = await api<{ item: string; body: string }[]>(url);
        if (!live || rev !== revision.current) return;
        const values: Record<string, Draft> = {};
        for (const r of rows) {
          const id = r.item === "new" ? "" : r.item;
          if (!changed.current.has(id))
            values[id] = { prompt: r.body, image: "" };
        }
        for (const id of known.current)
          if (!changed.current.has(id) && !values[id])
            values[id] = { prompt: "", image: "" };
        known.current = new Set(Object.keys(values));
        apply.current(values);
      } catch {
        /* The in-memory draft stays usable while offline. */
      }
    }
    void sync();
    window.addEventListener("focus", sync);
    return () => {
      live = false;
      window.removeEventListener("focus", sync);
      timers.current.forEach(clearTimeout);
    };
  }, []);
  return (id: string, text: string) => {
    revision.current++;
    changed.current.add(id);
    clearTimeout(timers.current.get(id));
    const item = id || "new";
    const save = () => {
      timers.current.delete(id);
      const request: Promise<unknown> = (
        pending.current.get(id) || Promise.resolve()
      )
        .then(() =>
          text.trim()
            ? api(url, "POST", { item, body: text })
            : api(url + "/" + item, "DELETE"),
        )
        .then(() => {
          if (pending.current.get(id) === request && !timers.current.has(id)) {
            changed.current.delete(id);
            known.current.add(id);
            revision.current++;
          }
        })
        .catch(() => {
          window.dispatchEvent(new Event("draft-error"));
        });
      pending.current.set(id, request);
    };
    if (text.trim()) timers.current.set(id, window.setTimeout(save, 600));
    else save();
  };
}
