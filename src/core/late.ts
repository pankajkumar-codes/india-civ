// Data files the web build fetches after the map first appears instead of at startup (#49). The one list: data.ts
// loads them, vite.config.ts leaves them out of the startup preloads, and data-web.ts must list the same files in its
// lateUrls glob (import.meta.glob only takes literal patterns; the build fails if the two disagree).
export const LATE_FILES = ["roadnet"] as const;
export type LateFile = (typeof LATE_FILES)[number];
