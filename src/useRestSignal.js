import { useEffect, useRef } from "react";

export function useRestSignal(session, enabled, notify) {
  const audio = useRef(null);
  const unlock = () => {
    if (!enabled) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio.current ||= new Context();
      if (audio.current.state !== "running") audio.current.resume().catch(() => {});
    } catch { /* The in-app status remains available. */ }
  };
  const id = session?.id, endsAt = session?.restUntil;
  useEffect(() => {
    if (!enabled || !id || !endsAt || endsAt <= Date.now()) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      notify("Przerwa zakończona.");
      try {
        navigator.vibrate?.(80);
        if (audio.current?.state !== "running") return;
        const context = audio.current, oscillator = context.createOscillator(), gain = context.createGain();
        gain.gain.setValueAtTime(0.13, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.22);
        oscillator.frequency.value = 620;
        oscillator.connect(gain); gain.connect(context.destination);
        oscillator.start(); oscillator.stop(context.currentTime + 0.23);
      } catch { /* Devices may restrict one or both signals. */ }
    }, Math.max(0,endsAt-Date.now()));
    return () => window.clearTimeout(timer);
  },[enabled,id,endsAt,notify]);
  useEffect(() => () => { audio.current?.close().catch(() => {}); },[]);
  return unlock;
}
