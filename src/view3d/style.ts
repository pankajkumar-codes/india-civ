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
.v3d-lbl.v3d-wonder{font-size:11px;color:#ffe08a;background:rgba(60,40,8,.6);border-color:rgba(255,210,110,.55)}
.v3d-night .v3d-lbl{background:rgba(6,10,22,.7);color:#ffe9b8}
.v3d-panel{position:absolute;left:12px;bottom:12px;width:300px;max-width:calc(100% - 24px);box-sizing:border-box;padding:10px 12px;border-radius:12px;background:rgba(16,25,42,.86);border:1px solid rgba(232,195,106,.45);box-shadow:0 6px 24px rgba(0,0,0,.4);backdrop-filter:blur(6px)}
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
@media (max-width:520px){.v3d-panel{width:auto;right:12px;bottom:8px;padding:8px 10px}.v3d-hint{display:none}}
`;
