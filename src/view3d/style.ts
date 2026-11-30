// Scoped styles for the 3D view overlay (injected into the mount root).
export const CSS = `
.v3d-root{position:absolute;inset:0;overflow:hidden;background:#10192a;z-index:50;font:13px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f3ead6;user-select:none;-webkit-user-select:none;touch-action:none}
.v3d-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.v3d-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.v3d-lbl{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:9px;background:rgba(14,22,38,.62);border:1px solid rgba(232,195,106,.35);color:#fbf3dc;font-weight:600;text-shadow:0 1px 2px #000;will-change:transform;letter-spacing:.01em}
.v3d-lbl.v3d-t1{font-size:15px;padding:3px 9px;border-color:rgba(232,195,106,.75);background:rgba(20,30,52,.78)}
.v3d-lbl.v3d-t2{font-size:13px}
.v3d-lbl.v3d-t3{font-size:11.5px;font-weight:500;background:rgba(14,22,38,.5);border-color:transparent}
.v3d-lbl.v3d-t4{font-size:11px;font-weight:500;background:rgba(14,22,38,.45);border-color:transparent}
.v3d-lbl.v3d-dist{font-size:11px;padding:1px 7px;color:#fff3d6;background:rgba(30,24,16,.6);border-color:rgba(255,220,150,.4);cursor:pointer}
.v3d-lbl.v3d-admin{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;padding:0 4px;background:none;border-color:transparent;color:rgba(255,246,225,.88);text-shadow:0 0 3px #000,0 1px 2px #000}
.v3d-lbl.v3d-infra{font-size:11.5px;color:#e6f0ff;border-color:rgba(160,190,230,.45)}
.v3d-lbl.v3d-sel{font-size:13px;color:#ffe08a;background:rgba(20,26,42,.9);border-color:#ffe08a}
.v3d-night .v3d-lbl{background:rgba(6,10,22,.7);color:#ffe9b8}
.v3d-zoomhint{position:absolute;left:50%;top:calc(var(--v3d-top,62px) + 8px);transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100% - 24px);box-sizing:border-box;padding:7px 8px 7px 14px;border-radius:999px;background:rgba(16,25,42,.88);border:1px solid rgba(232,195,106,.55);box-shadow:0 4px 16px rgba(0,0,0,.35);font-size:12.5px;z-index:3}.v3d-zoomhint[hidden]{display:none}.v3d-zoomhint .v3d-zx{background:none;color:#e8c36a;border:0;font:600 18px system-ui,sans-serif;padding:0 6px;cursor:pointer;line-height:1}.v3d-zoomhint button{white-space:nowrap;background:#e8c36a;color:#1b1406;border:0;border-radius:999px;padding:6px 12px;font:600 12.5px system-ui,sans-serif;cursor:pointer}@media (max-width:600px){.v3d-zoomhint .v3d-zx{position:absolute;top:4px;right:6px}.v3d-zoomhint{top:auto;bottom:calc(var(--qb-h,58px) + 76px);width:calc(100% - 24px);border-radius:14px;flex-direction:column;align-items:stretch;gap:6px;padding:8px 10px;text-align:center}}.v3d-panel{position:absolute;left:12px;bottom:12px;width:300px;max-width:calc(100% - 24px);box-sizing:border-box;padding:10px 12px;border-radius:12px;background:rgba(16,25,42,.86);border:1px solid rgba(232,195,106,.45);box-shadow:0 6px 24px rgba(0,0,0,.4);backdrop-filter:blur(6px)}
.v3d-row{display:flex;align-items:center;gap:8px;margin:4px 0}
.v3d-row>span{width:42px;color:#e8c36a;font-weight:600}
.v3d-row input[type=range]{flex:1;accent-color:#e8c36a;min-width:0}
.v3d-row output{width:42px;text-align:right;font-variant-numeric:tabular-nums}
.v3d-head{justify-content:space-between}
.v3d-head b{color:#e8c36a;font-size:14px;letter-spacing:.04em}
.v3d-fold{font:inherit;background:none;border:0;color:#e8c36a;cursor:pointer;padding:0;display:flex;gap:4px;align-items:center}
.v3d-folded .v3d-row:not(.v3d-head){display:none}
.v3d-folded{width:auto}
.v3d-toggles{flex-wrap:wrap;gap:4px 12px}
.v3d-toggles label{display:flex;align-items:center;gap:4px;cursor:pointer}
.v3d-toggles input{accent-color:#e8c36a;margin:0}
.v3d-hint{font-size:11px;color:#b9b2a0;justify-content:space-between}
.v3d-btn{font:inherit;color:#142238;background:#e8c36a;border:0;border-radius:8px;padding:4px 10px;font-weight:700;cursor:pointer}
.v3d-btn:hover{background:#f3d68c}
.v3d-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.v3d-canvas{touch-action:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.v3d-lost{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(10,16,28,.82);z-index:5}
.v3d-lost[hidden]{display:none}
.v3d-lost button{font:600 16px system-ui,sans-serif;min-height:48px;padding:0 22px;border-radius:24px;border:0;background:#e8c36a;color:#142238}
/* mobile / touch: compact pill top-left under the app HUD, sheet when expanded, never over bottom UI */
.v3d-mobile .v3d-panel{top:calc(env(safe-area-inset-top, 0px) + var(--v3d-top, 60px));left:calc(env(safe-area-inset-left, 0px) + 8px);bottom:auto;right:auto;width:min(340px, calc(100% - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));max-height:calc(100% - var(--v3d-top, 60px) - var(--v3d-bottom, 96px) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));overflow:auto;padding:6px 10px;-webkit-overflow-scrolling:touch;touch-action:pan-y}
.v3d-mobile .v3d-panel.v3d-folded{width:auto;padding:4px 6px;border-radius:24px}
.v3d-mobile .v3d-fold,.v3d-mobile .v3d-btn{min-height:44px;min-width:44px;padding:0 12px}
.v3d-mobile .v3d-fold{font-size:15px}
.v3d-mobile .v3d-head{gap:6px;margin:0}
.v3d-mobile .v3d-row{min-height:44px;margin:2px 0}
.v3d-mobile .v3d-row input[type=range]{height:44px}
.v3d-mobile .v3d-toggles label{min-height:44px;padding-right:6px;font-size:14px}
.v3d-mobile .v3d-toggles input{width:22px;height:22px}
.v3d-mobile .v3d-hint{display:none}
.v3d-mobile .v3d-home-m{margin-left:auto;white-space:nowrap}
.v3d-mobile .v3d-folded .v3d-fold b::after{content:""}

`;
