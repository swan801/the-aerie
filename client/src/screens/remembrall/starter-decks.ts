import { useState } from 'react';

const KEY = 'aerie.study.hide-starter-decks';

export function isStarterDeck({ slug }: { slug: string }): boolean {
  return slug === 'family-verses' || slug === 'catechism';
}

export function useStarterDeckVisibility() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'true';
    } catch {
      return false;
    }
  });

  function toggle() {
    const next = !hidden;
    setHidden(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // The setting still works for this visit when browser storage is unavailable.
    }
  }

  return { hidden, toggle };
}
