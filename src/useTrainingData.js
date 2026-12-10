import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { normalizeData } from "./training";
import { attendanceData, withHistory } from "./workoutHistory.js";
import { mergeSnapshots, snapshotPatch } from "./snapshotMerge.js";

const normalize = (data, defaults) => {
  const state = attendanceData(normalizeData(data, defaults));
  return withHistory(state, state.workouts);
};

const cacheKey = id => `pakiernia.v2.${id || "local"}`;
const recoveryKey = id => `pakiernia.sync-recovery.${id}`;
function readCache(id) {
  try { return JSON.parse(localStorage.getItem(cacheKey(id)) || "null"); } catch { return null; }
}
export function useTrainingData(defaults) {
  const [data, setData] = useState(() => normalize(!supabase ? readCache(null)?.data : {}, defaults));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [ready, setReady] = useState(!supabase);
  const [status, setStatus] = useState(supabase ? "Łączenie…" : "Zapis na tym urządzeniu");
  const [retry, setRetry] = useState(0);
  const [syncConflict, setSyncConflict] = useState(null);
  const owner = useRef(null), generation = useRef(0), dirty = useRef(false);
  const hydrated = useRef(!supabase);
  const latest = useRef(data), revision = useRef(0), queue = useRef(Promise.resolve());
  const base = useRef(null), serverRevision = useRef(null), conflict = useRef(null);
  const guarded = typeof supabase?.rpc === "function";
  const updateData = useCallback(transform => {
    if (!hydrated.current) return false;
    const next = transform(latest.current);
    if (next === latest.current) return true;
    try {
      localStorage.setItem(cacheKey(owner.current), JSON.stringify({ data: next, pending: true,
        ...(guarded ? { base: base.current, serverRevision: serverRevision.current, conflict: conflict.current } : {}) }));
      setStatus(supabase ? "Zapisano lokalnie · oczekuje na synchronizację" : "Zapis na tym urządzeniu");
    }
    catch { setStatus("Brak miejsca na zapis lokalny. Zmiany nie zostały zapisane."); return false; }
    dirty.current = true; revision.current++;
    latest.current = next;
    setData(next);
    return true;
  }, [guarded]);
  const update = useCallback((key, value) => updateData(current => ({ ...current,
    [key]: typeof value === "function" ? value(current[key]) : value })), [updateData]);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    let request;
    const accept = async session => {
      const id = session?.user?.id || null;
      if (!alive || (owner.current === id && id && request)) return;
      owner.current = id; const token = ++generation.current;
      hydrated.current = false;
      base.current = null; serverRevision.current = null; conflict.current = null; setSyncConflict(null);
      dirty.current = false; setReady(false); setLoading(Boolean(id)); setUser(session?.user || null);
      setData(normalize({}, defaults));
      if (!id) { setLoading(false); return; }
      setStatus("Wczytywanie danych…");
      request = true;
      const cached = readCache(id);
      try {
        const { data: row, error } = await supabase.from("user_data").select(guarded ? "data,revision" : "data").eq("user_id", id).maybeSingle().abortSignal(AbortSignal.timeout(10000));
        if (error) throw error;
        if (!alive || token !== generation.current) return;
        const remote = normalize(row?.data || {}, defaults);
        let saved = normalize(cached?.pending ? cached.data : row?.data || {}, defaults);
        if (guarded) {
          base.current = remote;
          serverRevision.current = row?.revision ?? 0;
          if (cached?.pending) {
            const origin = cached.conflict ? cached.conflict.oldBase : cached.base;
            const result = origin ? mergeSnapshots(origin, saved, remote)
              : { data: saved, conflicts: row ? ["Zapis ze starszej wersji"] : [] };
            if (result.conflicts.length) {
              conflict.current = { remote, revision: serverRevision.current, paths: result.conflicts, oldBase: origin };
              setSyncConflict(result.conflicts);
            } else saved = withHistory(result.data, result.data.workouts);
          }
          try { localStorage.setItem(cacheKey(id), JSON.stringify({ data: saved, pending: Boolean(cached?.pending),
            base: base.current, serverRevision: serverRevision.current, conflict: conflict.current })); } catch { /* The in-memory remote copy is still readable. */ }
        }
        latest.current = saved; setData(saved); dirty.current = Boolean(cached?.pending);
        hydrated.current = true;
        setReady(true); setStatus(conflict.current ? "Konflikt synchronizacji · wybierz wersję" : dirty.current ? "Oczekuje na synchronizację" : "Zsynchronizowano");
      } catch {
        if (alive && token === generation.current && guarded && cached?.data && cached.base != null) {
          const saved = normalize(cached.data, defaults);
          base.current = cached.base; serverRevision.current = cached.serverRevision; conflict.current = cached.conflict || null;
          setSyncConflict(conflict.current?.paths || null);
          latest.current = saved; setData(saved); dirty.current = Boolean(cached.pending);
          hydrated.current = true; setReady(true); setStatus("Dane z urządzenia · synchronizacja oczekuje");
        } else if (alive && token === generation.current) setStatus("Nie udało się wczytać danych. Spróbuj ponownie.");
      } finally { if (alive && token === generation.current) setLoading(false); }
    };
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) { if (alive) { setStatus("Nie udało się sprawdzić sesji."); setLoading(false); } return; }
      accept(data.session);
    }).catch(() => { if (alive) { setStatus("Nie udało się sprawdzić sesji."); setLoading(false); } });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Never await another Supabase operation inside the auth callback.
      if (event === "TOKEN_REFRESHED") return;
      setTimeout(() => { if (alive) accept(session); }, 0);
    });
    return () => { alive = false; generation.current++; listener.subscription.unsubscribe(); };
  }, [defaults, retry, guarded]);
  const flush = useCallback(() => {
    const id = owner.current, token = generation.current;
    if (!hydrated.current || !supabase || !id || !dirty.current || conflict.current) return queue.current;
    setStatus("Zapisywanie…");
    queue.current = queue.current.catch(() => {}).then(async () => {
      if (!hydrated.current || token !== generation.current || id !== owner.current) return;
      if (!dirty.current || conflict.current) return;
      const rev = revision.current, snapshot = latest.current;
      if (guarded) {
        try {
          const before = base.current;
          const patch = snapshotPatch(Number(serverRevision.current) === 0 ? {} : before, snapshot);
          const { data: response, error } = await supabase.rpc("pakiernia_save", {
            expected_revision: serverRevision.current, changed: patch.set, removed: patch.remove,
          }).abortSignal(AbortSignal.timeout(10000));
          if (error) throw error;
          if (token !== generation.current) return;
          const remote = response.ok ? snapshot : normalize(response.data || {}, defaults);
          const rebased = mergeSnapshots(response.ok ? snapshot : before, latest.current, remote);
          if (rebased.conflicts.length) {
            conflict.current = { remote, revision: response.revision, paths: rebased.conflicts, oldBase: before };
            setSyncConflict(rebased.conflicts);
          } else {
            base.current = remote; serverRevision.current = response.revision;
            latest.current = withHistory(rebased.data, rebased.data.workouts); setData(latest.current);
          }
          dirty.current = Boolean(conflict.current || !response.ok || revision.current !== rev);
          try { localStorage.setItem(cacheKey(id), JSON.stringify({ data: latest.current, pending: dirty.current,
            base: base.current, serverRevision: serverRevision.current, conflict: conflict.current })); } catch { /* Preserve the previous local cache if storage is unavailable. */ }
          setStatus(conflict.current ? "Konflikt synchronizacji · wybierz wersję"
            : dirty.current ? "Zapisano lokalnie · oczekuje na synchronizację" : "Zsynchronizowano");
          return;
        } catch (error) {
          if (token === generation.current) setStatus("Zapisano lokalnie · ponów synchronizację");
          throw error;
        }
      }
      let error;
      try {
        ({ error } = await supabase.from("user_data").upsert({ user_id: id, data: snapshot, updated_at: new Date().toISOString() }).abortSignal(AbortSignal.timeout(10000)));
      } catch (cause) { error = cause; }
      if (token !== generation.current) return;
      if (error) { setStatus("Zapisano lokalnie · ponów synchronizację"); throw error; }
      if (revision.current === rev) {
        dirty.current = false;
        try { localStorage.setItem(cacheKey(id), JSON.stringify({ data: snapshot, pending: false })); } catch { /* cloud copy is durable */ }
        setStatus("Zsynchronizowano");
      }
    });
    return queue.current;
  }, [guarded, defaults]);
  const resolveConflict = action => {
    const pending = conflict.current;
    if (!pending) return false;
    const merged = pending.oldBase
      ? mergeSnapshots(pending.oldBase, latest.current, pending.remote, action).data
      : action === "remote" ? pending.remote : latest.current;
    const chosen = withHistory(merged, merged.workouts);
    try {
      localStorage.setItem(recoveryKey(owner.current), JSON.stringify({ device: latest.current, cloud: pending.remote }));
      localStorage.setItem(cacheKey(owner.current), JSON.stringify({ data: chosen, pending: true,
        base: pending.remote, serverRevision: pending.revision }));
    }
    catch { setStatus("Brak miejsca na zapis rozstrzygnięcia."); return false; }
    conflict.current = null; setSyncConflict(null); base.current = pending.remote; serverRevision.current = pending.revision;
    latest.current = chosen; dirty.current = true; revision.current++; setData(chosen);
    flush().catch(() => {});
    return true;
  };
  useEffect(() => {
    if (!ready || !dirty.current) return;
    if (!supabase) { setStatus("Zapis na tym urządzeniu"); return; }
    const timer = setTimeout(() => { flush().catch(() => {}); }, 450);
    return () => clearTimeout(timer);
  }, [data, ready, flush]);
  useEffect(() => {
    const save = () => { if (ready) flush().catch(() => {}); else if (guarded) setRetry(current => current + 1); };
    window.addEventListener("online", save);
    const hide = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("online", save); document.removeEventListener("visibilitychange", hide); };
  }, [ready, flush, guarded]);
  const conflictBackup = () => {
    if (!hydrated.current || !owner.current) return null;
    if (conflict.current) return { device: latest.current, cloud: conflict.current.remote };
    try { return JSON.parse(localStorage.getItem(recoveryKey(owner.current)) || "null"); }
    catch { return null; }
  };
  return { data, update, updateData, authUser: user, authLoading: loading, cloudHydrated: ready, syncStatus: status, syncConflict, resolveConflict, conflictBackup,
    retrySync: () => ready ? flush().catch(() => {}) : setRetry(n => n + 1),
    signOut: async () => {
      try {
        await flush();
        if (guarded && (conflict.current || dirty.current)) throw new Error("Oczekujące zmiany");
        if (guarded && owner.current) {
          localStorage.removeItem(cacheKey(owner.current));
          localStorage.removeItem(recoveryKey(owner.current));
        }
        await supabase.auth.signOut();
      } catch { setStatus("Najpierw zsynchronizuj dane przed wylogowaniem."); }
    } };
}
