import { useCallback, useEffect, useState } from 'react';
import { seasons, DEFAULT_SEASON } from '../data/seasons.js';

const KEY = 'ss-season';
const valid = (v) => seasons.some((s) => s.id === v);

export default function useSeason() {
  const [season, setSeasonState] = useState(() => {
    const cur = document.documentElement.dataset.theme;
    return valid(cur) ? cur : DEFAULT_SEASON;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = season;
  }, [season]);

  const setSeason = useCallback((id) => {
    if (!valid(id)) return;
    setSeasonState(id);
    try { localStorage.setItem(KEY, id); } catch { /* private mode: ignore */ }
  }, []);

  return [season, setSeason];
}
