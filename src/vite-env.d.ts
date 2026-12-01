/// <reference types="vite/client" />
// data/<file>.json?split=light&url and ?split=detail&url (vite.config.ts splitData, #74)
declare module "*&url" { const src: string; export default src; }
