import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { getState, setState, deleteState } from '@/platform/secureStore';
import { emptySafety, encodeSafety, readSafety, safetyKey, type SafetyProgress } from './safetyProgress';

// The guides also work before a wallet exists. Serialize updates across
// both routes so a fast navigation cannot undo the previous check mark.
let pending = Promise.resolve();
export function useSafety() {
  const [data, setData] = useState(emptySafety);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = useRef(data);
  const writable = useRef(false);
  const revision = useRef(0);
  useFocusEffect(useCallback(() => {
    const token = ++revision.current;
    setReady(false);
    writable.current = false;
    void pending.then(() => getState(safetyKey)).then(readSafety).then(saved => {
      if (token !== revision.current) return;
      writable.current = true;
      current.current = saved;
      setData(saved);
      setFailed(false);
    }).catch(() => { if (token === revision.current) setFailed(true); })
      .finally(() => { if (token === revision.current) setReady(true); });
    return () => { revision.current++; };
  }, []));
  function update(patch: Partial<SafetyProgress>) {
    if (!ready) return;
    const next = { ...current.current, ...patch };
    current.current = next;
    setData(next);
    // Never overwrite progress we could not read. The guide still works offline.
    if (!writable.current) return;
    const token = ++revision.current;
    pending = pending.then(async () => {
      const raw = encodeSafety(next);
      if (raw === null) await deleteState(safetyKey);
      else await setState(safetyKey, raw);
      if (token === revision.current) setFailed(false);
    }).catch(() => { if (token === revision.current) setFailed(true); });
  }
  return { data, ready, failed, update };
}
