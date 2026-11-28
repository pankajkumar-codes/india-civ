// Automatically refreshed data (written monthly by .github/workflows/refresh-data.yml via refresh/run.py).
// Both files may be absent: eager globs match zero files without failing the build.
export interface RefreshStatus { dataset: string; status: "pending" | "updated" | "unchanged" | "failed" | "disabled"; message?: string; lastChecked?: string; lastUpdated?: string }
export interface LiveValue { value: number; year?: number | string; code?: string; source?: string }
export interface LiveNational { feed?: string; fetchedAt?: string; data: Record<string, LiveValue> }

const statusGlob = import.meta.glob<{ default: Record<string, RefreshStatus> }>("../../data/refresh-status.json", { eager: true });
const liveGlob = import.meta.glob<{ default: LiveNational }>("../../data/live/national.json", { eager: true });

export const refreshStatus: Record<string, RefreshStatus> = Object.values(statusGlob)[0]?.default ?? {};
const ln = Object.values(liveGlob)[0]?.default;
export const liveNational: LiveNational | null = ln && ln.data && typeof ln.data === "object" ? ln : null;

/** a live national figure if present and numeric */
export function liveValue(key: string): LiveValue | null {
  const v = liveNational?.data?.[key];
  return v && typeof v.value === "number" && isFinite(v.value) ? v : null;
}
