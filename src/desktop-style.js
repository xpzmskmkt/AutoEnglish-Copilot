module.exports = `
 .sect { background: #ffffff; border: 1px solid #e5e5ea; border-radius: 10px; padding: 12px 14px; margin: 0 0 10px 0; color: #1d1d1f; font-size: 13px; line-height: 1.4; box-sizing: border-box; }
 .sect:last-child { margin-bottom: 0; }
 .sect-hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 10px 0; padding-bottom: 8px; border-bottom: 1px solid #f0f0f3; box-sizing: border-box; }
 .sect h3, .sect-hd h3 { margin: 0; font-size: 13px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; color: #1d1d1f; }
 .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; box-sizing: border-box; }
 .field { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 13px; color: #1d1d1f; box-sizing: border-box; }
 .field + .field { margin-top: 10px; }
 .grid2 .field + .field { margin-top: 0; }
 .inp { display: flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 8px; background: #ffffff; border: 1px solid #d2d2d7; border-radius: 6px; box-sizing: border-box; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
 .inp:hover { border-color: #b8b8bf; }
 .inp:focus-within { border-color: #0672ed; box-shadow: 0 0 0 3px rgba(6, 114, 237, 0.16); }
 .inp input { flex: 1 1 auto; min-width: 0; width: 100%; height: 28px; padding: 0; margin: 0; border: 0; outline: none; background: transparent; color: #1d1d1f; font-family: inherit; font-size: 13px; line-height: 1.35; box-sizing: border-box; }
 .inp input::placeholder { color: #8e8e93; }
 .inp input:disabled { color: #8e8e93; cursor: not-allowed; }
 .field > input:not([type="checkbox"]), .sect > input#legacyPath { width: 100%; min-width: 0; height: 30px; padding: 0 8px; margin: 0; background: #ffffff; border: 1px solid #d2d2d7; border-radius: 6px; color: #1d1d1f; font-family: inherit; font-size: 13px; line-height: 1.35; box-sizing: border-box; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
 .field > input:not([type="checkbox"]):hover, .sect > input#legacyPath:hover { border-color: #b8b8bf; }
 .field > input:not([type="checkbox"]):focus-visible, .sect > input#legacyPath:focus-visible { outline: none; border-color: #0672ed; box-shadow: 0 0 0 3px rgba(6, 114, 237, 0.16); }
 .field > input:not([type="checkbox"]):disabled, .sect > input#legacyPath:disabled { background: #f5f5f7; color: #8e8e93; cursor: not-allowed; }
 .unit { flex: 0 0 auto; font-size: 12px; line-height: 1; color: #6e6e73; user-select: none; }
 .natbox { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-top: 10px; padding: 10px 12px; background: #f9f9fb; border: 1px solid #e5e5ea; border-radius: 8px; font-size: 13px; line-height: 1.4; color: #1d1d1f; box-sizing: border-box; }
 .natbox .sect-hd, .natbox .grid2, .natbox .field, .natbox .hint { flex-basis: 100%; }
 .switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; line-height: 1.35; color: #1d1d1f; cursor: pointer; user-select: none; box-sizing: border-box; }
 input.switch, .switch input[type="checkbox"] { appearance: none; -webkit-appearance: none; position: relative; display: inline-block; flex: 0 0 auto; width: 34px; height: 20px; margin: 0; padding: 0; border: 0; border-radius: 999px; background: #d2d2d7; cursor: pointer; vertical-align: middle; box-sizing: border-box; transition: background-color 0.16s ease, box-shadow 0.15s ease; }
 input.switch::before, .switch input[type="checkbox"]::before { content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18); transition: transform 0.16s ease; }
 input.switch:checked, .switch input[type="checkbox"]:checked { background: #0672ed; }
 input.switch:checked::before, .switch input[type="checkbox"]:checked::before { transform: translateX(14px); }
 input.switch:focus-visible, .switch input[type="checkbox"]:focus-visible { outline: 2px solid #0672ed; outline-offset: 2px; }
 input.switch:disabled, .switch input[type="checkbox"]:disabled { opacity: 0.45; cursor: not-allowed; }
 .hint { margin: 0; font-size: 12px; line-height: 1.4; color: #6e6e73; }
 .sect > .hint { margin-top: 8px; }
 #legacyPath { margin-top: 10px; grid-column: 1 / -1; box-sizing: border-box; }
 .grid2 #legacyPath, .inp #legacyPath, .field > input#legacyPath { margin-top: 0; }
 .sect[hidden], .sect-hd[hidden], .grid2[hidden], .field[hidden], .inp[hidden], .unit[hidden], .natbox[hidden], .switch[hidden], .hint[hidden], #legacyPath[hidden] { display: none !important; }
  .modes { display: flex; align-items: stretch; gap: 10px; box-sizing: border-box; }
 button.mode { position: relative; flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; margin: 0; padding: 10px 12px 10px 34px; background: #ffffff; border: 1px solid #d2d2d7; border-radius: 8px; color: #1d1d1f; font-family: inherit; font-size: 13px; line-height: 1.35; text-align: left; cursor: pointer; box-sizing: border-box; transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease; }
 button.mode:hover, button.mode[aria-pressed="false"]:hover { border-color: #b8b8bf; background: #fafafa; }
 button.mode[aria-pressed="false"] { background: #ffffff; border-color: #d2d2d7; }
 button.mode[aria-pressed="true"] { border-color: #0672ed; background: rgba(6, 114, 237, 0.045); box-shadow: inset 0 0 0 1px rgba(6, 114, 237, 0.18); }
 button.mode[aria-pressed="true"]:hover { border-color: #0672ed; background: rgba(6, 114, 237, 0.065); }
 button.mode:focus-visible { outline: 2px solid #0672ed; outline-offset: 2px; }
 button.mode:focus:not(:focus-visible) { outline: none; }
 button.mode:disabled { opacity: 0.5; cursor: not-allowed; }
 button.mode .radio { position: absolute; top: 11px; left: 11px; width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid #c7c7cc; background: #ffffff; box-sizing: border-box; flex-shrink: 0; transition: border-color 0.15s ease, border-width 0.15s ease; }
 button.mode[aria-pressed="false"] .radio { border: 1.5px solid #c7c7cc; background: #ffffff; }
 button.mode[aria-pressed="true"] .radio { border: 5px solid #0672ed; background: #ffffff; }
 button.mode .mt { display: block; font-size: 13px; font-weight: 600; line-height: 1.35; color: #1d1d1f; padding-right: 68px; }
 button.mode .md { display: block; font-size: 12px; line-height: 1.4; color: #6e6e73; }
 button.mode .tag-sel { position: absolute; top: 9px; right: 10px; display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; line-height: 1.45; color: #0672ed; background: rgba(6, 114, 237, 0.1); white-space: nowrap; }
 button.mode[aria-pressed="false"] .tag-sel { display: none; }
 .modes[hidden], button.mode[hidden], .radio[hidden], .mt[hidden], .md[hidden], .tag-sel[hidden] { display: none !important; }
 button.mode .radio i{display:none}
@media(max-width:760px){.modes{flex-direction:column}}
#trustBox,#flash .switch{margin-top:14px}
#trustDetails p{margin:10px 0}
.dlg{max-height:90vh;overflow:auto;width:min(420px,94vw)}
#runKey,#flashKey,#flashText{display:block;width:100%;border:1px solid var(--line);border-radius:8px;font:inherit;padding:8px;margin:6px 0 12px;resize:vertical}
#flashResult{white-space:pre-wrap;overflow-wrap:anywhere}
#flashPanel .hint{margin-bottom:12px}
.accuracyLine{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:12px 0;font-size:13px}
.accuracyLine input[type=number]{width:76px;padding:5px 7px;border:1px solid #d2d2d7;background:white;border-radius:7px;text-align:right}
.accuracyLine input:invalid{border-color:var(--bad)}
#targetSlider{flex:1;min-width:100px;accent-color:var(--blue)}
#accuracyExample{color:var(--blue)}
#rows.belowOnly tr:not(.belowTarget){display:none}
#rows .belowTarget td:nth-child(4){color:#a24b00;font-weight:600}
#accuracyReport{padding:10px 0;border-bottom:1px solid var(--line)}
#guide{padding:16px 20px;background:#f2f7ff;border:1px solid #dbe9fb;border-radius:14px;margin-bottom:18px}
#guide .line{font-size:12px;color:var(--muted)}
#guide h2{margin-top:9px}
#guide p{margin:5px 0 14px;line-height:1.7;max-width:64em}
.guideActions{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
#guideGo{margin-right:auto}
#guideNext{height:32px;padding:0 16px}
.segments{display:flex;background:#eef0f5;padding:3px;border-radius:9px}
.segments button{background:none;border:0;padding:6px 16px;border-radius:7px;font-size:13px}
.segments [aria-pressed=true]{background:white;box-shadow:0 1px 4px #213c601e;color:var(--blue)}
#displayHelp,#basicSummary{margin:10px 0 0;line-height:1.6}
:root{--blue:#066bea;--ink:#191b20;--text:#25262a;--sub:#51565e;--muted:#636974;--faint:#727881;
 --panel:white;--panel2:#f7f8fb;--tint:#f2f5fa;--line:#e6e9ef;--line-soft:#edf0f5;--ok:#168454}
[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.app{grid-template-columns:188px minmax(0,1fr);grid-template-rows:100%;background:white}
nav{display:flex;flex-direction:column;padding:28px 10px 18px;background:linear-gradient(155deg,#f3f5fa,#e9eef6);overflow:auto;gap:6px}
nav button,.wordmark{display:flex;align-items:center;gap:13px;padding:9px 14px;border:none;background:none;border-radius:8px;text-align:left}
.wordmark{margin-bottom:21px;font-size:15px;font-weight:550}
nav svg{width:18px;height:18px;fill:none;stroke:var(--blue);stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
nav button:hover{background:#e8ecf3}
nav [aria-current=page]{background:#dfe5ee}
nav [data-page=settings]{margin-top:auto}
#ver{color:var(--muted);font-size:11px;padding:0 14px}
main{display:block;min-width:0;padding:25px clamp(20px,3.4vw,64px);overflow:auto}
main>*{max-width:1140px;margin-inline:auto}
.top,.line,.summary{display:flex;align-items:center;gap:16px}
.top{flex-wrap:wrap;gap:10px;margin-bottom:10px}
h1{font-size:23px;font-weight:600;margin:0 auto 0 0}
.top .btn,.top [data-act]{height:32px;border-radius:8px;padding:0 18px;font-size:13px;font-weight:500}
.top [data-act]{background:none;color:var(--blue);border:1px solid var(--line)}
.pill{border:0;background:none}
.clock:empty{display:none}
.btn-primary,.chip[aria-pressed=true]{background:var(--blue);border-color:var(--blue);box-shadow:none}
.btn-primary:hover:not(:disabled){background:#005acf}
button.mode[aria-pressed=true]::before{display:none}
.review .unitState:before,.review .ubar i{background:#f7a123}
#reviewLink{color:#985000;margin-right:auto}
.linkish,.menu button{text-decoration:none;color:var(--blue);font-size:13px}
.linkish:hover{color:#004dac}
#courseLink{color:var(--sub);padding:0}
.summary{justify-content:space-between;margin:32px 0;color:var(--muted);flex-wrap:wrap}
.summary>div:not(#ring){flex:1;padding-left:3%;border-left:1px solid var(--line)}
.summary>div:nth-child(2){border:0}
.summary b{display:block;color:var(--ink);font-size:clamp(17px,2vw,28px);font-weight:450;margin-top:3px}
#ring{border-radius:50%;width:105px;height:105px;display:grid;place-items:center;background:conic-gradient(var(--blue) var(--progress,0%),#e9edf4 0)}
#ratio{display:grid;place-items:center;border-radius:50%;background:white;width:95px;height:95px;font-size:22px;color:var(--ink)}
.line{justify-content:space-between;flex-wrap:wrap;gap:6px}
.group{margin:22px 0 9px;border-top:1px solid var(--line);padding-top:22px}
h2,.ph h2,.sect-hd h3{font-size:16px;letter-spacing:0;color:var(--ink);font-weight:550;margin:0}
.ugrid{display:block}
.ucell,.ucell.done{display:grid;grid-template-columns:1fr 2.1fr 1fr 1.2fr .6fr;align-items:center;gap:14px;border:0;border-bottom:1px solid var(--line);padding:12px;border-radius:0;background:none}
.ucell .ubar{height:4px;background:#e9edf4}
.ucell .ubar i{background:var(--blue)}
.ucell.done .ubar i,.done .unitState:before{background:#2bbe79}
.unitState:before{display:inline-block;content:'';width:7px;height:7px;margin-right:7px;border-radius:50%;background:#559aff}
.labels,.foot{color:var(--muted);font-size:12px}
.labels span:last-child{text-align:center}
.foot{margin-top:32px}
.highlight{background:#e9f3ff;border-radius:6px}
.page:not(#home){padding-top:20px}
.ph,.pb{padding:8px 0;overflow:visible;height:auto;flex-wrap:wrap}
.panel+.panel{margin-top:20px}
#logBox{flex:auto;height:36vh;padding:12px 0;background:white}
.card,.progcard,.dlg{border-color:var(--line);box-shadow:none}
.menu{margin:0 0 24px;border:0}
.menu button{padding:12px 0;border-bottom:1px solid var(--line)}
#btnExit,[data-act=reset]{color:var(--bad)}
#tasks .sect,#data .sect,#settings .sect{max-width:780px}
#settings .modes{gap:10px}
#settings .sect-hd h3{font-size:15px;letter-spacing:0}
#data summary{font-weight:550;font-size:15px}
#legacyPath{margin:10px 0}
@media(max-width:850px){
 .app{grid-template-columns:145px minmax(0,1fr)}
 nav button,.wordmark{padding:8px;gap:8px}
 .ucell{gap:7px;padding:10px 2px}
 .summary{gap:12px}
}
@media(max-width:680px){
 .app{display:flex;flex-direction:column}
 nav{flex-direction:row;flex:none;padding:6px;white-space:nowrap}
 nav svg,.wordmark,#ver{display:none}
 main{flex:1;padding:14px}
 .summary{display:grid;grid-template-columns:1fr 1fr}
 .ucell{grid-template-columns:1fr 1fr 1fr auto}
 .ucell>:nth-child(2){display:none}
 .top .clock{display:none}
 .pb{overflow:auto}
}
`
