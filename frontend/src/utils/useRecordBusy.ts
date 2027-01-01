import { useState } from 'react';

export function useRecordBusy() {
  const [counts, setCounts] = useState(() => new Map<string, number>());

  function change(id: string, delta: 1 | -1) {
    setCounts(previous => {
      const next = new Map(previous);
      const count = (previous.get(id) ?? 0) + delta;
      if (count > 0) next.set(id, count);
      else next.delete(id);
      return next;
    });
  }

  return {
    isBusy: (id: string) => counts.has(id),
    beginWrite: (id: string) => change(id, 1),
    endWrite: (id: string) => change(id, -1),
  };
}
