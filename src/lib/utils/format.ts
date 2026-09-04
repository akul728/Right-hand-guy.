/** Shared formatting helpers so numbers look the same everywhere. */

export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "0m";
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}s`;
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function relativeTime(input: Date | string | number): string {
  const date = new Date(input);
  const diff = Date.now() - date.getTime();
  const abs = Math.abs(diff);
  const minute = 60_000;
  const hour = 3_600_000;
  const day = 86_400_000;

  if (abs < minute) return "just now";
  if (abs < hour) {
    const value = Math.round(abs / minute);
    return diff > 0 ? `${value}m ago` : `in ${value}m`;
  }
  if (abs < day) {
    const value = Math.round(abs / hour);
    return diff > 0 ? `${value}h ago` : `in ${value}h`;
  }
  if (abs < 7 * day) {
    const value = Math.round(abs / day);
    return diff > 0 ? `${value}d ago` : `in ${value}d`;
  }
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function formatDate(input: Date | string | null | undefined, withYear = false): string {
  if (!input) return "—";
  return new Date(input).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

export function formatDateTime(input: Date | string | null | undefined): string {
  if (!input) return "—";
  return new Date(input).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

export function minutesToTimeLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function classLevelLabel(value: string): string {
  if (value === "dropper") return "Dropper";
  return `Class ${value}`;
}

export function examLabel(value: string): string {
  switch (value) {
    case "jee-main":
    case "main":
      return "JEE Main";
    case "jee-advanced":
    case "advanced":
      return "JEE Advanced";
    case "both":
      return "JEE Main + Advanced";
    default:
      return value;
  }
}
