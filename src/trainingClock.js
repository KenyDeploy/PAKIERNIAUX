export const formatClock = seconds => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export function workoutElapsedSeconds(session, now = Date.now()) {
  if (!session) return 0;
  const end = session.pausedAt ?? now;
  const elapsed = Math.floor((end - session.startedAt - (session.pausedDurationMs || 0)) / 1000);
  return Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
}

export const idleWorkoutSince = (session, now = Date.now()) => {
  if (!session || session.pausedAt != null) return null;
  const last = Math.max(session.lastActivityAt || session.startedAt, session.clockReviewedAt || 0);
  return now - last >= 3 * 60 * 60 * 1000 ? last : null;
};

export function reviewWorkoutClock(session, { now = Date.now(), excludeSince, minutes } = {}) {
  if (minutes !== undefined) {
    const seconds = Number(minutes) * 60;
    if (!String(minutes).trim() || !Number.isInteger(seconds) || seconds < 0 || seconds > 21600) {
      throw new Error("Podaj poprawny czas od 0 do 360 minut.");
    }
    return { ...session, startedAt: (session.pausedAt ?? now) - seconds * 1000, pausedDurationMs: 0,
      clockReviewedAt: now, lastActivityAt: now, durationStatus: "verified" };
  }
  return { ...session, clockReviewedAt: now, lastActivityAt: now,
    pausedDurationMs: (session.pausedDurationMs || 0) + (excludeSince == null ? 0 : Math.max(0, now - excludeSince)) };
}

export function pauseWorkoutClock(session, now = Date.now()) {
  return session.pausedAt != null ? session : { ...session, pausedAt: Math.max(session.startedAt, now) };
}

export function resumeWorkoutClock(session, now = Date.now()) {
  if (session.pausedAt == null) return session;
  return { ...session, pausedAt: null,
    pausedDurationMs: (session.pausedDurationMs || 0) + Math.max(0, now - session.pausedAt) };
}

export function startSessionRest(session, seconds, exerciseName, now = Date.now()) {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3600) throw new Error("Podaj przerwę od 0 do 3600 sekund.");
  return { ...session, restUntil: now + seconds * 1000, restPausedRemainingMs: null, restExerciseName: exerciseName };
}

const restRemainingMs = (session, now) => session?.restPausedRemainingMs != null
  ? Math.max(0, session.restPausedRemainingMs) : Math.max(0, (session?.restUntil || 0) - now);
export const restRemainingSeconds = (session, now = Date.now()) => Math.ceil(restRemainingMs(session, now) / 1000);

export function pauseSessionRest(session, now = Date.now()) {
  if (session.restPausedRemainingMs != null) return session;
  const remaining = restRemainingMs(session, now);
  return remaining > 0 ? { ...session, restUntil: null, restPausedRemainingMs: remaining } : session;
}

export function resumeSessionRest(session, now = Date.now()) {
  if (session.restPausedRemainingMs == null) return session;
  return { ...session, restUntil: now + Math.max(0, session.restPausedRemainingMs), restPausedRemainingMs: null };
}

export function extendSessionRest(session, seconds = 15, now = Date.now()) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600) throw new Error("Podaj poprawne wydłużenie przerwy.");
  if (session.restPausedRemainingMs != null) return { ...session, restPausedRemainingMs: Math.max(0, session.restPausedRemainingMs) + seconds * 1000 };
  return { ...session, restUntil: Math.max(now, session.restUntil || 0) + seconds * 1000 };
}

export const skipSessionRest = session => ({ ...session, restUntil: null, restPausedRemainingMs: null });
