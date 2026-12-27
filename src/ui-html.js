// 界面 HTML（内嵌进 exe，无需外部文件）
module.exports = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="${require('./app-icon')}">
<title>AutoEnglish Copilot for WE Learn</title>
<style>
:root{
  --bg:#f1f1ef; --panel:#fcfcfb; --panel2:#f8f8f6;
  --line:#e8e7e4; --line-soft:#f0efec;
  --ink:#17191b; --text:#1d2023; --sub:#4e5358; --muted:#80858a; --faint:#aeb2b6;
  --ok:#1a6b45; --ok-bg:#edf5f0; --ok-line:#d7e7dd;
  --warn:#96660f; --warn-bg:#faf3e4; --warn-line:#ecdfc4;
  --bad:#b03024; --bad-bg:#fbf1ef; --bad-line:#efd7d3;
  --tint:#f6f6f4;
  --r:10px; --r-sm:8px; --r-lg:14px;
  --sh-sm:0 1px 2px rgba(20,22,24,.05);
  --sh-md:0 2px 8px rgba(20,22,24,.05),0 1px 2px rgba(20,22,24,.04);
  --sh-lg:0 16px 48px rgba(20,22,24,.16),0 4px 12px rgba(20,22,24,.08);
  --ff:"Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Helvetica Neue",sans-serif;
  --mono:"Cascadia Code","Cascadia Mono",Consolas,"SFMono-Regular","Courier New",monospace;
}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{
  background:var(--bg);color:var(--text);overflow:hidden;
  font:13px/1.6 var(--ff);
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
}
button,input{font:inherit;color:inherit}
button{cursor:pointer}
::selection{background:#dcdedd}
:focus-visible{outline:2px solid #c5c8cb;outline-offset:2px;border-radius:4px}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:#d3d4d1;border-radius:999px;border:3px solid transparent;background-clip:content-box}
::-webkit-scrollbar-thumb:hover{background:#c2c3c0;border:3px solid transparent;background-clip:content-box}

.app{display:grid;grid-template-columns:308px 1fr;grid-template-rows:58px 1fr;height:100%}

/* ---------- 顶栏 ---------- */
header{
  grid-column:1/3;display:flex;align-items:center;gap:10px;padding:0 20px;
  background:rgba(252,252,251,.9);backdrop-filter:blur(8px);
  border-bottom:1px solid var(--line);
}
.logo{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#2b2e32,#141618);
  display:grid;place-items:center;flex:0 0 auto;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),var(--sh-sm)}
.logo svg{display:block}
.brand{font-weight:650;font-size:15px;letter-spacing:.015em}
.vtag{font-size:11px;color:var(--muted);border:1px solid var(--line);border-radius:999px;
  padding:1px 8px;margin-left:3px;font-variant-numeric:tabular-nums;background:var(--tint)}
.hright{margin-left:auto;display:flex;align-items:center;gap:9px}
.pill{display:flex;align-items:center;gap:7px;height:30px;padding:0 12px;border-radius:999px;
  border:1px solid var(--line);background:var(--panel);font-size:12px;color:var(--sub);box-shadow:var(--sh-sm)}
.pill .dot{width:6px;height:6px;border-radius:50%;background:#c4c7ca;transition:background .2s}
.pill.run{background:var(--ok-bg);border-color:var(--ok-line);color:#1c5c3c}
.pill.run .dot{background:var(--ok);animation:pulse 2s ease-in-out infinite}
@keyframes pulse{0%,100%{box-shadow:0 0 0 3px rgba(26,107,69,.14)}50%{box-shadow:0 0 0 6px rgba(26,107,69,.05)}}
.pill.err{background:var(--bad-bg);border-color:var(--bad-line);color:#91291f}
.pill.err .dot{background:var(--bad)}
.clock{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;min-width:38px;text-align:right}
.iconbtn{width:30px;height:30px;border:1px solid var(--line);background:var(--panel);border-radius:var(--r-sm);
  color:var(--sub);display:grid;place-items:center;padding:0;transition:background .15s,color .15s}
.iconbtn:hover{background:var(--tint);color:var(--text)}

/* ---------- 左栏 ---------- */
aside{background:var(--panel);border-right:1px solid var(--line);overflow:auto;padding:20px 18px 22px}
.sect{margin-bottom:24px}
.sect-hd{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:10px}
.sect-hd h3{margin:0;font-size:10.5px;font-weight:650;letter-spacing:.14em;color:var(--muted);text-transform:uppercase}
.sect-hd .note{font-size:11px;color:var(--faint)}
.hint{margin-top:8px;font-size:11.5px;color:var(--muted);line-height:1.55}
.hint b{color:var(--sub);font-weight:550}

/* 模式：卡片式单选，选中态非常明确 */
.modes{display:grid;gap:7px}
.mode{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;
  border:1px solid var(--line);background:var(--panel);border-radius:var(--r);padding:11px 12px;
  transition:border-color .15s,background .15s,box-shadow .15s}
.mode:hover{border-color:#d2d4d6;box-shadow:var(--sh-sm)}
.mode .radio{width:15px;height:15px;border-radius:50%;border:1.5px solid #c7cacd;flex:0 0 auto;margin-top:2px;
  display:grid;place-items:center;background:#fff;transition:border-color .15s,background .15s}
.mode .radio i{width:7px;height:7px;border-radius:50%;background:transparent;transition:background .15s}
.mode .mt{font-size:12.5px;font-weight:550;color:var(--text);display:flex;align-items:center;gap:6px}
.mode .md{font-size:11.5px;color:var(--muted);margin-top:3px;line-height:1.5}
.mode[aria-pressed=true]{border-color:var(--ink);background:#fafaf8;box-shadow:inset 0 0 0 1px var(--ink);position:relative}
.mode[aria-pressed=true]::before{content:"";position:absolute;left:-1px;top:-1px;bottom:-1px;width:3px;
  background:var(--ink);border-radius:10px 0 0 10px}
.mode[aria-pressed=true] .radio{border-color:var(--ink);background:var(--ink)}
.mode[aria-pressed=true] .radio i{background:#fff}
.mode[aria-pressed=true] .mt{font-weight:650}
.tag-sel{font-size:10px;letter-spacing:.04em;color:#fff;background:var(--ink);border-radius:4px;
  padding:1px 5px;line-height:14px;font-weight:500}
.mode:disabled{cursor:default;opacity:.75}

/* 单元 */
.chips{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
.chip{height:32px;border:1px solid var(--line);background:var(--panel);border-radius:var(--r-sm);padding:0;
  font-size:12.5px;color:var(--sub);font-variant-numeric:tabular-nums;transition:border-color .15s,background .15s,color .15s}
.chip:hover{border-color:#c8cbce;background:var(--tint)}
.chip[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff;font-weight:600;box-shadow:var(--sh-sm)}
.chip:disabled{cursor:default}
.minirow{display:flex;gap:12px;margin-top:9px}
.linkish{border:0;background:0;padding:0;font-size:11.5px;color:var(--sub);text-decoration:underline;
  text-decoration-color:#d6d8da;text-underline-offset:3px;transition:color .15s}
.linkish:hover{color:var(--text);text-decoration-color:var(--text)}
.linkish:disabled{color:var(--faint);text-decoration:none;cursor:default}

/* 参数 */
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.natbox{margin-top:12px;border:1px solid var(--line-soft);border-radius:var(--r);padding:11px 12px;
  background:#fafaf8;transition:border-color .15s,background .15s}
.natbox:has(#natural:checked){border-color:#dfe6e1;background:var(--ok-bg)}
.natlbl{font-size:12.5px;color:var(--text);font-weight:550}
#naturalCfg{margin-top:9px}
.field label{display:block;font-size:11px;color:var(--muted);margin-bottom:5px}
.inp{position:relative}
.inp input{width:100%;height:34px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--panel);
  padding:0 36px 0 10px;outline:none;font-size:12.5px;font-variant-numeric:tabular-nums;
  transition:border-color .15s,box-shadow .15s}
.inp input:hover{border-color:#d2d4d6}
.inp input:focus{border-color:var(--ink);box-shadow:0 0 0 3px rgba(23,25,27,.08)}
.inp input:disabled{background:#fafaf8;color:var(--faint)}
.inp .unit{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:11px;color:var(--faint);pointer-events:none}

/* 主操作 */
.acts{display:grid;grid-template-columns:1fr auto;gap:9px;margin-top:4px}
.btn{height:38px;border-radius:9px;border:1px solid transparent;font-size:13px;font-weight:550;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 15px;
  transition:background .15s,color .15s,border-color .15s,box-shadow .15s}
.btn-primary{background:var(--ink);color:#fff;box-shadow:var(--sh-sm)}
.btn-primary:hover{background:#24272b;box-shadow:var(--sh-md)}
.btn-primary:active{transform:translateY(1px)}
.btn-primary:disabled{background:#e8e9ea;color:#a9adb1;box-shadow:none;cursor:default}
.btn-ghost{background:var(--panel);border-color:var(--line);color:var(--sub)}
.btn-ghost:hover{background:var(--tint);color:var(--text)}
.btn-danger{background:var(--panel);border-color:var(--bad-line);color:var(--bad)}
.btn-danger:hover{background:var(--bad-bg)}
.btn-danger:disabled{border-color:var(--line);color:var(--faint);cursor:default;background:var(--panel)}
.btn kbd{font:inherit;font-size:10.5px;color:inherit;opacity:.55;border:1px solid currentColor;border-radius:3px;
  padding:0 4px;line-height:14px}

/* 次级操作 */
.menu{margin-top:20px;border-top:1px solid var(--line-soft);padding-top:8px}
.menu button{display:flex;align-items:center;gap:9px;width:100%;border:0;background:0;text-align:left;
  padding:9px 9px;border-radius:var(--r-sm);font-size:12.5px;color:var(--sub);transition:background .15s,color .15s}
.menu button:hover{background:var(--tint);color:var(--text)}
.menu button:disabled{color:var(--faint);cursor:default;background:0}
.menu .glyph{width:16px;text-align:center;color:var(--faint);font-size:11px}
.menu .tail{margin-left:auto;font-size:11px;color:var(--faint);font-variant-numeric:tabular-nums}

/* ---------- 右主区 ---------- */
main{display:grid;grid-template-rows:auto minmax(200px,1fr) 28%;min-height:0;overflow:auto;background:var(--panel)}
.panel{display:flex;flex-direction:column;min-height:0}
#overview + .panel + .panel{border-top:1px solid var(--line);background:var(--panel2)}
.ph{display:flex;align-items:center;gap:8px;height:44px;padding:0 22px;border-bottom:1px solid var(--line);flex:0 0 auto}
.ph h2{margin:0;font-size:10.5px;font-weight:650;letter-spacing:.14em;color:var(--muted);text-transform:uppercase}
.ph .r{margin-left:auto;display:flex;align-items:center;gap:10px;color:var(--muted);font-size:11.5px}
.pb{flex:1;overflow:auto;min-height:0;padding:18px 22px 22px}
#overview + .panel + .panel .pb{padding:0}

/* 概览 */
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
.card{border:1px solid var(--line);border-radius:var(--r-lg);padding:13px 16px;background:var(--panel);box-shadow:var(--sh-sm)}
.card .cl{font-size:11px;color:var(--muted);display:flex;align-items:center;gap:5px}
.card .cv{font-size:25px;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.02em;margin-top:3px;line-height:1.1}
.card .cv small{font-size:12.5px;font-weight:450;color:var(--faint);margin-left:2px}
.card.ok .cv{color:var(--ok)}
.card.warn .cv{color:var(--warn)}

.progcard{border:1px solid var(--line-soft);border-radius:var(--r-lg);background:var(--panel);
  padding:14px 16px;margin-bottom:16px;box-shadow:var(--sh-sm)}
.prog{display:flex;align-items:center;gap:12px;margin:0 0 10px}
.track{flex:1;height:6px;border-radius:999px;background:#e9e8e5;overflow:hidden}
.track i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2e3237,var(--ink));border-radius:999px;transition:width .35s ease}
.prog .pct{font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums;min-width:38px;text-align:right}

.now{display:flex;align-items:center;gap:9px;margin:0;min-height:20px}
.now .badge{font-size:10.5px;letter-spacing:.04em;color:var(--muted);border:1px solid var(--line);
  border-radius:4px;padding:1px 7px;flex:0 0 auto;background:var(--tint)}
.now .name{font-size:13.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.ugrid{display:grid;grid-template-columns:repeat(8,1fr);gap:7px;margin-bottom:16px}
.ucell{border:1px solid var(--line);border-radius:9px;padding:8px 10px 9px;min-width:0;background:var(--panel)}
.ucell .u{font-size:10.5px;color:var(--muted);letter-spacing:.04em}
.ucell .v{font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums;margin:2px 0 5px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ucell .ubar{height:3px;border-radius:2px;background:#e9e8e5;overflow:hidden}
.ucell .ubar i{display:block;height:100%;width:0;background:#9da1a5;border-radius:2px;transition:width .3s ease}
.ucell.done{border-color:var(--ok-line);background:var(--ok-bg)}
.ucell.done .ubar i{background:var(--ok)}
.ucell.done .v{color:var(--ok)}
.uhint{grid-column:1/-1;color:var(--faint);font-size:11.5px;padding:2px 0}

/* 表格 */
table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}
thead th{position:sticky;top:0;z-index:1;background:var(--panel);text-align:left;font-weight:550;
  font-size:10.5px;letter-spacing:.08em;color:var(--faint);text-transform:uppercase;
  padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
tbody td{padding:8px 10px;border-bottom:1px solid var(--line-soft);color:var(--sub);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:0}
tbody tr:hover td{background:#fafaf8}
td.num{font-variant-numeric:tabular-nums;color:var(--muted);text-align:right}
td.idx{color:var(--faint);font-variant-numeric:tabular-nums;text-align:right}
.badge2{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:1px 8px;border-radius:999px;
  border:1px solid var(--line);color:var(--sub);background:var(--tint);white-space:nowrap}
.badge2 i{width:5px;height:5px;border-radius:50%;background:#babdc1}
.badge2.ok{border-color:var(--ok-line);background:var(--ok-bg);color:#1c5c3c}
.badge2.ok i{background:var(--ok)}
.badge2.warn{border-color:var(--warn-line);background:var(--warn-bg);color:var(--warn)}
.badge2.warn i{background:#b8821f}
.badge2.bad{border-color:var(--bad-line);background:var(--bad-bg);color:var(--bad)}
.badge2.bad i{background:var(--bad)}
.empty{padding:36px 0;text-align:center;color:var(--faint);font-size:12.5px;line-height:1.7}
.empty b{display:block;color:var(--muted);font-weight:550;margin-bottom:2px}

/* 日志 */
.logwrap{flex:1;overflow:auto;min-height:0;padding:12px 22px 18px;
  font:11.5px/1.8 var(--mono);color:#575c61}
.logwrap .ln{white-space:pre-wrap;word-break:break-word;display:flex;gap:9px}
.logwrap .t{color:#b4b7bb;flex:0 0 auto}
.logwrap .m{flex:1;min-width:0}
.logwrap .ln.bad .m{color:var(--bad)}
.logwrap .ln.warn .m{color:var(--warn)}
.logwrap .ln.good .m{color:var(--ok)}

/* 课程 */
.courses{display:grid;gap:6px;margin-top:9px}
.crow{display:flex;align-items:center;gap:9px;border:1px solid var(--line);border-radius:var(--r-sm);
  padding:8px 10px;background:var(--panel);cursor:pointer;text-align:left;width:100%;transition:border-color .15s,background .15s}
.crow:hover{border-color:#d2d4d6;background:var(--tint)}
.crow.on{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink);background:#fafaf8}
.crow .dot2{width:7px;height:7px;border-radius:50%;border:1.5px solid #c7cacd;flex:0 0 auto}
.crow.on .dot2{background:var(--ink);border-color:var(--ink)}
.crow .cn{flex:1;min-width:0;font-size:12px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow .ci{font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums}

/* 进度热力图 */
.heat{border:1px solid var(--line-soft);border-radius:var(--r-lg);padding:13px 16px;margin-bottom:16px;background:#fafaf8}
.heat h4{margin:0 0 10px;font-size:10.5px;font-weight:650;letter-spacing:.14em;color:var(--muted);
  text-transform:uppercase;display:flex;align-items:center;gap:10px}
.hrow{display:flex;align-items:flex-start;gap:8px;margin-bottom:7px}
.hrow .hl{width:30px;flex:0 0 auto;font-size:10.5px;color:var(--muted);font-variant-numeric:tabular-nums;padding-top:1px}
.hcells{display:flex;flex-wrap:wrap;gap:4px}
.hcell{width:14px;height:14px;border-radius:4px;background:#e3e4e2;border:0;padding:0;cursor:default}
.hcell.unverified{background:#dfc27f}
.hcell.not_recorded{background:#cf6e62}
.hcell.platform_blocked{background:#c9cbce}
.hcell.platform_done,.hcell.submitted,.hcell.done{background:#4c8c66}
.hcell.passive{background:#8fb9a3}
.hcell.locked{background:#c9cbce}
.hcell.manual,.hcell.writing,.hcell.need_answer,.hcell.subjective_skip{background:#dfc27f}
.hcell.incomplete,.hcell.map_fail,.hcell.no_submit,.hcell.error,.hcell.load_fail,.hcell.launch_fail,.hcell.no_body,.hcell.unknown_structure{background:#cf6e62}
.hlegend{margin-top:9px;font-size:10.5px;color:var(--faint);display:flex;gap:14px;flex-wrap:wrap}
.hlegend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.tool{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted)}
.switch{display:inline-flex;align-items:center;gap:6px;cursor:pointer;user-select:none}
.switch input{appearance:none;width:28px;height:16px;border-radius:999px;background:#dcdee0;position:relative;
  outline:none;cursor:pointer;transition:background .15s}
.switch input:checked{background:var(--ink)}
.switch input::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;
  background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.15)}
.switch input:checked::after{transform:translateX(12px)}

/* 提示条 */
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,14px);background:#212428;color:#fff;
  font-size:12.5px;padding:9px 16px;border-radius:999px;opacity:0;pointer-events:none;transition:.22s ease;
  max-width:70%;box-shadow:var(--sh-lg);backdrop-filter:blur(6px)}
.toast.on{opacity:1;transform:translate(-50%,0)}
.toast.bad{background:var(--bad)}

/* 确认框 */
.mask{position:fixed;inset:0;background:rgba(22,24,26,.32);backdrop-filter:blur(2px);display:none;place-items:center;z-index:9}
.mask.on{display:grid}
.dlg{width:348px;background:var(--panel);border-radius:var(--r-lg);padding:20px 20px 16px;box-shadow:var(--sh-lg)}
.dlg h4{margin:0 0 7px;font-size:14.5px;font-weight:650;letter-spacing:.01em}
.dlg p{margin:0;color:var(--sub);font-size:12.5px;line-height:1.65}
.dlg .dacts{display:flex;justify-content:flex-end;gap:9px;margin-top:18px}
.dlg .btn{height:33px;font-size:12.5px}

@media(max-width:960px){
  .app{grid-template-columns:1fr;grid-template-rows:58px auto 1fr}
  aside{border-right:0;border-bottom:1px solid var(--line);max-height:44vh}
  main{min-height:420px}
  .ugrid{grid-template-columns:repeat(4,1fr)}
}
.courseTotal{display:flex;align-items:center;justify-content:space-between;margin:16px 0 9px;font-size:13px;font-variant-numeric:tabular-nums}
#courseTotal{color:#366849}
#remaining{margin:0 0 14px;font-size:12px}
#remaining summary{cursor:pointer;color:var(--muted);padding:6px 0}
#restList{max-height:200px;overflow:auto;line-height:1.9}
#cellInfo{margin-top:12px;padding:10px 12px;color:var(--ink);background:white;border:1px solid var(--line-soft);border-radius:8px;font-size:12px;line-height:1.8;white-space:pre-line;overflow-wrap:anywhere}
.hcell{cursor:pointer;min-width:16px;height:16px}
.hcell[aria-pressed=true],.hcell:focus-visible{outline:2px solid #324b44;outline-offset:2px}
.hcell.not_recorded{background:#ba6648}
.hcell.load_fail,.hcell.launch_fail,.hcell.no_body,.hcell.unknown_structure{background:#9671b1}
#logFilter{border:1px solid var(--line);border-radius:6px;padding:4px;font-size:11px;background:white}
#log[data-filter=issues] .ln:not(.bad):not(.warn),#log[data-filter=bad] .ln:not(.bad){display:none}
#overview .pb{flex:none;padding:12px 22px}
#overview .ph{justify-content:space-between}
#overviewSummary{color:#174778;font-size:14px}
#overview [hidden]{display:none}
#overview button:focus-visible{outline:2px solid #2563eb}
${require('./desktop-style')}
${require('./library-style')}
#library [hidden]{display:none}
#library,#about{max-width:800px}
#library .lib-answer{white-space:pre-wrap}
#welcomeLogin{background:#edf4ff;color:#183459;border:1px solid #d0e2fc;padding:16px 20px;border-radius:16px;margin-bottom:16px}
#guideLogin #welcomeLogin{background:none;border:none;padding:0;margin:8px 0}
#guideLogin #welcomeLogin h2,#guideLogin #loginStatus:not(.updated){display:none}
#welcomeLogin h2{font-size:17px;margin:0}
#welcomeLogin p{font-size:13px;margin:6px 0 13px;line-height:1.55}
#welcomeLogin .btn{background:white;color:#145cc3;margin-right:6px}
#welcomeLogin .btn-primary{background:#1465df;color:white}
#playRate{padding:8px 12px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font:inherit;width:100%}
</style>
</head>
<body>
<div class="app">
  <nav aria-label="主导航">
    <div class="wordmark"><img alt="" width="32" height="32" src="${require('./app-icon')}"><span style="line-height:1.15;font-size:14px">AutoEnglish<br>Copilot</span></div>
<button data-page="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11L12 3l9 8v10h-6v-7H9v7H3Z"/></svg>学习概览</button>
<button data-page="tasks"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5H4v16h16V5h-2 M8 3h8v4H8z M8 14l3 3 5-6"/></svg>任务列表</button>
<button data-page="library"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h5v16H4zM9 4h5v16H9zM14 6l4-1 4 14-4 1z"/></svg>资料库</button>
<button data-page="history"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2"/></svg>运行记录</button>
<button data-page="data"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0"/></svg>数据管理</button>
<button data-page="ai"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 2v6M16 5h6"/></svg>AI 助手</button>
<button data-page="settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z"/></svg>设置</button>

<button data-page="about"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/></svg>关于</button>
    <div id="ver">v1.0.4</div>
  </nav>
  <main>
    <div class="top"><h1 id="title">学习概览</h1>
      <div class="pill" id="pill"><span class="dot"></span><span id="statusText">就绪</span></div>
      <div class="clock" id="clock"></div>

      <button data-act="progress" title="读取平台进度">↻ 刷新进度</button>
      <button class="btn btn-primary" id="btnStart">继续学习</button>
      <button class="btn btn-danger" id="btnStop" hidden disabled>终止</button>
    </div>
        <div id="privacyNotice" hidden style="padding:12px;background:#eef5ff;color:#204368;border-radius:10px;margin-bottom:12px">
          <b>本地数据与隐私</b>　新写入的配置、题库和学习记录在本机加密保存，不上传给维护者。运行日志仅在本次会话显示。浏览器资料和旧文件不在加密范围内。无遥测，不自动检查更新。登录和使用课程时会与课程平台通信。可选 AI 默认关闭，手动咨询或本轮信任 AI 时会将题干、明确关联的题目文字和选项发给所选服务商，并使用对应密钥认证，可能产生费用。
          <button class="linkish" id="privacyOK" disabled>我已了解</button>
        </div>
        <div id="resumeBox" hidden style="padding:12px;background:#fff4dc;border-radius:10px;margin-bottom:12px">
          <span id="resumeText"></span>
          <button class="linkish" id="resumeCheck">恢复范围并核对目录</button>
          <button class="linkish" id="resumeAck">我已核对，解除暂停</button>
        </div>

    <section id="guide" hidden aria-label="新手引导">
      <div class="line"><span>新手引导　<span id="guideStep"></span></span><button id="guideSkip" class="linkish">跳过引导</button></div>
      <div aria-live="polite"><h2 id="guideTitle"></h2><p id="guideText"></p></div>
      <div id="guideLogin"></div>
      <p class="hint" id="guideRisk">AI 默认关闭。启用自动答题辅助后，题干、明确关联的题目文字和选项可能发送至所选服务商并产生费用。目标低于 100% 时会主动选错部分单选题和判断题并提交。</p>
      <div class="guideActions">
        <button class="linkish" id="guideGo"></button>
        <button class="linkish" id="guidePrev">上一步</button>
        <button class="btn btn-primary" id="guideNext">下一步</button>
      </div>
    </section>
    <div id="home" class="page">
      <div id="homeLoginHost"></div>
      <section id="welcomeLogin" hidden aria-label="首次登录">
        <h2>先登录，再选择课程</h2>
        <p id="loginStatus" role="status">点击「登录 WE Learn ↗」打开浏览器，完成登录后回到这里扫描课程。已登录可直接扫描。</p>
        <div><button class="btn btn-primary" id="homeLogin" data-act="login">登录 WE Learn ↗</button>
        <button class="btn" id="homeScan">扫描课程</button></div>
      </section>
      <button id="courseLink" class="linkish">选择课程 ›</button>
      <div class="summary">
        <div id="ring"><span id="ratio">—</span></div>
        <div>平台已确认<b id="confirmed">—</b></div>
        <div>尚未确认<b id="leftCount">—</b></div>
        <div>所选单元估时<b id="duration">—</b></div>
      </div>
      <div class="line"><span id="overviewSummary" role="status">等待本地目录</span>
        <button class="linkish" id="reviewLink" hidden>去核对 ›</button>
        <button class="linkish" id="forecast">重新估时</button></div>
      <div id="forecastText" class="hint"></div>
      <div class="line group"><h2>单元进度</h2><button class="linkish" id="scopeLink">选择单元 ›</button></div>
      <div class="ucell labels"><span>单元</span><span>平台确认进度</span><span></span><span>状态</span><span>操作</span></div>
      <div class="ugrid" id="ugrid"></div>
      <div class="line foot"><span>数据保存在本机</span><span id="flashStatus">AI 辅助未启用</span></div>
    </div>
    <div id="tasks" class="page" hidden>
<div class="sect">
      <div class="sect-hd"><h3>单元</h3><span class="note" id="unitCount">已选 0 个</span></div>
      <div class="chips" id="unitChips"></div>
      <div class="minirow">
        <button class="linkish" id="uAll">全选</button>
        <button class="linkish" id="uInv">反选</button>
        <button class="linkish" id="uNone">清空</button>
      </div>
      <div class="hint" id="unitHint"></div>
    </div>

<div class="line"><h2>任务详情</h2><button class="linkish" id="btnHeat">进度视图</button></div>
      <div class="courseTotal"><strong>平台累计</strong><span id="courseTotal">等待读取目录</span></div>
        <div class="ugrid" id="ugrid"></div>
        <details id="remaining" hidden><summary id="restTitle"></summary><div id="restList"></div></details>
        <div class="heat" id="heat" hidden>
          <h4>单元 × 小节 进度视图<button class="linkish" id="heatClose" style="margin-left:auto">收起</button></h4>
          <div id="heatBody"></div>
          <div id="cellInfo" role="status">选择方格查看小节详情</div>
          <div class="hlegend">
            <span><i style="background:#4c8c66"></i>平台已打勾</span>
            <span><i style="background:#ba6648"></i>未打勾</span>
            <span><i style="background:#dfc27f"></i>需人工 / 跳过</span>
            <span><i style="background:#cf6e62"></i>录入异常</span>
            <span><i style="background:#9671b1"></i>加载异常</span>
            <span><i style="background:#c9cbce"></i>未开放</span>
            <span><i style="background:#e3e4e2"></i>未开始</span>
          </div>
        </div>

    </div>
    <div id="history" class="page" hidden>
    <section class="panel">
      <div class="ph"><h2>运行过程</h2><div class="r"><span id="runMeta"></span></div></div>
      <div class="pb">
        <div class="stats">
          <div class="card"><div class="cl">本轮已处理</div><div class="cv"><span id="sIndex">0</span><small>/ <span id="sTotal">0</span></small></div></div>
          <div class="card ok"><div class="cl">本轮已完成</div><div class="cv" id="sOk">0</div></div>
          <div class="card warn"><div class="cl">需留意</div><div class="cv" id="sWarn">0</div></div>
        </div>
        <div class="accuracyLine" id="accuracyReport" hidden>
          <span id="accuracySummary"></span>
          <label><input type="checkbox" id="belowOnly"> 仅看低于目标</label>
        </div>
        <div id="belowEmpty" class="hint" hidden>暂无低于目标的已评分项目</div>
        <div class="progcard">
          <div class="prog">
            <div class="track"><i id="bar"></i></div>
            <div class="pct" id="pct">0%</div>
          </div>
          <div class="now">
            <span class="badge" id="nowBadge">待开始</span>
            <span class="name" id="curName">选择范围后点「继续学习」</span>
          </div>
        </div>
        <table>
          <thead><tr>
            <th style="width:44px;text-align:right">#</th>
            <th style="width:104px">状态</th>
            <th>题目</th>
            <th style="width:62px;text-align:right">正确率</th>
            <th style="width:54px;text-align:right">用时</th>
          </tr></thead>
          <tbody id="rows"></tbody>
        </table>
        <div class="empty" id="empty"><b>还没有记录</b>开始后会在这里逐项列出结果</div>
      </div>
    </section>

    <section class="panel">
      <div class="ph">
        <h2>日志</h2>
        <div class="r">
          <select aria-label="筛选日志" id="logFilter"><option value="all">全部日志</option><option value="issues">警告与错误</option><option value="bad">仅错误</option></select>
          <label class="switch tool"><input type="checkbox" id="autoScroll"  checked><span>自动滚动</span></label>
          <button class="linkish" id="btnClearLog">清空</button>
        </div>
      </div>
      <div class="logwrap" id="logBox"><div id="log"></div></div>
    </section>

    </div>
    <div id="data" class="page" hidden>
      <div class="menu">
      <button data-act="bank"><span class="glyph">▤</span>答案库统计<span class="tail" id="bankTail"></span></button>
      <button data-act="reset"><span class="glyph">↺</span>清空本地记录</button>
      </div>
    <details class="sect">
      <summary style="cursor:pointer">本地数据 · 备份与迁移</summary>
      <p class="hint">请先退出旧版。选择全新解压的程序目录作为目标。只迁移配置、题库和历史，保留原文件，不迁移登录状态。</p>
      <label for="legacyPath">旧版程序目录或备份文件</label>
      <input id="legacyPath" style="width:100%" placeholder="粘贴本机完整路径" autocomplete="off">
      <button class="linkish" id="legacyPreview">预览迁移</button>
      <div class="hint" id="legacyResult" role="status"></div>
    </details>

    </div>
    ${require('./library-view').pages}
    <div id="ai" class="page" hidden></div>
    <div id="settings" class="page" hidden>
      <section class="sect" id="displayMode">
        <div class="line">
          <div class="segments" role="group" aria-label="界面模式">
            <button id="basicMode" disabled aria-pressed="true">普通模式</button>
            <button id="advancedMode" disabled aria-pressed="false">高级模式</button>
          </div>
          <button id="guideOpen" class="linkish">重看新手引导</button>
        </div>
        <p class="hint" id="displayHelp"></p>
      </section>
      <div class="menu"><button data-act="login">登录 WE Learn ↗</button></div><p class="hint" id="settingsLoginStatus" role="status">在浏览器中完成登录，再点击下方「扫描课程」。</p>
<div class="sect">
      <div class="sect-hd"><h3>课程</h3><span class="note" id="courseNote"></span></div>
      <button class="linkish" id="btnScan">扫描课程</button>
      <div class="courses" id="courseList"></div>
      <div class="hint">换学期 / 换课程时点上面扫描，再点选一门即可切换，选择会自动保存。</div>
    </div>

<div class="sect">
      <div class="sect-hd"><h3>作答范围</h3></div>
      <div class="modes" id="modes">
        <button class="mode" data-mode="both" aria-pressed="true">
          <span class="radio"><i></i></span>
          <span>
            <span class="mt">主客观都做<span class="tag-sel" hidden>已选</span></span>
            <span class="md">本轮信任 AI 时，问答题缺答案或不匹配会自动请求 AI</span>
          </span>
        </button>
        <button class="mode" data-mode="objective" aria-pressed="false">
          <span class="radio"><i></i></span>
          <span>
            <span class="mt">只做客观题<span class="tag-sel" hidden>已选</span></span>
            <span class="md">含问答框的页面整页跳过，速度更快</span>
          </span>
        </button>
      </div>
      <div class="hint" id="modeHint"></div>
    </div>

<div class="sect">
      <div class="sect-hd"><h3>运行参数</h3></div>
      <div class="grid2">
        <div class="field">
          <label for="playRate">音视频倍速</label>
          <select id="playRate"><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1× 原速</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="1.75">1.75×</option><option value="2">2×</option></select>
        </div>
        <div class="field">
          <label for="minutes">本次运行上限</label>
          <div class="inp"><input id="minutes" type="number" min="1" max="600" step="5" value="30"><span class="unit">分钟</span></div>
        </div>
      </div>
      <p class="hint" id="basicSummary"></p>
    </div>
    <div id="advancedSettings" hidden>
      <section class="sect">
        <div class="sect-hd"><h3>高级运行参数</h3></div>
        <div class="grid2">
        <div class="field">
          <label for="settle">提交后停留</label>
          <div class="inp"><input id="settle" type="number" min="0" max="120" step="1" value="5"><span class="unit">秒</span></div>
        </div>
      </div>
      <div class="grid2" style="margin-top:9px">
        <div class="field">
          <label for="maxItems">单日题量上限</label>
          <div class="inp"><input id="maxItems" type="number" min="0" max="500" step="5" value="0"><span class="unit">项</span></div>
        </div>
        <div class="field">
          <label for="stopAt">进度阈值</label>
          <div class="inp"><input id="stopAt" type="number" min="0" max="100" step="5" value="0"><span class="unit">%</span></div>
        </div>
      </div>
      <div class="hint">提交成功、题目锁上后再停留这么久，用于计分。单日上限 / 进度阈值填 0 表示不限制，达到即自动停止。</div>
      <div class="natbox">
        <label class="switch"><input type="checkbox" id="natural"><span class="natlbl">自然停留模式</span></label>
        <div class="hint" id="naturalHint">开启后，提交前将在设定区间内随机停留。音视频倍速独立设置。</div>
        <div class="grid2" id="naturalCfg" hidden>
          <div class="field">
            <label for="natMin">最短停留</label>
            <div class="inp"><input id="natMin" type="number" min="5" max="600" step="5" value="15"><span class="unit">秒</span></div>
          </div>
          <div class="field">
            <label for="natMax">最长停留</label>
            <div class="inp"><input id="natMax" type="number" min="10" max="900" step="5" value="240"><span class="unit">秒</span></div>
          </div>
        </div>
      </div>
      </section>
      <section class="sect" id="accuracySettings">
        <div class="sect-hd"><h3>目标正确率</h3><button class="linkish" id="resetTarget">恢复 100%</button></div>
        <div class="accuracyLine">
          <input type="range" id="targetSlider" aria-label="目标正确率" min="0" max="100" value="100">
          <label><input type="number" id="targetDefault" aria-label="课程默认正确率" required min="0" max="100" step="1" value="100"> %</label>
        </div>
        <div class="accuracyLine">
          <label>可控题量示例 <input type="number" min="1" max="10000" required step="1" value="20" id="sampleSize"></label>
          <output id="accuracyExample" for="targetDefault sampleSize"></output>
        </div>
        <p class="hint">按课程保存。低于 100% 时，会在本轮未作答且答案明确的单选和判断题中主动选错部分题目。按累计题数取最近整数，平台实际得分可能不同。</p>
      </section>
      <section class="sect" id="flash">
        <h3>AI 设置中心</h3>
        ${require('./provider-picker').markup}
        <div style="margin:14px 0;padding:14px;border:1px solid #87b8ed;border-radius:12px;background:rgba(50,140,245,.06)">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <label for="dailyLimit" style="font-weight:600">每日 AI 预算上限 <span id="budgetCurrency"></span></label>
            <input id="dailyLimit" type="number" required style="width:110px;font-size:16px">
            <button id="saveLimit" class="btn btn-primary" disabled>保存上限</button>
          </div>
          <p class="hint" role="status" id="budgetStatus"></p>
          <p class="hint">手动与自动调用共用。按本地预留和已知费用估算控制，单次请求可能超出剩余额度，以服务商账单为准。</p>
        </div>
        <p class="hint">可选功能。保存不会联网或开启 AI。每家服务商单独保存密钥并统计费用，同一服务商的密钥由本目录所有课程共用，由当前 Windows 用户加密保存。</p>
        <label for="saveKey" id="keyState">正在读取密钥状态…</label>
        <input type="password" id="saveKey" autocomplete="new-password" spellcheck="false" maxlength="200" placeholder="输入要保存的 API Key">
        <p><button class="btn btn-primary" id="saveAI">加密保存</button>
        <button class="btn" id="deleteAI" disabled>删除密钥</button></p>
        <h3>费用统计 <button class="linkish" id="refreshAI">刷新</button></h3>
        <div id="aiStats" style="white-space:pre-line;line-height:1.8;font-variant-numeric:tabular-nums" role="status"></div>
        <p class="hint">按所选服务商加密汇总本目录各课程及历次密钥的用量。按返回的 Token 数量和参考单价估算，未精确计入折扣或缓存写入费，缺少用量的请求不计入金额。以官方账单为准。</p>
        <p class="hint"><span id="reserveHint"></span>失败仍占用预留额度。按北京时间零点重置。</p>
        <label class="switch"><input type="checkbox" id="trustDefault" autocomplete="off">默认信任 AI · <span id="trustService"></span></label>
        <p class="hint">按课程和服务商分别记住选择。开始任务前可取消本轮信任。题库缺失、冲突或选项不匹配时，允许发送题干、明确关联的题目文字与选项并自动采用有效回答，可能答错或产生费用。</p>
        <label class="switch" style="vertical-align:middle;margin-right:8px"><input type="checkbox" id="flashOn" aria-describedby="manualHint" autocomplete="off">手动讲解</label>
        <span class="hint" id="manualHint" style="display:inline-block;vertical-align:middle;margin-top:14px">AI 给出答案和解析，由你决定是否采纳。不会自动提交。</span>
        <div id="flashPanel" hidden>
          <p>仅发送下方题目、固定讲解指令，并使用你的密钥向 <strong id="manualService"></strong> 官方 API 认证。请先移除个人信息。手动讲解不会写入题库或提交答案。</p>
          <label for="flashKey">临时 API Key · 留空使用已保存密钥，发送后清空输入框</label>
          <input id="flashKey" type="password" autocomplete="new-password" maxlength="200" spellcheck="false">
          <label for="flashText">题目和选项 · 最多 4000 字节</label>
          <textarea rows="5" id="flashText" maxlength="4000" autocomplete="off" spellcheck="false"></textarea>
          <p class="hint">只发送到当前服务商，失败不会转给其他服务商。</p>
          <label><input type="checkbox" autocomplete="off" id="flashConsent">我确认本次发送并接受可能产生的费用</label>
          <p><button id="flashAsk" class="btn btn-primary">发送并获取讲解</button></p>
          <div id="flashResult" role="status"></div>
        </div>
      </section>
    </div>
      <button id="btnExit" class="linkish">退出程序</button>
    </div>
  </main>
</div>

<div class="toast" id="toast"></div>
<div class="mask" id="mask">
  <div class="dlg">
    <h4 id="dlgTitle">确认</h4>
    <p id="dlgText"></p>
    <div id="trustBox" hidden>
      <label class="accuracyLine">本轮目标正确率
        <span><input type="number" id="runTarget" required min="0" max="100" step="1" value="100"> %</span>
      </label>
      <p class="hint" id="targetNotice">100% 时不主动选错。仅本轮生效。</p>
      <label class="switch"><input type="checkbox" autocomplete="off" id="trustRun">本轮信任 AI</label>
      <div id="trustDetails" hidden>
        <p>遇到缺失或不匹配时，以你的密钥向 <strong id="runService"></strong> 发送题干、明确关联的题目文字和选项，自动采用并随任务提交。答案可能有误。<span id="runReserve"></span>实际费用以账单为准。</p>
        <label for="runKey">临时 API Key · 仅本轮使用，留空使用已保存密钥</label>
        <input type="password" autocomplete="new-password" id="runKey" maxlength="200" spellcheck="false">
      </div>
    </div>
    <div class="dacts">
      <button class="btn btn-ghost" id="dlgNo">取消</button>
      <button class="btn btn-primary" id="dlgYes">确定</button>
    </div>
  </div>
</div>

<script>
(function(){
  var $ = function(id){ return document.getElementById(id); };
  var S = {running:false};
  var onPage=(${require('./library-view').installLibrary})($,post);
  function navigate(id){
    onPage(id);
    // Keep one set of controls and preserve the current draft across both entrances.
    if(id==='ai'||id==='settings'){
      var host=id==='ai'?$('ai'):$('advancedSettings');
      if($('flash').parentNode!==host)host.appendChild($('flash'));
    }
    document.querySelectorAll('.page').forEach(function(page){page.hidden=page.id!==id;});
    document.querySelectorAll('[data-page]').forEach(function(button){
      var active=button.dataset.page===id;
      button.setAttribute('aria-current',active?'page':'false');
      if(active)$('title').textContent=button.textContent;
    });
    placeLogin();
    document.querySelector('main').scrollTop=0;
    if(id==='history' && $('autoScroll').checked)$('logBox').scrollTop=$('logBox').scrollHeight;
  }
  document.querySelectorAll('[data-page]').forEach(function(button){
    button.onclick=function(){navigate(button.dataset.page);};
  });
  $('scopeLink').onclick=function(){navigate('tasks');};
  $('courseLink').onclick=function(){navigate('settings');};
  navigate('home');
  var focusUnit=null;
  $('ugrid').onclick=function(e){
    var button=e.target.closest('[data-detail]');
    if(!button)return;
    navigate('tasks');
    focusUnit=button.dataset.detail;
    showHeat();
  };
  var OK = {submitted:1, passive:1, locked:1, platform_done:1};
  var BAD = {error:1, launch_fail:1, load_fail:1, no_body:1, incomplete:1, map_fail:1, no_submit:1};
  var ATTENTION = {unknown_structure:1, need_answer:1, subjective_skip:1, manual:1, writing:1, incomplete:1, map_fail:1, no_submit:1, error:1, launch_fail:1, load_fail:1, no_body:1, not_recorded:1, unverified:1};
  var SHORT = {
    done:'平台已打勾', platform_done:'平台已打勾', platform_blocked:'平台暂未开放', unknown_structure:'题型待核实',
    submitted:'已提交', passive:'仅学习', locked:'已完成', not_recorded:'平台暂未打勾', unverified:'平台进度待核实',
    writing:'写作/口语', need_answer:'缺答案', subjective_skip:'问答页跳过',
    manual:'需人工', incomplete:'有空未填', map_fail:'答案未匹配',
    no_submit:'无提交按钮', launch_fail:'打开失败', load_fail:'加载失败',
    no_body:'页面异常', error:'异常', aborted:'已终止'
  };
  var unitIds = [], prefs = '', activeCell = '';
  function pref(name){ return 'autolearn.' + prefs + '.' + name; }
  function percent(a,b){ return b ? Math.floor(a*10000/b)/100 : 0; }
  var lastLogs = [];

  function post(url, body){
    return fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body||{})})
      .then(function(r){ return r.json().catch(function(){ return {}; }); })
      .catch(function(){ return {ok:false, error:'连接已断开，请重开程序'}; });
  }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];
    });
  }

  // ---------- 轻提示 ----------
  var toastTimer = null;
  function toast(msg, bad){
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.className = 'toast'; }, 2600);
  }

  // ---------- 确认框 ----------
  var pending = null;
  function confirmBox(title, text, okText, onOk){
    $('dlgTitle').textContent = title;
    $('dlgText').textContent = text;
    $('dlgYes').textContent = okText || '确定';
    pending = onOk;
    $('mask').classList.add('on');
    $('dlgYes').focus();
  }
  function closeBox(){ $('trustBox').hidden=true; $('runKey').value=''; $('mask').classList.remove('on'); pending = null; }
  $('dlgNo').onclick = closeBox;
  $('dlgYes').onclick = function(){
    var f=pending, key='';
    if(!$('trustBox').hidden && !$('runTarget').reportValidity())return;
    if(!$('trustBox').hidden && $('trustRun').checked){
      key=$('runKey').value.trim();
      if(!key&&savedAI)key=null;
      else if(!/^[A-Za-z0-9_-]{12,200}$/.test(key)){
        $('runKey').focus();
        return toast('请填写所选服务商的 API Key',true);
      }
    }
    closeBox();
    if(f)f(key);
  };
  $('mask').onclick = function(e){ if (e.target === this) closeBox(); };

  // ---------- 日志 ----------
  var logBox = $('logBox'), logInner = $('log');
  $('logFilter').onchange=function(){logInner.dataset.filter=this.value;};
  function addLog(line, level){
    lastLogs.push(line); if(lastLogs.length>1200) lastLogs.shift();
    var follow = $('autoScroll').checked;
    var atBottom = logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 40;
    var ln = document.createElement('div');
    ln.className = 'ln';
    var m = String(line).match(/^\\[([^\\]]+)\\]\\s*([\\s\\S]*)$/);
    var t = m ? m[1] : '';
    var body = m ? m[2] : String(line);
    if (level === 'error' || BADTEST(body)) ln.className = 'ln bad';
    else if (level === 'warn' || /\\[WARN\\]/.test(body)) ln.className = 'ln warn';
    else if (GOODTEST(body)) ln.className = 'ln good';
    ln.innerHTML = (t ? '<span class="t">' + esc(t) + '</span>' : '') + '<span class="m">' + esc(body) + '</span>';
    logInner.appendChild(ln);
    while (logInner.childNodes.length > 1200) logInner.removeChild(logInner.firstChild);
    if (follow && atBottom) logBox.scrollTop = logBox.scrollHeight;
  }
  function BADTEST(s){ return /异常|失败|ERROR|ABORT|未就绪|断开/.test(s); }
  function GOODTEST(s){ return /已提交|登录状态有效|=== 本次处理结束 ===|100%/.test(s); }

  // ---------- 状态渲染 ----------
  function setDisabled(on){
    $('btnStart').disabled = on;
    $('btnStop').disabled = !on;
    $('btnStop').hidden=!on;
    $('btnStart').hidden=on;
    $('playRate').disabled = on;
    $('minutes').disabled = on;
    $('settle').disabled = on;
    $('natural').disabled = on;
    $('natMin').disabled = on;
    $('natMax').disabled = on;
    $('maxItems').disabled = on;
    $('stopAt').disabled = on;
    loginControls(on);
    var i, els;
    els = document.querySelectorAll('#unitChips button');
    for (i = 0; i < els.length; i++) els[i].disabled = on;
    els = document.querySelectorAll('#modes button');
    for (i = 0; i < els.length; i++) els[i].disabled = on;
    els = document.querySelectorAll('#courseList .crow');
    for (i = 0; i < els.length; i++) els[i].disabled = on;
    $('uAll').disabled = on; $('uInv').disabled = on; $('uNone').disabled = on;
  }

  function render(st){
    var finished = S.running && !st.running;
    var refreshed = (S.phase==='preparing' && st.phase!=='preparing');
    var changed = (S.items||[]).length !== (st.items||[]).length;
    S = st || {running:false};
    if (finished || refreshed || changed || (st.unitsProgress||[]).length && !unitIds.length) loadHeat();
    var running = !!S.running;
    setDisabled(running);

    var pill = $('pill'), txt = $('statusText');
    pill.className = 'pill';
    if (running){
      pill.className = 'pill run';
      txt.textContent = S.phase === 'preparing' ? '准备中' : (S.phase === 'finishing' ? '收尾中' : '运行中');
    } else if (S.stopReason) {
      txt.textContent = /终止/.test(S.stopReason) ? '已终止' : '已结束';
    } else {
      txt.textContent = S.total ? '已结束' : '就绪';
    }
    if (!running) $('clock').textContent = '';

    var items = S.items || [];
    var total = S.total || 0;
    var idx = items.length;

    $('sIndex').textContent = idx;
    $('sTotal').textContent = total;
    var ok = 0, warn = 0;
    for (var i = 0; i < items.length; i++){
      if (OK[items[i].status]) ok++;
      if (ATTENTION[items[i].status]) warn++;
    }
    $('sOk').textContent = ok;
    $('sWarn').textContent = warn;

    var pct = total ? percent(idx,total) : 0;
    $('bar').style.width = pct + '%';
    $('pct').textContent = pct + '%';

    var badge = $('nowBadge'), name = $('curName');
    if (S.current){ badge.textContent = '正在处理'; name.textContent = S.current.name; }
    else if (running){ badge.textContent = S.phase === 'preparing' ? '准备中' : '收尾中'; name.textContent = '正在准备浏览器与目录…'; }
    else if (total){ badge.textContent = '本轮结束'; name.textContent = S.stopReason || '共处理 ' + items.length + ' 项'; }
    else { badge.textContent = '待开始'; name.textContent = '选择范围后点「继续学习」'; }

    // 单元完成度
    var up = S.unitsProgress || [];
    if (up.length) updateUnits(up.map(function(row){return row.unit;}));
    var accuracy=S.accuracy;
    $('accuracyReport').hidden=!accuracy || (!S.startedAt && !items.length);
    if($('accuracyReport').hidden || $('accuracyReport').dataset.round!==String(S.startedAt)){
      $('belowOnly').checked=false;
      $('accuracyReport').dataset.round=String(S.startedAt);
    }
    if(accuracy)$('accuracySummary').textContent='目标 '+accuracy.target+'% · '+
      (accuracy.count?'已评分 '+accuracy.count+' 项均值 '+accuracy.average+'% · 低于目标 '+accuracy.below+' 项':'暂无评分');
    filterScores();
    // 逐项表
    var frag = document.createDocumentFragment();
    for (var k = 0; k < items.length; k++){
      var it = items[k];
      var tr = document.createElement('tr');
      var validScore=Number.isFinite(it.acc) && it.acc>=0 && it.acc<=100;
      if(validScore && accuracy && it.acc<accuracy.target)tr.className='belowTarget';
      var kind = OK[it.status] ? 'ok' : (BAD[it.status] ? 'bad' : (ATTENTION[it.status] ? 'warn' : ''));
      tr.innerHTML = '<td class="idx">' + it.i + '</td>'
        + '<td><span class="badge2 ' + kind + '" title="' + esc(it.text || it.status) + '"><i></i>'
        + esc(it.reason && it.text || SHORT[it.status] || it.text || it.status) + '</span></td>'
        + '<td title="' + esc(it.name) + '">' + esc(it.name) + '</td>'
        + '<td class="num">' + (validScore ? it.acc + '%' : '—') + '</td>'
        + '<td class="num">' + (it.sec == null ? '—' : it.sec + 's') + '</td>';
      frag.appendChild(tr);
    }
    $('rows').innerHTML = '';
    $('rows').appendChild(frag);
    $('empty').style.display = items.length ? 'none' : 'block';
    $('empty').innerHTML = running ? '<b>正在处理第一项</b>结果会逐条出现在这里' : '<b>还没有记录</b>开始后会在这里逐项列出结果';

    var meta = [];
    if (S.mode) meta.push(S.mode === 'objective' ? '只做客观题' : '主客观都做');
    if (total) meta.push('共 ' + total + ' 项待处理');
    if (S.stopReason) meta.push(S.stopReason);
    $('runMeta').textContent = meta.join(' · ');
  }

  // ---------- 计时 ----------
  setInterval(function(){
    if (!S.running || !S.startedAt){ return; }
    var s = Math.max(0, Math.round((Date.now() - S.startedAt) / 1000));
    var m = Math.floor(s / 60), ss = s % 60;
    $('clock').textContent = m + ':' + (ss < 10 ? '0' + ss : ss);
  }, 1000);

  // ---------- 控件 ----------
  function updateUnits(ids, selection){
    var next=Array.from(new Set(ids.map(Number).filter(function(n){return Number.isSafeInteger(n)&&n>0;}))).sort(function(a,b){return a-b;});
    if (!selection && unitIds.join(',')===next.join(',')) return;
    var chosen=selection || selectedUnits();
    unitIds=next;
    buildChips();
    chipsOn(chosen);
  }
  function buildChips(){
    var box = $('unitChips');
    box.textContent='';
    for (var i=0;i<unitIds.length;i++){
      var n=unitIds[i];
      var b = document.createElement('button');
      b.className = 'chip'; b.disabled=!!S.running;
      b.textContent = n;
      b.setAttribute('data-unit', n);
      b.setAttribute('aria-pressed', 'false');
      b.onclick = function(){
        if (this.disabled) return;
        var on = this.getAttribute('aria-pressed') === 'true';
        this.setAttribute('aria-pressed', on ? 'false' : 'true');
        syncUnits();
      };
      box.appendChild(b);
    }
  }
  function chipsOn(units){
    var els = document.querySelectorAll('#unitChips button');
    for (var i = 0; i < els.length; i++){
      var n = Number(els[i].getAttribute('data-unit'));
      els[i].setAttribute('aria-pressed', units.indexOf(n) >= 0 ? 'true' : 'false');
    }
    syncUnits();
  }
  function selectedUnits(){
    var out = [], els = document.querySelectorAll('#unitChips button[aria-pressed=true]');
    for (var i = 0; i < els.length; i++) out.push(Number(els[i].getAttribute('data-unit')));
    return out.sort(function(a,b){ return a-b; });
  }
  function syncUnits(){
    var u = selectedUnits();
    if(window.appInstance)preview();
    $('scopeLink').textContent='已选 '+u.length+' 个单元 ›';
    $('unitCount').textContent = '已选 ' + u.length + ' 个';
    $('unitHint').innerHTML = u.length
      ? '范围：<b>Unit ' + u.join('、') + '</b>'
      : '<b>至少选择一个单元</b>才能开始';
    try { window.localStorage.setItem(pref('units'), JSON.stringify(u)); } catch (e) {}
  }
  $('uAll').onclick = function(){ chipsOn(unitIds); };
  $('uNone').onclick = function(){ chipsOn([]); };
  $('uInv').onclick = function(){
    var cur = selectedUnits(), out = [];
    out=unitIds.filter(function(n){return cur.indexOf(n)<0;});
    chipsOn(out);
  };

  function setMode(m){
    var els = document.querySelectorAll('#modes button');
    for (var i = 0; i < els.length; i++){
      var on = els[i].getAttribute('data-mode') === m;
      els[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      var tag = els[i].querySelector('.tag-sel');
      if (tag) tag.hidden = !on;
    }
    $('modeHint').innerHTML = m === 'objective'
      ? '跳过所有包含问答框的页面，只做选择 / 判断 / 填空。'
      : '问答页会用答案库或平台答案作答；缺答案的页面不会提交。';
    try { window.localStorage.setItem(pref('mode'), m); } catch (e) {}
  }
  function curMode(){
    var b = document.querySelector('#modes button[aria-pressed=true]');
    return b ? b.getAttribute('data-mode') : 'both';
  }

  var modeEls = document.querySelectorAll('#modes button');
  for (var i = 0; i < modeEls.length; i++){
    modeEls[i].onclick = function(){ if (!this.disabled) setMode(this.getAttribute('data-mode')); };
  }

  function setNatural(on){
    $('natural').checked = !!on;
    $('naturalCfg').hidden = !on;
    $('naturalHint').innerHTML = on
      ? '已开启，提交前将在下方区间内随机停留。音视频倍速保持不变。'
      : '开启后，提交前将在设定区间内随机停留。音视频倍速独立设置。';
    try { window.localStorage.setItem(pref('natural'), on ? '1' : '0'); } catch (e) {}
  }
  $('natural').onchange = function(){ setNatural(this.checked);preview(); };

  // ---------- v1.9 课程扫描 / 切换 ----------
  function courseNote(){
    $('courseNote').textContent = window._cfgCourse ? ('cid=' + window._cfgCourse) : '请登录后扫描课程';
  }
  function renderCourses(list, curCid){
    var box = $('courseList');
    box.innerHTML = '';
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++){
      (function(co){
        var b = document.createElement('button');
        b.className = 'crow' + (co.cid === curCid ? ' on' : '');
        b.innerHTML = '<span class="dot2"></span><span class="cn" title="' + esc(co.name) + '">' + esc(co.name) + '</span><span class="ci">cid=' + esc(co.cid) + '</span>';
        b.onclick = function(){
          if (this.disabled) return;
          post('/api/use_course', {cid: co.cid, classId: co.classId, name: co.name}).then(function(r){
            if (r && r.ok){
              window.location.reload();
            } else toast((r && r.error) || '切换失败', true);
          });
        };
        box.appendChild(b);
      })(list[i]);
    }
  }
  var loginPending=false;
  function loginControls(on){
    document.querySelectorAll('[data-act="login"],#btnScan,#homeScan').forEach(function(el){el.disabled=!!(on||loginPending);});
  }
  function loginStatus(message){
    $('loginStatus').classList.add('updated');
    $('loginStatus').textContent=message;
    $('settingsLoginStatus').textContent=message;
  }
  $('homeScan').onclick=function(){
    if(this.disabled)return;
    navigate('settings');
    $('btnScan').scrollIntoView({block:'center'});
    $('btnScan').click();
  };
  $('btnScan').onclick = function(){
    if (this.disabled) return;
    loginPending=true;loginControls(true);loginStatus('正在读取课程列表…');
    this.textContent = '扫描中…';
    post('/api/scan_courses').then(function(r){
      loginPending=false;loginControls(S.running);
      loginStatus(r?.ok&&r.courses?.length?'已扫描到课程，请在「设置 → 课程」中选择。':r?.error||'未找到课程，请在浏览器完成登录后重试。');
      $('btnScan').textContent = '扫描课程';
      if (r && r.ok){
        renderCourses(r.courses, window._cfgCourse);
        if (r.courses && r.courses.length) toast('识别到 ' + r.courses.length + ' 门课程');
        else toast('未识别到课程链接，请确认已登录后重试', true);
      } else toast((r && r.error) || '扫描失败', true);
    });
  };

  // ---------- v1.9 进度热力图 ----------
  var heatRequest = 0;
  function showDetail(key,cell,unit){
    activeCell=key;
    var info=['U'+unit+' · '+cell.name,'状态：'+((cell.state===cell.local&&cell.diagnostic)||SHORT[cell.state]||'未开始')];
    if(cell.local) info.push('本地记录：'+(cell.diagnostic||SHORT[cell.local]||cell.local));
    if(cell.acc!=null) info.push('正确率：'+cell.acc+'%');
    if(cell.lastScore!=null) info.push('历史正确率：'+cell.lastScore+'%（仅供排查）'+(cell.lastScoreAt?' · '+cell.lastScoreAt:''));
    if(cell.day) info.push(cell.day+' 普通尝试 '+(cell.tries||0)+' 次 · 技术故障 '+(cell.techTries||0)+' 次');
    if(cell.at) info.push('记录时间：'+String(cell.at));
    $('cellInfo').textContent=info.join('\\n');
    document.querySelectorAll('.hcell').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.key===key));});
  }
  function loadHeat(){
    var request = ++heatRequest;
    fetch('/api/heatmap').then(function(r){ return r.json(); }).then(function(d){
      if (request !== heatRequest) return;
      var body = $('heatBody');
      if (d.error){body.textContent=d.error;return;}
      var units=d.units||[], remaining=[], selected=null;
      body.textContent='';
      units.forEach(function(u){
        var row=document.createElement('div'),title=document.createElement('span'),group=document.createElement('span');
        row.className='hrow'; title.className='hl'; title.textContent='U'+u.unit; group.className='hcells';
        u.cells.forEach(function(cell,i){
          var key=u.unit+'-'+(cell.id||cell.idx||i+1),b=document.createElement('button');
          var label=cell.name+'（'+((cell.state===cell.local&&cell.diagnostic)||SHORT[cell.state]||'未开始')+'）';
          b.className='hcell '+cell.state; b.dataset.key=key;
          b.title=label; b.setAttribute('aria-label',label);
          b.onclick=function(){showDetail(key,cell,u.unit);};
          group.appendChild(b);
          if(activeCell===key) selected=b;
          if(cell.platform==='open' && !OK[cell.state]) remaining.push('U'+u.unit+' · '+label);
        });
        row.append(title,group); body.appendChild(row);
        if(String(u.unit)===focusUnit){
          focusUnit=null;
          row.classList.add('highlight');
          row.scrollIntoView({block:'center'});
          var first=group.querySelector('button');
          if(first)first.focus({preventScroll:true});
        }
      });
      if(focusUnit!==null){focusUnit=null;toast('未找到该单元，请刷新进度',true);}
      if(!units.length) body.textContent='暂无目录数据，请读取平台进度';
      if(selected) selected.click();
      else $('cellInfo').textContent='选择方格查看小节详情';
      $('remaining').hidden=!units.length;
      $('restTitle').textContent='已开放且未完成 · '+remaining.length+' 项';
      $('restList').textContent='';
      remaining.forEach(function(line){var el=document.createElement('div');el.textContent=line;$('restList').appendChild(el);});
    }).catch(function(){});
  }
  $('btnHeat').onclick = function(){
    var el = $('heat');
    el.hidden = !el.hidden;
    if (!el.hidden) loadHeat();
  };
  $('heatClose').onclick = function(){ $('heat').hidden = true; };
  // 继续学习 / 检查目录时自动展开进度视图（可手动收起）
  function showHeat(){
    var el = $('heat');
    if (el.hidden){ el.hidden = false; loadHeat(); }
    else loadHeat(); // 已展开则刷新一次数据
  }

  ${require('./provider-picker').script}
  var savedAI=false, aiSeq=0, flashSeq=0, service;
  var services=${JSON.stringify(['deepseek','qwen','openai'].map(id=>require('./providers').provider(id)))};
  function trustPref(){return pref(service.id==='deepseek'?'trustAI':'trustAI.'+service.id);}
  function amount(spent){
    return service.symbol+(spent/(service.id==='openai'?1000:100)).toFixed(service.id==='openai'?3:2);
  }
  function changeService(id){
    service=services.find(function(s){return s.id===id;});
    savedAI=false;
    $('flashKey').placeholder=$('runKey').placeholder='请填写 API Key';
    flashSeq++;
    $('saveKey').value=$('flashKey').value=$('runKey').value='';
    $('flashResult').textContent='';
    $('flashAsk').disabled=false;
    $('deleteAI').disabled=true;
    $('keyState').textContent=$('aiStats').textContent='读取中…';
    $('trustService').textContent=$('manualService').textContent=$('runService').textContent=service.label;
    $('budgetCurrency').textContent=service.symbol;
    $('dailyLimit').value='';
    $('dailyLimit').min=service.id==='openai'?'0.002':'0.02';
    $('dailyLimit').step=service.id==='openai'?'0.001':'0.01';
    $('saveLimit').disabled=true;
    $('budgetStatus').textContent=$('reserveHint').textContent=$('runReserve').textContent='正在读取预算…';
    resetConsent();
    $('trustDefault').checked=false;
    try{$('trustDefault').checked=!!prefs&&localStorage.getItem(trustPref())==='1';}catch(e){}
    showTrust();
    updateAI('status');
  }
  function usageLine(title,row){
    var missing=row.manual+row.automatic-row.known;
    return title+'估算 '+service.symbol+(row.units/1e8).toFixed(8)+' · 手动 '+row.manual+' 次 · 自动 '+row.automatic+
      ' 次 · 输入 / 输出 '+row.input+' / '+row.output+' Token · 用量未知 '+missing+' 次';
  }
  async function updateAI(action,key){
    if(action!=='status'){
      resetConsent();
      $('saveAI').disabled=$('deleteAI').disabled=$('refreshAI').disabled=$('aiProvider').disabled=true;
    }else if($('saveAI').disabled)return;
    var seq=++aiSeq;
    $('saveLimit').disabled=true;
    var state=await post('/api/ai-'+action,action==='limit'?{provider:service.id,limit:key}:{provider:service.id,key:key});
    if(action!=='status'){
      $('saveAI').disabled=$('refreshAI').disabled=$('aiProvider').disabled=false;
      $('deleteAI').disabled=!savedAI;
      resetConsent();
    }
    if(seq!==aiSeq)return;
    if(!state?.ok){
      if(action==='status'){
        savedAI=false;
        $('flashKey').placeholder=$('runKey').placeholder='请填写 API Key';
        $('keyState').textContent=$('aiStats').textContent='读取失败，请刷新';
      }
      return toast(state?.error||'操作失败',true);
    }
    savedAI=!!state.saved;
    $('keyState').textContent=state.locked?'密钥不可读，可重新保存或删除':savedAI?'已加密保存 · 再次保存将替换':'未保存密钥';
    $('deleteAI').disabled=!savedAI&&!state.locked;
    $('flashKey').placeholder=$('runKey').placeholder=savedAI?'已保存，可留空':'请填写 API Key';
    var s=state.stats;
    $('saveLimit').disabled=!s;
    $('dailyLimit').value=s?s.limit/(service.id==='openai'?1000:100):'';
    $('budgetStatus').textContent=s?(action==='limit'?'已保存 · ':'')+'今日已预留 '+amount(s.spent)+' / '+amount(s.limit)+' · '+(service.id==='qwen'?'深度思考':'思考等级 High'):'无法读取预算';
    $('reserveHint').textContent=$('runReserve').textContent=s?'本服务商手动与自动共享每日 '+amount(s.limit)+' 预留额度，每次预留 '+amount(2)+'。':'无法读取预算。';
    $('aiStats').textContent=s?usageLine('今日',s.today)+'\\n'+usageLine('累计',s.total)+
      '\\n今日已预留 '+amount(s.spent)+' / '+amount(s.limit):'无法读取费用记录';
    if(action!=='status')resetConsent();
  }
  $('saveLimit').onclick=function(){
    if(!$('dailyLimit').reportValidity())return;
    updateAI('limit',Math.round($('dailyLimit').valueAsNumber*(service.id==='openai'?1000:100)));
  };
  $('refreshAI').onclick=function(){updateAI('status');};
  $('saveAI').onclick=function(){
    var key=$('saveKey').value.trim();
    $('saveKey').value='';
    updateAI('save',key);
  };
  $('deleteAI').onclick=function(){
    confirmBox('删除本地密钥','保留费用统计。此操作不会注销官方 API Key。','删除',function(){updateAI('delete');});
  };
  installProviderPicker($,changeService);
  function resetConsent(){ $('flashConsent').checked=false; }
  $('flashKey').oninput=$('flashText').oninput=resetConsent;
  $('flashOn').onchange=function(){
    var enabled=this.checked;
    showTrust();
    $('flashPanel').hidden=!enabled;
    resetConsent();
    if(!enabled){
      flashSeq++;
      $('flashKey').value=$('flashText').value=$('flashResult').textContent='';
      $('flashAsk').disabled=false;
    }
  };
  $('flashAsk').onclick=async function(){
    if(!$('flashOn').checked || !$('flashConsent').checked)return toast('请先确认本次发送',true);
    var seq=++flashSeq;
    this.disabled=true;
    $('flashResult').textContent='正在请求 '+service.label+'…';
    var question={provider:service.id,key:$('flashKey').value.trim(),text:$('flashText').value,consent:true};
    if(!question.key&&savedAI)question.useSaved=true;
    var pendingAnswer=post('/api/flash',question);
    $('flashKey').value='';
    resetConsent();
    var result=await pendingAnswer;
    if(seq!==flashSeq)return;
    updateAI('status');
    this.disabled=false;
    $('flashResult').textContent=(result.ok?service.label+' · 参考讲解\\n'+result.answer:(result.error||'请求失败')+(result.partial?' · 不完整内容 '+result.partial:''))+
      (result.spent?'\\n今日已预留 '+amount(result.spent):'');
  };

  $('legacyPreview').onclick=async function(){
    const path=$('legacyPath').value.trim().replace(/^"|"$/g,'');
    const message=$('legacyResult');
    const restore=path.toLowerCase().endsWith('.albackup');
    message.textContent='正在核对文件…';
    const plan=await post('/api/migration-preview',{path:path,restore:restore});
    if(!plan.ok){message.textContent=plan.error||'预览失败';return;}
    message.textContent=plan.files.length+' 个文件 · '+Array.from(new Set(plan.files)).join('、');
    confirmBox(restore?'恢复加密备份':'备份并迁移','共 '+plan.files.length+' 个文件。备份保存在 backups，绑定本机 Windows 用户。请勿删除旧版原件。','确认迁移',async function(){
      message.textContent='正在备份和验证…';
      const result=await post('/api/migration-apply',{token:plan.token});
      if(!result.ok){message.textContent=result.error||'迁移失败';return;}
      confirmBox('迁移成功','已验证备份 '+result.backup+'。请刷新页面载入资料。','刷新页面',function(){location.reload();});
    });
  };
  var interrupted=null, previewSequence=0;
  function renderConfirmed(up,reviewUnits){
    var complete=0, count=0;
    up.forEach(function(row){complete+=row.done; count+=row.total;});
    $('courseTotal').textContent=count ? complete+' / '+count+' · '+percent(complete,count)+'%' : '等待读取目录';
    var ratio=percent(complete,count);
    $('ratio').textContent=count?ratio+'%':'—';
    $('ring').style.setProperty('--progress',ratio+'%');
    $('confirmed').textContent=count?complete+' / '+count+' 项':'—';
    $('leftCount').textContent=count?(count-complete)+' 项':'—';
    var focus=$('ugrid').contains(document.activeElement)?document.activeElement.dataset.detail:null;
    $('ugrid').innerHTML=up.map(function(row){
      var done=row.total && row.done===row.total;
      var review=reviewUnits.includes(row.unit);
      return '<div class="ucell'+(review?' review':done?' done':'')+'"><span>Unit '+esc(row.unit)+'</span>'+
        '<div class="ubar"><i style="width:'+percent(row.done,row.total)+'%"></i></div>'+
        '<span>'+esc(row.done)+' / '+esc(row.total)+'</span>'+
        '<span class="unitState">'+(review?'待核对':done?'已完成':row.done?'进行中':'未完成')+'</span>'+
        '<button class="linkish" data-detail="'+esc(row.unit)+'">'+(review?'核对':'查看')+'</button></div>';
    }).join('') || '<p class="hint">登录并扫描课程后，刷新进度即可查看各单元。</p>';

    if(focus)Array.from($('ugrid').querySelectorAll('[data-detail]')).find(function(b){return b.dataset.detail===focus;})?.focus({preventScroll:true});
  }
  function preview(){
    var seq=++previewSequence;
    post('/api/overview',{units:selectedUnits(),natural:$('natural').checked,
      min:$('natMin').value,max:$('natMax').value}).then(function(d){
      if(seq!==previewSequence)return;
      $('duration').textContent='—';
      $('forecastText').textContent='';
      renderConfirmed(d.confirmed||[],d.reviewUnits||[]);
      $('reviewLink').hidden=!d.counts?.review;
      if(!d.ok){interrupted=null;$('resumeBox').hidden=true;$('resumeText').textContent='';$('overviewSummary').textContent=d.error||'无法读取本地目录';return;}
      interrupted=d.pending;
      $('resumeBox').hidden=!interrupted;
      if(interrupted)$('resumeText').textContent='上次中断 · '+interrupted.name+'。请先核对平台。解除暂停不会写入成绩或启动任务。';
      var e=d.estimate,c=d.counts;
      $('overviewSummary').textContent=d.total?'所选单元 · 已确认 '+c.done+'　待办 '+e.count+'　待核对 '+c.review+'　未开放 '+c.blocked:'所选单元无快照，请先读取平台进度';
      if(!d.total)return;
      var low=Math.ceil(e.minSec/60), high=Math.ceil(e.maxSec/60);
      $('duration').textContent=e.unknown && !high?'时长未知':(low===high?low:low+'–'+high)+' 分钟'+(e.unknown?' +':'');
      function duration(n){return Math.floor(n/60)+' 分 '+n%60+' 秒';}
      $('forecastText').textContent='快照 '+(d.stamp?new Date(d.stamp).toLocaleString():'时间未知')+' · 已知媒体与配置停留 '+duration(e.minSec)+(e.maxSec!==e.minSec?' 至 '+duration(e.maxSec):'')+
        (e.unknown?' · 另有 '+e.unknown+' 项媒体时长未知':'')+'。未计入加载与人工操作时间。';
    });
  }
  $('reviewLink').onclick=function(){
    var units=selectedUnits();
    var button=Array.from(document.querySelectorAll('.review [data-detail]')).find(function(b){return units.includes(Number(b.dataset.detail));});
    if(button)button.click();else toast('找不到待核对单元，请刷新进度',true);
  };
  $('forecast').onclick=preview;
  $('natMin').addEventListener('change',preview);
  $('natMax').addEventListener('change',preview);
  $('resumeCheck').onclick=function(){
    if(!interrupted)return;
    chipsOn(interrupted.units);
    post('/api/progress').then(function(r){if(r.error)toast(r.error,true);else showHeat();preview();});
  };
  $('resumeAck').onclick=function(){
    if(!interrupted)return;
    post('/api/acknowledge',{id:interrupted.id,sco:interrupted.sco}).then(function(r){
      if(r.error)toast(r.error,true);preview();
    });
  };
  const guideCopy=${JSON.stringify(require('./guide'))};
  let guideIndex=0;
  const memoryPrefs=new Map();
  var warnedPrefs=false,warnedMemory=false;
  function warnPrefs(){
    if(!warnedPrefs)toast('偏好仅在本窗口保存',true);
    warnedPrefs=true;
  }
  function uiRead(name){
    if(memoryPrefs.has(name))return memoryPrefs.get(name);
    const key='ui.v3.'+window.appInstance+'.'+name;
    try{
      const saved=sessionStorage.getItem(key);
      if(saved!=null)return saved;
    }catch(e){}
    try{return localStorage.getItem(key);}catch(e){return null;}
  }
  function uiSave(name,value){
    memoryPrefs.set(name,value);
    const key='ui.v3.'+window.appInstance+'.'+name;
    try{
      localStorage.setItem(key,value);
      try{sessionStorage.removeItem(key);}catch(ignore){}
    }catch(e){
      try{sessionStorage.setItem(key,value);}catch(ignore){
        if(!warnedMemory)toast('偏好仅在本页保存，刷新后将丢失',true);
        warnedMemory=true;
        return;
      }
      warnPrefs();
    }
  }
  function placeLogin(){
    const inline=!$('guide').hidden&&!guideIndex&&!$('home').hidden;
    $('guideGo').hidden=inline&&!window._cfgCourse;
    const host=$(inline?'guideLogin':'homeLoginHost');
    if($('welcomeLogin').parentNode!==host)host.appendChild($('welcomeLogin'));
  }
  function showStep(index){
    guideIndex=index;
    const step=guideCopy.steps[index];
    $('guideStep').textContent=(index+1)+' / '+guideCopy.steps.length;
    $('guideRisk').hidden=index!==guideCopy.steps.length-1;
    $('guideTitle').textContent=step[0];
    $('guideText').textContent=!index&&window._cfgCourse?'已选择课程。如需重新登录，请前往设置，点击「登录 WE Learn ↗」。更换课程时请点击「扫描课程」。':step[1];
    $('guideGo').textContent=index||window._cfgCourse?step[2]:'在设置中登录';
    if(!index && document.activeElement===$('guidePrev'))$('guideNext').focus();
    $('guidePrev').disabled=!index;
    $('guideNext').textContent=index===guideCopy.steps.length-1?'完成':'下一步';
    $('guide').hidden=false;
    placeLogin();
  }
  function finishGuide(){
    $('guide').hidden=true;
    placeLogin();
    uiSave('guideDone','1');
    document.querySelector('nav [aria-current=page]')?.focus();
  }
  $('guideSkip').onclick=finishGuide;
  $('guideNext').onclick=function(){
    if(guideIndex===guideCopy.steps.length-1)finishGuide();
    else showStep(guideIndex+1);
  };
  $('guidePrev').onclick=function(){if(guideIndex>0)showStep(guideIndex-1);};
  $('guideGo').onclick=function(){
    navigate(guideCopy.steps[guideIndex][3]);
  };
  $('guideOpen').onclick=function(){
    showStep(0);
    document.querySelector('main').scrollTop=0;
    $('guideNext').focus();
  };
  function setDisplay(advanced,save){
    $('advancedSettings').hidden=!advanced;
    $('basicMode').setAttribute('aria-pressed',String(!advanced));
    $('advancedMode').setAttribute('aria-pressed',String(advanced));
    $('displayHelp').textContent=advanced?guideCopy.advanced:guideCopy.basic;
    $('basicSummary').hidden=advanced;
    syncBasic();
    if(save)uiSave('display',advanced?'advanced':'basic');
  }
  function syncBasic(){
    $('basicSummary').textContent='提交后停留 '+$('settle').value+' 秒 · 单日上限 '+(Number($('maxItems').value)||'不限')+
      ' · 进度阈值 '+(Number($('stopAt').value)?$('stopAt').value+'%':'不限')+
      ' · 自然停留'+($('natural').checked?'开启':'关闭')+' · 目标 '+defaultTarget+'% · '+$('flashStatus').textContent;
  }
  $('settings').addEventListener('input',syncBasic);
  $('basicMode').onclick=function(){setDisplay(false,true);};
  $('advancedMode').onclick=function(){setDisplay(true,true);};
  $('privacyOK').onclick=function(){
    if(!S.running && $('guide').hidden && uiRead('guideDone')!=='1')showStep(0);
    $('privacyNotice').hidden=true;
    try{localStorage.setItem('privacy.v3.'+window.appInstance,'1');}catch(e){}
  };
  var defaultTarget=100;
  function simulate(){
    var n=$('sampleSize').valueAsNumber;
    var target=$('targetDefault').valueAsNumber;
    if(!$('sampleSize').validity.valid || !$('targetDefault').validity.valid){
      $('accuracyExample').textContent='请输入有效整数';
      return;
    }
    var correct=Math.round(n*target/100);
    $('accuracyExample').textContent='计划答对 '+correct+' / '+n+' 题（'+percent(correct,n)+'%）';
  }
  function syncTarget(){
    $('targetSlider').value=$('targetDefault').value=String(defaultTarget);
    simulate();
  }
  function saveTarget(value){
    defaultTarget=value;syncBasic();
    try{ localStorage.setItem(pref('answerTargetV8'),String(value)); }
    catch(e){warnPrefs();}
  }
  $('targetSlider').oninput=function(){saveTarget(this.valueAsNumber);syncTarget();};
  $('targetDefault').oninput=function(){
    if(this.validity.valid){ saveTarget(this.valueAsNumber);$('targetSlider').value=this.value; }
    simulate();
  };
  $('targetDefault').onblur=function(){
    if(!this.validity.valid)toast('请输入 0 至 100 的整数，已恢复上次有效目标',true);
    syncTarget();
  };
  $('resetTarget').onclick=function(){saveTarget(100);syncTarget();};
  $('sampleSize').oninput=simulate;
  $('belowOnly').onchange=filterScores;
  function filterScores(){
    var only=$('belowOnly').checked;
    $('rows').classList.toggle('belowOnly',only);
    $('belowEmpty').hidden=!only || !!S.accuracy?.below;
  }
  function showTrust(){
    $('flashStatus').textContent=$('trustDefault').checked?'默认信任 AI':$('flashOn').checked?'AI 辅助 · 手动发送':'AI 辅助未启用';
    syncBasic();
  }
  $('trustDefault').onchange=function(){
    try{localStorage.setItem(trustPref(),this.checked?'1':'0');}catch(e){toast('偏好仅本次窗口有效',true);}
    showTrust();
  };
  $('trustRun').onchange=function(){
    $('trustDetails').hidden=!this.checked;
    if(!this.checked)$('runKey').value='';
  };
  function describeTarget(){
    const lower=$('runTarget').validity.valid && $('runTarget').valueAsNumber<100;
    $('targetNotice').textContent=lower?'会主动选错部分单选和判断题并提交，可能降低实际成绩。其他题型不调整，无法保证最终分数。':'100% 时不主动选错。仅本轮生效。';
    $('targetNotice').style.color=lower?'var(--bad)':'';
    $('dlgYes').textContent=lower?'确认按目标作答':'开始';
  }
  $('runTarget').oninput=describeTarget;
  function start(){
    if($('mask').classList.contains('on') || $('btnStart').disabled || S.running)return;
    var units = selectedUnits();
    if (!units.length){ toast('请至少选择一个单元', true); return; }
    var body = {
      mode: curMode(),
      units: units,
      minutes: Number($('minutes').value) || 30,
      settle: Number($('settle').value) >= 0 ? Number($('settle').value) : 5,
      rate:Number($('playRate').value),
      natural: $('natural').checked,
      naturalMin: Number($('natMin').value) || 15,
      naturalMax: Number($('natMax').value) || 240,
      maxItems: Math.max(0, Number($('maxItems').value) || 0),
      stopAtPct: Math.min(100, Math.max(0, Number($('stopAt').value) || 0))
    };
    try { window.localStorage.setItem(pref('cfg'), JSON.stringify(body)); } catch (e) {}
    confirmBox('开始本轮任务','已选 '+units.length+' 个单元，音视频 '+body.rate+'×。关闭信任时不会自动调用 AI。','开始',function(key){
      body.targetAccuracy=$('runTarget').valueAsNumber;
      if(body.targetAccuracy<100)body.applyTarget=true;
      if(key===null){body.trustAI=true;body.useSaved=true;}
      else if(key){body.trustAI=true;body.aiKey=key;}
      if(body.trustAI)body.provider=service.id;
      $('btnStart').disabled = true;
      showHeat(); // 继续学习时自动展开进度视图
      post('/api/start',body).then(function(r){
        if(!r?.ok){toast(r?.error||'启动未确认，请核对任务状态',true);$('btnStart').disabled=!!S.running;}
      });
      delete body.aiKey;
    });
    $('runKey').value='';
    $('runTarget').value=String(defaultTarget);
    describeTarget();
    $('trustBox').hidden=false;
    $('trustRun').checked=$('trustDefault').checked;
    $('trustRun').onchange();
  }
  $('btnStart').onclick = start;
  $('btnStop').onclick = function(){
    $('btnStop').disabled = true;
    post('/api/stop').then(function(){ toast('已请求终止，正在收尾'); });
  };

  var acts = document.querySelectorAll('[data-act]');
  for (var j = 0; j < acts.length; j++){
    acts[j].onclick = function(){
      if (this.disabled) return;
      var act = this.getAttribute('data-act');
      if(act==='login'){
        loginPending=true;loginControls(true);loginStatus('正在打开 WE Learn…');
        post('/api/login').then(function(r){
          loginPending=false;loginControls(S.running);
          loginStatus(!r?.ok?r?.error||'无法打开登录页面，请重试。':r.opened?'请在浏览器完成登录，再回到这里点击「扫描课程」。':'登录状态有效，可以扫描课程。');
          $('homeScan').classList.toggle('btn-primary',!!r?.ok);
          $('homeLogin').classList.toggle('btn-primary',!r?.ok);
        });
      } else if (act === 'reset'){
        confirmBox('清空本地记录', '已完成的项会被重新扫描一遍，平台成绩不受影响。确定清空？', '清空', function(){
          post('/api/reset').then(function(r){ toast(r && r.ok ? '已清空本地记录' : '清空失败', !(r && r.ok)); });
        });
      } else if (act === 'exit'){
        askExit();
      } else if (act === 'bank'){
        post('/api/bank').then(function(r){
          if (r && r.stats) toast('答案库 ' + r.stats.total + ' 条（人工 ' + r.stats.manual + ' / 采集 ' + r.stats.auto + '），冲突 ' + r.stats.conflicts + ' 组，未标课程 ' + r.stats.legacy + ' 条');
          else toast((r && r.error) || '答案库读取失败', true);
        });
      } else {
        post('/api/' + act).then(function(r){
          if (r && r.error) toast(r.error, true);
          else if (act === 'progress') {showHeat(); preview();}
        });
      }
    };
  }
  function askExit(){
    confirmBox('退出程序', '正在运行的任务会被终止。确定退出？', '退出', function(){
      post('/api/exit').then(function(){
        $('statusText').textContent = '已退出';
        $('pill').className = 'pill';
        setTimeout(function(){ try { window.close(); } catch (e) {} }, 300);
      });
    });
  }
  $('btnExit').onclick = askExit;
  $('btnClearLog').onclick = function(){ logInner.innerHTML = ''; lastLogs = []; };

  // Enter 开始
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape'){ closeBox(); return; }
    if (e.key === 'Enter' && !S.running){
      var t = document.activeElement;
      if (t && t.type === 'number' && !t.closest('#accuracySettings') && !$('mask').classList.contains('on')) { start(); }
    }
  });

  // ---------- 事件流 ----------
  function connect(){
    var es = new EventSource('/api/events');
    es.onmessage = function(e){
      var d;
      try { d = JSON.parse(e.data); } catch (err) { return; }
      if (d.type === 'log') addLog(d.line, d.level);
      else if (d.type === 'state') {render(d.state); if(!d.state.running)preview();}
    };
    es.onerror = function(){
      $('pill').className = 'pill err';
      $('statusText').textContent = '连接断开';
    };
  }

  fetch('/api/state').then(function(r){ return r.json(); }).then(function(d){
    window.appInstance=d.instance;
    $('privacyOK').disabled=$('basicMode').disabled=$('advancedMode').disabled=false;
    $('privacyNotice').hidden=false;
    try{$('privacyNotice').hidden=localStorage.getItem('privacy.v3.'+d.instance)==='1';}catch(e){}
    if (d.version) $('ver').textContent = 'v' + d.version;
    var c = d.cfg || {};
    $('minutes').value = c.minutes || 30;
    $('settle').value = c.settle == null ? 5 : c.settle;
    $('natMin').value = c.naturalMin || 15;
    $('natMax').value = c.naturalMax || 240;
    $('maxItems').value = c.maxItems == null ? 0 : c.maxItems;
    $('stopAt').value = c.stopAtPct == null ? 0 : c.stopAtPct;
    window._cfgCourse = c.courseId || '';
    $('welcomeLogin').hidden=!!c.courseId;
    $('courseLink').hidden=!c.courseId;
    $('courseLink').textContent=c.courseId?'当前课程 · '+c.courseId+' ›':'登录并选择课程 ›';
    courseNote();
    prefs=(d.instance||'local')+'.'+(d.scope||window._cfgCourse);
    var savedMode=null,savedNatural=null,savedUnits=null,saved=null;
    try {
      const storedTarget=localStorage.getItem(pref('answerTargetV8'));
      if(storedTarget!==null && /^(100|[1-9]?[0-9])$/.test(storedTarget))defaultTarget=Number(storedTarget);
      $('trustDefault').checked=localStorage.getItem(trustPref())==='1';
      showTrust();
      savedMode=localStorage.getItem(pref('mode'));
      savedNatural=localStorage.getItem(pref('natural'));
      savedUnits=JSON.parse(localStorage.getItem(pref('units'))||'null');
      saved=JSON.parse(localStorage.getItem(pref('cfg'))||'null');
    } catch(e){}
    syncTarget();
    setMode(savedMode||c.mode||'both');
    setNatural(savedNatural==null?!!c.natural:savedNatural==='1');
    var base=c.units||[];
    updateUnits(c.available && c.available.length ? c.available : base, Array.isArray(savedUnits)?savedUnits:base);
    if(saved) ['minutes','settle','maxItems','stopAt'].forEach(function(k){
      var v=saved[k==='stopAt'?'stopAtPct':k]; if(v!=null) $(k).value=v;
    });
    preview();
    if(c.available && c.available.length) loadHeat();
    if (d.bank && d.bank.error){ $('bankTail').textContent='读取失败'; toast(d.bank.error,true); }
    else if (d.bank) $('bankTail').textContent = d.bank.total + ' 条' + (d.bank.conflicts ? ' / 冲突 '+d.bank.conflicts : '');
    if (d.log && d.log.length){ for (var i = 0; i < d.log.length; i++) addLog(d.log[i]); }
    logBox.scrollTop = logBox.scrollHeight;
    setDisplay(uiRead('display')==='advanced',false);
    if($('privacyNotice').hidden && uiRead('guideDone')!=='1' && !d.state?.running)showStep(0);
    render(d.state || {running:false});
    connect();
  }).catch(function(){
    $('pill').className = 'pill err';
    $('statusText').textContent = '无法连接';
  });
})();
</script>
</body>
</html>`;
