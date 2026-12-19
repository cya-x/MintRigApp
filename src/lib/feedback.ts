export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMetricShort(metricType: 'reps' | 'duration', value: number): string {
  if (metricType === 'duration') {
    if (value >= 60 && value % 60 === 0) return `${value / 60}m`;
    if (value > 60) return `${Math.floor(value / 60)}m ${value % 60}s`;
    return `${value}s`;
  }
  return `${value} reps`;
}

export function formatDateReadable(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function computeStreak(dateKeys: string[]): number {
  if (dateKeys.length === 0) return 0;
  const unique = new Set(dateKeys);
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // If no workout yet today, allow yesterday to keep streak alive
  if (!unique.has(getTodayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!unique.has(getTodayKey(cursor))) return 0;
  }

  let streak = 0;
  while (unique.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;

export function playTimerChime(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const playTone = (freq: number, start: number, duration: number, gainVal: number) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };
    playTone(587.33, now, 0.32, 0.14); // D5
    playTone(880.0, now + 0.14, 0.45, 0.12); // A5
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

export function triggerHaptic(enabled: boolean, pattern: number | number[] = [120, 60, 120]): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration
  }
}
