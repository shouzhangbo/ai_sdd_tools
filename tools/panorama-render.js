#!/usr/bin/env node
'use strict';

/**
 * Render the panorama-site models into one offline HTML file.
 *
 * Nothing here is hand-drawn: the four JSON models are embedded verbatim and the
 * browser-side code below lays out the SVG from them, so re-running after a model
 * edit is enough to change the picture. The model fingerprint is written into the
 * page for `panorama-check.js` rule P-10 to verify.
 */

const fs = require('fs');
const path = require('path');

const { modelFingerprint } = require('./panorama-check.js');

const RENDERER_VERSION = '1.0.0';
const PANORAMA = ['.aisdd', 'knowledges', 'panorama'];

function fail(message) { process.stderr.write(`panorama-render: ${message}\n`); }

function parseArgs(argv) {
  const args = { root: '.', out: null, dryRun: false };
  for (let index = 2; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--out') args.out = argv[++index];
    else if (token === '--dry-run') args.dryRun = true;
    else if (token.startsWith('-')) throw new Error(`unknown argument: ${token}`);
    else if (args.root === '.') args.root = token;
    else throw new Error('only one project root accepted');
  }
  args.root = path.resolve(args.root);
  args.out = args.out ? path.resolve(args.root, args.out) : path.join(args.root, '.aisdd', 'knowledges', 'visualizations', 'panorama.html');
  return args;
}

function readJson(file, label, missing) {
  if (!fs.existsSync(file)) { missing.push(label); return null; }
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { throw new Error(`${label} JSON 解析失败: ${error.message}`); }
}

function load(root) {
  const dir = path.join(root, ...PANORAMA);
  const missing = [];
  const models = {
    meta: readJson(path.join(dir, 'meta.json'), 'meta.json', missing),
    entries: readJson(path.join(dir, 'entries.json'), 'entries.json', missing),
    dataFlow: readJson(path.join(dir, 'data-flow.json'), 'data-flow.json', missing),
    infoFlow: readJson(path.join(dir, 'info-flow.json'), 'info-flow.json', missing),
  };
  const facts = readJson(path.join(dir, 'facts.json'), 'facts.json', missing);
  const report = readJson(path.join(dir, 'check-report.json'), 'check-report.json', []);
  return { models, facts, report, missing };
}

function shell(payload) {
  const meta = payload.models.meta || {};
  const title = `${meta.project || '项目全景'} · 接口/交互/数据流/信息流`;
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head>
<body data-model-fingerprint="${esc(payload.fingerprint)}">
<header class="top">
  <div><h1>${esc(title)}</h1>
    <p class="sub">${esc(meta.project || '')} · 提交 ${esc(meta.commit || '未知')} · 分析模式 ${esc(meta.analysis_mode || '未知')} · 运行时证据 <span class="badge ${meta.runtime_evidence === 'verified' ? 'ok' : 'warn'}">${esc(meta.runtime_evidence || '未知')}</span></p>
    <p class="sub">本页由 panorama-render.js 从 panorama/{meta,entries,data-flow,info-flow}.json 生成；改模型后重跑渲染，门禁 P-10 会拦住过期站点。</p>
  </div>
  <div class="search"><label for="q">全局搜索</label><input id="q" type="search" placeholder="入口 ID / 路径 / 表 / 列 / 信息项"></div>
</header>
<nav class="tabs" role="tablist" id="tabs"></nav>
<main id="main"></main>
<aside id="drawer" class="drawer" aria-live="polite" hidden></aside>
<footer class="foot" id="foot"></footer>
<script type="application/json" id="panorama-data">${payloadJson(payload)}</script>
<script>${CLIENT}</script>
</body></html>`;
}

function payloadJson(payload) {
  return JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const CSS = `
:root{color-scheme:light dark;--bg:#f6f7f9;--card:#fff;--ink:#161d2b;--muted:#5d6878;--line:#d7dce4;--accent:#2f6fed;--ok:#0a7b4a;--warn:#9a5a00;--risk:#c62828;--weak:rgba(0,0,0,.04)}
@media(prefers-color-scheme:dark){:root{--bg:#0f131b;--card:#18202c;--ink:#eaf0f8;--muted:#a8b4c4;--line:#33404f;--accent:#7fb0ff;--ok:#6fd0a0;--warn:#ffc46b;--risk:#ff8a8a;--weak:rgba(255,255,255,.06)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 system-ui,-apple-system,"PingFang SC",sans-serif}
.top{display:flex;gap:18px;justify-content:space-between;align-items:flex-end;padding:18px 22px 12px;border-bottom:1px solid var(--line);background:var(--card);flex-wrap:wrap}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:0 0 10px}h3{font-size:14px;margin:14px 0 6px}.sub{margin:2px 0;color:var(--muted);font-size:12px}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}
.badge{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid var(--line)}
.badge.ok{color:var(--ok);border-color:currentColor}.badge.warn{color:var(--warn);border-color:currentColor}.badge.risk{color:var(--risk);border-color:currentColor}
.tabs{display:flex;gap:6px;padding:10px 22px;flex-wrap:wrap;position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);z-index:3}
.tabs button{font:inherit;padding:6px 12px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;cursor:pointer}
.tabs button[aria-selected=true]{border-color:var(--accent);color:var(--accent);font-weight:600}
main{padding:16px 22px 40px;max-width:1500px}
.toolbar{display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin:0 0 12px;font-size:12px;color:var(--muted)}
.toolbar select,.toolbar label{border:1px solid var(--line);background:var(--card);border-radius:6px;padding:3px 6px;color:var(--ink)}
table{width:100%;border-collapse:collapse;background:var(--card);font-size:12.5px}
th,td{border-bottom:1px solid var(--line);padding:7px 8px;text-align:left;vertical-align:top}
th{position:sticky;top:44px;background:var(--card);font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:var(--muted)}
tr.clickable:hover{background:var(--weak);cursor:pointer}
.dot{display:inline-block;width:7px;height:7px;border-radius:999px;margin-right:5px}
.dot.S{background:var(--ok)}.dot.R{background:var(--accent)}.dot.H{background:var(--warn)}.dot.I{background:var(--risk)}
.mono{font-variant-numeric:tabular-nums}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-bottom:14px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.panel b{display:block;font-size:20px;margin-top:2px}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);margin:8px 0 12px}
.legend span{display:inline-flex;align-items:center;gap:5px}
svg{background:var(--card);border:1px solid var(--line);border-radius:10px;max-width:100%;height:auto}
.node rect{fill:var(--card);stroke:var(--line);stroke-width:1.2}
.node.entry rect{stroke:var(--accent)}.node.store rect{stroke-dasharray:none}
.node text{font-size:11.5px;fill:var(--ink)}
.node .kind{font-size:9.5px;fill:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.node.weak{opacity:.45}.node.dim{opacity:.2}
.node.hit rect{stroke:var(--risk);stroke-width:2}
.node:hover rect,.node.sel rect{stroke:var(--risk);stroke-width:2.4}
.node.down rect{stroke:var(--risk);stroke-width:1.8;fill:rgba(198,40,40,.06)}
.node.up rect{stroke:var(--ok);stroke-width:1.8;fill:rgba(10,123,74,.06)}
.edge{fill:none;stroke:var(--muted);stroke-width:1}
.edge.write{stroke:var(--ink);stroke-width:2.4}.edge.read{stroke-width:.9}
.edge.sync{stroke-dasharray:6 4}.edge.derive{stroke-dasharray:2 3}
.edge.dim{opacity:.08}
.edge.hl-down{stroke:var(--risk);stroke-width:2.4}.edge.hl-up{stroke:var(--ok);stroke-width:2.4}
.link{color:var(--accent);cursor:pointer;border-bottom:1px dotted var(--accent)}
#hlstat{min-height:18px}
.colhead{font-size:11px;fill:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.drawer{position:fixed;right:0;top:0;bottom:0;width:min(520px,92vw);background:var(--card);border-left:1px solid var(--line);padding:16px 18px;overflow:auto;z-index:10;box-shadow:-8px 0 24px rgba(0,0,0,.12)}
.drawer h2{margin-bottom:2px}.drawer dl{margin:8px 0;display:grid;grid-template-columns:110px 1fr;gap:4px 10px;font-size:12.5px}
.drawer dt{color:var(--muted)}.drawer dd{margin:0}
.drawer .close{float:right;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:6px;padding:2px 8px;cursor:pointer}
ul.tight{margin:4px 0;padding-left:18px}ul.tight li{margin:3px 0}
.foot{padding:14px 22px 30px;border-top:1px solid var(--line);color:var(--muted);font-size:11.5px;background:var(--card)}
.matrix td.c{min-width:150px}.matrix .src{font-size:10.5px;color:var(--muted)}
.gap{border-left:4px solid var(--risk);padding:8px 12px;background:var(--card);margin:8px 0;border-radius:0 8px 8px 0}
.heat-3{background:color-mix(in srgb,var(--ok) 16%,transparent)}.heat-2{background:color-mix(in srgb,var(--warn) 14%,transparent)}.heat-1{background:color-mix(in srgb,var(--risk) 12%,transparent)}
.hidden{display:none}.empty{padding:22px;color:var(--muted);background:var(--card);border:1px solid var(--line);border-radius:10px}
`;

const CLIENT = `
(function(){
var data=JSON.parse(document.getElementById('panorama-data').textContent);
var M=data.models||{},meta=M.meta||{},EN=M.entries||{},DF=M.dataFlow||{},IF=M.infoFlow||{},FA=data.facts||{};
var entries=EN.entries||[],tables=EN.tables||[],caches=EN.caches||[],messages=EN.messages||[],outbound=EN.outbound||[],patterns=EN.pattern_library||[];
var nodes=DF.nodes||[],edges=DF.edges||[],lineage=DF.lineage||[],gaps=IF.gaps||[],items=IF.items||[];
var byId={};[entries,tables,caches,messages,outbound,patterns,nodes,edges,items,gaps].forEach(function(list){list.forEach(function(it){if(it&&it.id)byId[it.id]=it;});});
var state={view:'overview',q:'',kind:'',life:'',src:'',strength:'',deepOnly:true,node:null,card:null};
var VIEWS=[['overview','总览'],['entries','接口定义视图'],['interaction','交互视图'],['dataflow','数据流视图'],['infoflow','信息流视图']];
function e(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tri(v){if(v==null)return '<span class="badge risk">漏填</span>';
 if(typeof v!=='object')return e(v);
 if(String(v.value||'').toLowerCase()==='unknown')return '<span class="badge warn">unknown · '+e(v.availability||'?')+'</span> <code>'+e(v.missing_input||v.reason||'')+'</code>';
 return e(v.value)+(v.availability?' <code>('+e(v.availability)+')</code>':'');}
function ev(list){if(!list||!list.length)return '<span class="badge risk">无证据</span>';
 return list.map(function(x){var s=typeof x==='string'?x:((x.file||x.path||'')+':'+(x.line||''));return '<code>'+e(s)+'</code>';}).join(' ');}
function conf(c){c=c||{};return '<span class="dot '+(c.source||'')+'"></span>'+e(c.source||'?')+'/'+e(c.strength||'?');}
function hit(text){if(!state.q)return false;return String(text||'').toLowerCase().indexOf(state.q)>=0;}
function pass(en,useDeep){
 if(state.kind&&en.kind!==state.kind)return false;
 if(state.life&&en.lifecycle!==state.life)return false;
 if(state.src&&(!en.confidence||en.confidence.source!==state.src))return false;
 if(state.strength&&(!en.confidence||en.confidence.strength!==state.strength))return false;
 if(useDeep&&state.deepOnly&&en.deep!==true)return false;
 return true;}
function matchEntry(en,useDeep){if(!pass(en,useDeep))return false;if(!state.q)return true;
 return hit([en.id,en.identifier,en.name,en.purpose,(en.side_effects||{}).tables_read&&(en.side_effects||{}).tables_read.map(function(x){return x.table+' '+((x.fields||[]).join(' '));}).join(' '),
  (en.side_effects||{}).tables_write&&(en.side_effects||{}).tables_write.map(function(x){return x.table+' '+((x.fields||[]).join(' '));}).join(' ')].join(' '));}

/* ---------- tabs + toolbar ---------- */
function tabs(){document.getElementById('tabs').innerHTML=VIEWS.map(function(v){
 return '<button role="tab" aria-selected="'+(state.view===v[0])+'" data-v="'+v[0]+'">'+v[1]+'</button>';}).join('')
 +'<span class="filters">'+select('kind',['HTTP','RPC','MQ','JOB','EVENT','WS','LIFECYCLE','SYNC','CLI'],'kind')+select('life',['active','low_frequency','zombie_suspected','deprecated','unknown'],'lifecycle')
 +select('src',['S','R','H','I'],'confidence.source')+select('strength',['strong','medium','weak'],'confidence.strength')
 +(state.view==='interaction'?' <label><input type="checkbox" data-k="deepOnly"'+(state.deepOnly?' checked':'')+'> 仅 deep 入口</label>':'')+'</span>';}
function select(label,opts,key){return '<select data-k="'+key+'"><option value="">全部'+label+'</option>'+opts.map(function(o){return '<option'+(state[key]===o?' selected':'')+'>'+o+'</option>';}).join('')+'</select>';}

/* ---------- 总览 ---------- */
function overview(){
 var gate=data.report||{};
 var cards=[['入口分母',(meta.denominator||{}).entry_count+' / '+(FA.denominator?FA.denominator.entry_count:'-')],
  ['入口卡',entries.length+'（深入 '+entries.filter(function(x){return x.deep===true;}).length+'）'],['表',tables.length],['数据流边',edges.length],['信息项',items.length],
  ['缺口',gaps.length]];
 var h='<div class="cards">'+cards.map(function(c){return '<div class="panel"><span>'+e(c[0])+'</span><b>'+e(c[1])+'</b></div>';}).join('')+'</div>';
 h+='<div class="panel"><h2>门禁与新鲜度</h2><dl style="display:grid;grid-template-columns:150px 1fr;gap:4px 12px;margin:0">'
  +'<dt>校验结论</dt><dd>'+(gate.valid===undefined?'<span class="badge warn">未跑 panorama-check.js</span>':(gate.valid?'<span class="badge ok">PASS</span>':'<span class="badge risk">BLOCK '+(gate.errors||[]).length+' 项</span>'))+'</dd>'
  +'<dt>模型指纹</dt><dd><code>'+e(data.fingerprint)+'</code></dd>'
  +'<dt>运行时证据</dt><dd><span class="badge '+(meta.runtime_evidence==='verified'?'ok':'warn')+'">'+e(meta.runtime_evidence||'未声明')+'</span> '+e((meta.analysis_mode||'')==='static'?'：仅静态分析，流量类指标一律不适用':'')+'</dd>'
  +'<dt>输入可得性</dt><dd>'+Object.keys(meta.inputs||{}).map(function(k){return '<span class="badge '+(meta.inputs[k]==='provided'?'ok':'warn')+'">'+e(k)+'</span>';}).join(' ')+'</dd>'
  +'<dt>生成时间</dt><dd>'+e(meta.generated_at||'')+' · 提交 '+e(meta.commit||'')+'</dd></dl></div>';
 var kindSum={};entries.forEach(function(en){kindSum[en.kind]=(kindSum[en.kind]||0)+1;});
 h+='<div class="panel" style="margin-top:12px"><h2>入口构成（分母口径见 meta.denominator）</h2><table><tr><th>kind</th><th>条数</th><th>深入</th><th>含写副作用</th></tr>'
  +Object.keys(kindSum).map(function(k){var list=entries.filter(function(en){return en.kind===k;});
   return '<tr><td>'+e(k)+'</td><td class="mono">'+list.length+'</td><td class="mono">'+list.filter(function(x){return x.deep===true;}).length+'</td>'
   +'<td class="mono">'+list.filter(function(x){return ((x.side_effects||{}).tables_write||[]).length>0;}).length+'</td></tr>';}).join('')+'</table></div>';
 if((FA.reading_notes||[]).length)h+='<div class="panel" style="margin-top:12px"><h2>抽取器读数口径</h2><ul class="tight">'+FA.reading_notes.map(function(n){return '<li><code>'+e(n.key||'')+'</code> '+e(n.note||n)+'</li>';}).join('')+'</ul></div>';
 return h;}

/* ---------- 接口定义视图 ---------- */
function entriesView(){
 var list=entries.filter(function(x){return matchEntry(x,false);});
 if(!list.length)return '<p class="empty">无匹配入口（放松筛选或清空搜索）。</p>';
 var h='<p class="sub">共 '+list.length+' 条（点任意行下钻入口卡）。生命周期为 static_proxy 推断，未经流量证实。</p>';
 h+='<table><thead><tr><th>ID</th><th>标识</th><th>作用</th><th>生命周期</th><th>副作用</th><th>置信度</th></tr></thead><tbody>';
 list.forEach(function(en){
  var sf=en.side_effects||{};
  var badges=[['W',(sf.tables_write||[]).length],['R',(sf.tables_read||[]).length],['C',(sf.cache||[]).length],['M',(sf.mq_produce||[]).length+(sf.mq_consume||[]).length],['O',(sf.external||[]).length]]
   .filter(function(b){return b[1];}).map(function(b){return '<span class="badge">'+b[0]+' '+b[1]+'</span>';}).join(' ')
   ||'<span class="badge warn">无副作用'+(en.side_effect_none_reason?'（已给原因）':'（缺原因）')+'</span>';
  h+='<tr class="clickable" data-card="'+e(en.id)+'"><td>'+e(en.id)+(en.deep?'':'<br><span class="badge">浅档 '+e(en.pattern_ref||'-')+'</span>')+'</td>'
   +'<td>'+e(en.kind)+' '+e(en.identifier)+'</td><td>'+e(en.name)+'<br><code>'+e(en.purpose)+'</code></td>'
   +'<td>'+e(en.lifecycle)+'<br><code>'+e(en.lifecycle_basis||'')+'</code></td><td>'+badges+'</td><td>'+conf(en.confidence)+'</td></tr>';});
 return h+'</tbody></table>';}

/* ---------- 入口卡抽屉 ---------- */
function openCard(id){var en=byId[id];if(!en)return;state.card=id;
 var sf=en.side_effects||{};
 var rows=[];
 rows.push(['标识',e(en.kind)+' '+e(en.identifier)]);
 rows.push(['定位',(en.layers||[]).map(function(l){return '<code>'+e(l.layer)+'</code> '+e(l.where||l.collapsed_in||'');}).join('<br>')||'浅档：见 '+e(en.pattern_ref||'-')]);
 rows.push(['生命周期',e(en.lifecycle)+' <code>'+e(en.lifecycle_basis||'')+'</code>']);
 rows.push(['鉴权',tri(en.auth)],['幂等',tri(en.idempotency)],['SLA',tri(en.sla)],['限流',tri(en.rate_limit)],['超时重试',tri(en.timeout_retry)]);
 rows.push(['契约',en.contract?('<code>req '+e(en.contract.request||'-')+' → resp '+e(en.contract.response||'-')+'</code><br><span class="sub">错误码 '+e((en.contract.errors||[]).join(', ')||'-')+' · 出处 '+e(en.contract.source||'-')+'</span>'):'<span class="badge risk">缺</span>']);
 rows.push(['读表',(sf.tables_read||[]).map(function(x){return tbl(x);}).join('<br>')||'-']);
 rows.push(['写表',(sf.tables_write||[]).map(function(x){return tbl(x);}).join('<br>')||'-']);
 rows.push(['缓存',(sf.cache||[]).map(function(x){return ref(x,'CA');}).join('<br>')||'-']);
 rows.push(['MQ',((sf.mq_produce||[]).map(function(x){return ref(x,'MSG');}).concat((sf.mq_consume||[]).map(function(x){return ref(x,'MSG');})).join('<br>')||'-')]);
 rows.push(['出站',(sf.external||[]).map(function(x){return ref(x,'OUT');}).join('<br>')||'-']);
 if(!((sf.tables_read||[]).length+(sf.tables_write||[]).length+(sf.cache||[]).length+(sf.mq_produce||[]).length+(sf.mq_consume||[]).length+(sf.external||[]).length))
  rows.push(['无副作用原因',e(en.side_effect_none_reason||'')||'<span class="badge risk">缺</span>']);
 rows.push(['关键分支',(en.branches||[]).map(function(b){return '<b>'+e(b.kind||'条件')+'</b> '+e(b.condition)+' → '+e(b.effect)+'<br>'+ev(b.evidence);}).join('<br>')||'-']);
 rows.push(['开关',(en.switches||[]).map(function(s){return e(typeof s==='string'?s:JSON.stringify(s));}).join(', ')||'-']);
 rows.push(['数据流边',(en.flows||{}).data_flow_edges?((en.flows||{}).data_flow_edges||[]).map(function(i){return '<span class="badge">'+e(i)+'</span>';}).join(' '):'-']);
 rows.push(['信息项',(en.flows||{}).info_items?((en.flows||{}).info_items||[]).map(function(i){return '<span class="badge">'+e(i)+'</span>';}).join(' '):'-']);
 rows.push(['置信度',conf(en.confidence)+' <span class="sub">source=证据来源，strength=推断强度</span>']);
 rows.push(['证据',ev(en.evidence)]);
 var d=document.getElementById('drawer');d.hidden=false;
 d.innerHTML='<button class="close" onclick="closeDrawer()">关闭</button><h2>'+e(en.id)+' · '+e(en.name)+'</h2><p class="sub">'+e(en.purpose)+'</p><dl>'
  +rows.map(function(r){return '<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>';}).join('')+'</dl>';}
function tbl(x){var t=byId[x.table]||{};return '<span class="badge">'+e(x.table)+' '+e(t.name||'?')+'</span> <code>'+e((x.fields||[]).join(',')||'-')+'</code> via '+e(x.via||'-')+(x.conditional?' <span class="badge warn">conditional</span>':'')+' '+ev(x.evidence);}
function ref(x,prefix){var o=byId[x.ref||x.id]||{};return '<span class="badge">'+e(x.ref||'-')+' '+e(o.name||o.topic||o.key_pattern||o.label||'?')+'</span>'+(x.op?' <code>'+e(x.op)+'</code>':'')+' '+ev(x.evidence);}

/* ---------- 交互视图：EP → 组件 → 资源 ---------- */
function interactionView(){
 var list=entries.filter(function(x){return matchEntry(x,true);});
 if(!list.length)return '<p class="empty">无匹配入口。</p>';
 var res={},comp={};
 list.forEach(function(en){
  var sf=en.side_effects||{};
  comp[en.id]=[];
  (en.layers||[]).forEach(function(l){var name=l.where||l.collapsed_in;if(name&&String(name).indexOf('<')<0)comp[en.id].push(name);});
  var links=[].concat((sf.tables_write||[]).map(function(x){return {id:x.table,op:'write'};}),(sf.tables_read||[]).map(function(x){return {id:x.table,op:'read'};}),
   (sf.cache||[]).map(function(x){return {id:x.ref,op:x.op||'cache'};}),(sf.mq_produce||[]).map(function(x){return {id:x.ref,op:'produce'};}),
   (sf.mq_consume||[]).map(function(x){return {id:x.ref,op:'consume'};}),(sf.external||[]).map(function(x){return {id:x.ref,op:'call'};}));
  links.forEach(function(l){if(!l.id)return;res[l.id]=res[l.id]||{ops:{}};res[l.id].ops[l.op]=1;});
  if(en.pattern_ref)res['PAT:'+en.pattern_ref]=res['PAT:'+en.pattern_ref]||{ops:{pattern:1}};});
 var gapIds={};gaps.forEach(function(g){gapIds[g.subject_ref]=1;});
 var eNodes=list.map(function(en){return {id:'E:'+en.id,kind:en.kind,label:en.identifier,text:trunc(en.identifier,26),title:en.id+' · '+en.name+' · '+en.purpose,cls:'entry',group:en.kind,weak:false,risk:0,
  members:null,__self:en};});
 var cNodes=Object.keys(comp).filter(function(k){return comp[k].length;}).map(function(k){
  var names=comp[k];return {id:'C:'+k,kind:'组件',label:names.join(' → '),text:trunc(names.join(' → '),26),title:'调用链 '+k+' → '+names.join(' → '),cls:'process',group:'L1-L3',
   weak:false,risk:0,__names:names,__entry:k};});
 var rNodes=Object.keys(res).map(function(id){
  var pat=id.indexOf('PAT:')===0?byId[id.slice(4)]:null;
  var bare=pat?null:byId[id];
  var name=pat?(pat.name||id.slice(4)):(bare?(bare.name||bare.key_pattern||bare.topic||bare.label||id):id);
  var t=pat?'模式':(bare&&bare.id.indexOf('T')===0?'表':(bare&&bare.id.indexOf('CA')===0?'缓存':(bare&&bare.id.indexOf('MSG')===0?'MQ':(bare&&bare.id.indexOf('OUT')===0?'出站':'资源'))));
  return {id:'R:'+id,kind:t,label:name,text:trunc(name,24),title:t+' '+id+' · 操作 '+Object.keys(res[id].ops).join('/'),cls:t==='表'?'store':'sink',group:t,
   weak:!!(bare&&bare.confidence&&bare.confidence.strength==='weak'),risk:!!gapIds[id]};});
 var all=eNodes.concat(cNodes).concat(rNodes);
 var byKey={};all.forEach(function(n){byKey[n.id]=n;});
 var edges=[];
 list.forEach(function(en){
  var from=byKey['E:'+en.id];
  var c=byKey['C:'+en.id];
  var sf=en.side_effects||{};
  var targets=[];
  (sf.tables_write||[]).forEach(function(x){targets.push({id:'R:'+x.table,cls:'write'});});
  (sf.tables_read||[]).forEach(function(x){targets.push({id:'R:'+x.table,cls:'read'});});
  (sf.cache||[]).forEach(function(x){targets.push({id:'R:'+x.ref,cls:'read'});});
  (sf.mq_produce||[]).forEach(function(x){targets.push({id:'R:'+x.ref,cls:'sync'});});
  (sf.mq_consume||[]).forEach(function(x){targets.push({id:'R:'+x.ref,cls:'sync'});});
  (sf.external||[]).forEach(function(x){targets.push({id:'R:'+x.ref,cls:'read'});});
  if(en.pattern_ref)targets.push({id:'R:PAT:'+en.pattern_ref,cls:'derive'});
  if(c)edges.push({id:en.id+'>chain',__from:from,__to:c,cls:'read',label:en.id+' → 调用链'});
  var anchor=c||from;
  targets.forEach(function(t){if(!byKey[t.id]||!anchor)return;edges.push({id:en.id+'>'+t.id,__from:anchor,__to:byKey[t.id],cls:t.cls,label:en.id+' → '+t.id.slice(2)});});});
 all.forEach(function(n){n.x=0;n.y=0;n.w=178;n.h=44;});
 var cols=[[],[],[],[]];
 all.forEach(function(n){cols[n.id.charAt(0)==='E'?0:(n.id.charAt(0)==='C'?1:(n.cls==='store'?2:3))].push(n);});
 var svg=drawGrid(cols,['入口 EP','组件 L1-L3','存储/表','中间件·外部'],edges);
 return '<div class="legend"><span><b>写</b>=粗实线</span><span><b>读</b>=细线</span><span><b>MQ</b>=虚线</span><span><b>模式</b>=点线</span><span>红角标=已登记缺口</span><span>半透明=strength weak</span></div>'
  +'<p class="sub">三层：入口 → 组件（来自 layers）→ 资源。当前 '+list.length+' 条入口、'+cNodes.length+' 条链、'+rNodes.length+' 个资源；节点过多时取消勾选或收紧筛选。浅档入口按 pattern_ref 汇聚成一个模式节点。</p>'+svg;}

var COLNAME=['源 source','加工 process','存储 store','汇 sink'];
function drawGrid(cols,names,edges){
 var gapY=16,nodeH=44,gapX=210,pad=54,top=64;
 var maxRows=0;cols.forEach(function(c){maxRows=Math.max(maxRows,c.length);});
 cols.forEach(function(c,ci){var y=top;c.forEach(function(n){n.x=pad+ci*gapX;n.y=y;n.w=178;n.h=nodeH;y+=nodeH+gapY;});});
 var width=pad*2+4*gapX,height=top+maxRows*(nodeH+gapY)+30;
 var s='<svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="全景关系图"><desc>由 panorama-render.js 从模型生成，禁止手改</desc>';
 cols.forEach(function(c,ci){if(!c.length)return;s+='<text class="colhead" x="'+(pad+ci*gapX)+'" y="40">'+e(names[ci])+' ('+c.length+')</text>';});
 edges.forEach(function(ed){var a=ed.__from,b=ed.__to;if(!a||!b||!a.y)return;
  var x1=a.x+a.w,y1=a.y+22,x2=b.x,y2=b.y+22,dx=Math.max(38,(x2-x1)/2);
  s+='<path class="edge '+ed.cls+'" data-edge="'+e(ed.id)+'" data-from="'+e(ed.__from.id)+'" data-to="'+e(ed.__to.id)+'" d="M'+x1+' '+y1+' C'+(x1+dx)+' '+y1+' '+(x2-dx)+' '+y2+' '+x2+' '+y2+'" marker-end="url(#ah)"><title>'+e(ed.label||'')+'</title></path>';});
 var ah='<defs><marker id="ah" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#5d6878"/></marker></defs>';
 var down={},up={};
 edges.forEach(function(ed){if(!ed.__from||!ed.__to)return;var a=ed.__from.id,b=ed.__to.id;
  ed.__a=a;ed.__b=b;
  (down[a]=down[a]||[]).push(b);(up[b]=up[b]||[]).push(a);});
 window.__down=down;window.__up=up;window.__edges=edges;
 var g={};cols.forEach(function(c){c.forEach(function(n){g[n.id]=n;});});window.__gnodes=g;
 cols.forEach(function(c){c.forEach(function(n){
  s+='<g class="node '+n.cls+(n.weak?' weak':'')+'" data-node="'+e(n.id)+'" tabindex="0" aria-label="'+e(n.kind+' '+n.label)+'"><title>'+e(n.title||n.label)+'</title>'
  +'<rect x="'+n.x+'" y="'+n.y+'" rx="7" width="'+n.w+'" height="'+n.h+'"/>'
  +'<text class="kind" x="'+(n.x+9)+'" y="'+(n.y+15)+'">'+e(n.kind)+'</text><text x="'+(n.x+9)+'" y="'+(n.y+33)+'">'+e(n.text)+'</text>'
  +(n.risk?'<circle cx="'+(n.x+n.w-8)+'" cy="'+(n.y+8)+'" r="4.5" fill="var(--risk)"><title>已登记缺口</title></circle>':'')+'</g>';});});
 return ah+s+'</svg>';}
function trunc(v,n){v=String(v==null?'':v);return v.length>n?v.slice(0,n-1)+'…':v;}

/* ---------- 数据流视图 ---------- */
var ROLEI={source:0,process:1,store:2,sink:3};
function dataflowView(){
 if(!nodes.length)return '<p class="empty">data-flow.json 无节点：先跑 S2 填数据流。</p>';
 var out=[];
 [0,1,2,3].forEach(function(i){
  var c=nodes.filter(function(n){return (ROLEI[n.role]==null?1:ROLEI[n.role])===i;});
  if(c.length>40){
   var byDomain={},keys=[];
   c.forEach(function(n){var k=n.domain||'未分域';if(!byDomain[k]){byDomain[k]=[];keys.push(k);}byDomain[k].push(n);});
   keys.sort().forEach(function(k){out.push({id:'AGG:'+i+':'+k,__col:i,kind:COLNAME[i].split(' ')[0]+' ×'+byDomain[k].length,label:k,
    text:trunc(k,22)+' ×'+byDomain[k].length,title:'聚合节点：'+k+' 域内 '+byDomain[k].length+' 个成员（点击查看清单）',
    cls:i===2?'store':'sink',domain:k,weak:false,risk:byDomain[k].some(function(n){return gapSubject(n.ref);}),__members:byDomain[k]});});
  } else c.forEach(function(n){n.__col=i;out.push(n);});});
 out.forEach(function(n){
  n.cls=n.cls||(n.role==='store'?'store':(n.role==='source'?'entry':(n.role==='sink'?'sink':'process')));
  n.kind=n.kind||n.type||'节点';n.label=n.label||n.id;n.text=n.text||trunc(n.label,24);n.title=n.title||(n.id+' · '+n.label);
  n.weak=n.weak===undefined?!!(n.confidence&&n.confidence.strength==='weak'):!!n.weak;});
 var dropped=0;
 var eout=[];
 edges.forEach(function(ed){
  var a=find(out,ed.from),b=find(out,ed.to);
  if(!a||!b){dropped+=1;return;}
  var cls=(['insert','update','delete'].indexOf(ed.op)>=0)?'write':'read';
  if(ed.timing==='sync'||ed.op==='sync'||ed.op==='subscribe')cls+=' sync';
  if(ed.op==='derive')cls+=' derive';
  eout.push({id:ed.id,__from:a,__to:b,cls:cls,label:ed.id+' '+ed.op+(ed.trigger?' · '+ed.trigger:'')+' · 幂等 '+fmtTri(ed.idempotent)});});
 var cols=[0,1,2,3].map(function(i){return out.filter(function(n){return n.__col===i;});});
 var svg=drawGrid(cols,COLNAME,eout);
 var h='<div class="legend"><span><b>写</b>=粗实线</span><span><b>读</b>=细线</span><span><b>sync/subscribe</b>=虚线</span><span><b>derive</b>=点线</span><span>红角标=已登记缺口</span><span>悬停：红=下游血缘 / 绿=上游血缘</span><span>半透明=strength weak</span></div>';
 h+='<p class="sub">节点 '+out.length+'（单列 >40 自动按 domain 聚合，点击展开成员）· 边 '+eout.length+' 条落图'
  +(dropped?'，<span class="badge risk">'+dropped+' 条边端点不在节点集内未落图</span>':'')+'。</p>'+svg+'<p class="sub" id="hlstat"></p>';
 h+='<div class="panel" style="margin-top:14px"><h2>字段级血缘（只对 meta.core_entities 做）</h2>';
 if(!lineage.length)h+='<p class="sub">尚无字段级血缘。默认先做 3~5 个核心实体。</p>';
 else h+='<table><thead><tr><th>实体.列</th><th>写入方</th><th>加工</th><th>消费点</th><th>状态</th></tr></thead><tbody>'
  +lineage.map(function(L){return (L.columns||[]).map(function(c){
   var t=(c.transforms||[]).map(function(x){return e(x.where)+'：'+e(x.rule);}).join('<br>');
   var k=(c.sinks||[]).map(function(x){return '<span class="badge">'+e(x)+'</span>';}).join(' ');
   return '<tr><td><code>'+e(L.entity)+'.'+e(c.column)+'</code><br><span class="sub">'+e(L.table)+'</span></td><td><code>'+e(c.source)+'</code></td>'
    +'<td>'+(t||'-')+'</td><td>'+(k||'-')+'</td>'
    +'<td><span class="badge '+(c.status==='closed'?'ok':(c.status==='partial'?'warn':'risk'))+'">'+e(c.status)+'</span> <code>'+e(c.gap_ref||'')+'</code></td></tr>';}).join('');}).join('')
  +'</tbody></table>';
 return h+'</div>';}
function fmtTri(v){if(v==null)return '漏填';if(typeof v!=='object')return String(v);
 return String(v.value||'unknown')+(v.availability?'('+v.availability+')':'');}
function find(list,id){for(var i=0;i<list.length;i++){if(list[i].id===id)return list[i];if(list[i].__members&&list[i].__members.some(function(m){return m.id===id;}))return list[i];}return null;}
function gapSubject(ref){return gaps.some(function(g){return g.subject_ref===ref;});}

/* ---------- 信息流视图 ---------- */
function infoflowView(){
 var h='<p class="sub">信息流讲"什么业务信息给谁用、断了会怎样"，用矩阵不用连线图。来源徽标：S 代码可证 · R 运行时 · H 人工确认 · I 推断（I 不得当结论）。</p>';
 if(!items.length)h+='<p class="empty">info-flow.json 无信息项。</p>';
 else h+='<table class="matrix"><thead><tr><th>信息项</th><th>生产者</th><th>载体</th><th>消费者 × 用途 × 来源</th><th>时效</th><th>准确性</th><th>断供影响</th></tr></thead><tbody>'
  +items.map(function(it){
   var cs=it.consumers||[];
   var heat=cs.length?cs.every(function(c){return c.source==='S'||c.source==='R';})?'heat-3':(cs.some(function(c){return c.source==='S';})?'heat-2':'heat-1'):'';
   return '<tr class="clickable" data-card="'+e(it.producer)+'"><td><b>'+e(it.name)+'</b><br><code>'+e(it.id)+'</code></td><td>'+e(it.producer)+'</td>'
    +'<td><span class="badge">'+e(it.carrier_kind||'-')+'</span> <code>'+e(it.carrier_ref||'')+'</code></td>'
    +'<td class="c '+heat+'">'+(cs.length?cs.map(function(c){return '<div><span class="dot '+e(c.source)+'"></span><b>'+e(c.value)+'</b> <span class="src">['+e(c.source)+(c.confirmed_by?'·'+e(c.confirmed_by):'')+'] '+ev(c.evidence)+'</span><br><code>'+e(c.use)+'</code></div>';}).join(''):'<span class="badge risk">无消费者</span>')+'</td>'
    +'<td>'+tri(it.timeliness)+'</td><td>'+tri(it.accuracy)+'</td><td>'+tri(it.supply_break_impact)+'</td></tr>';}).join('')
  +'</tbody></table>';
 var typeNames={data_without_info:'有数据无信息（写了没人消费）',info_without_data:'有信息无数据（靠文档/表格/群消息）',semantic_drift:'语义漂移（同一字段被读出不同含义）'};
 h+='<div class="panel" style="margin-top:14px"><h2>三类差异（'+gaps.length+' 条）</h2>';
 if(!gaps.length)h+='<p class="sub">未登记任何差异。若 facts 里有只读/只写表，这里不能为空。</p>';
 else h+=gaps.map(function(g){return '<div class="gap"><b>'+e(g.id)+'</b> <span class="badge '+(g.level==='P0'?'risk':'warn')+'">'+e(g.level)+'</span> <span class="badge">'+e(typeNames[g.type]||g.type)+'</span>'
  +'<br>对象 <code>'+e(g.subject_ref)+'</code> '+(g.subject_detail?'<code>'+e(g.subject_detail)+'</code>':'')+'<br>'+e(g.detail)
  +'<br><span class="sub">规则 '+e(g.rule)+' · 状态 '+e(g.status)+' · 归属 '+tri(g.owner)+' · 建议 '+e(g.action)+' · '+ev(g.evidence)+'</span></div>';}).join('');
 return h+'</div>';}

/* ---------- 渲染循环 ---------- */
function render(){
 tabs();
 var body={overview:overview,entries:entriesView,interaction:interactionView,dataflow:dataflowView,infoflow:infoflowView}[state.view]();
 document.getElementById('main').innerHTML='<section aria-label="'+e(state.view)+'">'+body+'</section>';
 document.getElementById('foot').innerHTML='模型指纹 <code>'+e(data.fingerprint)+'</code> · 抽取 '+e(FA.extractor_version||'-')+' · 校验 '+e((data.report||{}).checker_version||'-')
  +' · 生成 '+e(meta.generated_at||'-')+' · 提交 '+e(meta.commit||'-')+' · 本页不含业务数据样例/凭据/内网地址（门禁 P-09 校验）';}
function setView(v){state.view=v;closeDrawer();render();}
function closeDrawer(){state.card=null;var d=document.getElementById('drawer');if(d){d.hidden=true;d.innerHTML='';}}
function drawer(html){var d=document.getElementById('drawer');d.hidden=false;d.innerHTML='<button class="close" onclick="closeDrawer()">关闭</button>'+html;d.scrollTop=0;}
function dl(rows){return '<dl>'+rows.map(function(r){return '<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>';}).join('')+'</dl>';}
function factsTable(name){var list=FA.tables||[];
 for(var i=0;i<list.length;i++){if(String(list[i].name).toLowerCase()===String(name).toLowerCase())return list[i];}return null;}
function touchedBy(id){return entries.filter(function(en){var sf=en.side_effects||{};
 return [].concat(sf.tables_read||[],sf.tables_write||[],sf.cache||[],sf.mq_produce||[],sf.mq_consume||[],sf.external||[])
  .some(function(x){return x.table===id||x.ref===id;});});}
function touchRows(id){var list=touchedBy(id);
 if(!list.length)return '<h3>使用方</h3><p class="sub">无入口声明使用它——"有数据无信息"候选，应登记进 gaps。</p>';
 return '<h3>使用方（'+list.length+' 条入口）</h3><table><thead><tr><th>入口</th><th>动作与列</th></tr></thead><tbody>'+list.map(function(en){
  var sf=en.side_effects||{},acts=[];
  (sf.tables_read||[]).forEach(function(x){if(x.table===id)acts.push('read('+(x.fields||[]).join(',')+')');});
  (sf.tables_write||[]).forEach(function(x){if(x.table===id)acts.push((x.op||'write')+'('+(x.fields||[]).join(',')+')');});
  [].concat(sf.cache||[],sf.mq_produce||[],sf.mq_consume||[],sf.external||[]).forEach(function(x){if(x.ref===id)acts.push(x.op||'use');});
  return '<tr class="clickable" data-card="'+e(en.id)+'"><td>'+e(en.id)+' '+e(en.identifier)+'</td><td><code>'+e(acts.join(' / '))+'</code></td></tr>';}).join('')+'</tbody></table>';}
function openResource(id){var o=byId[id];if(!o)return;
 var rows=[];
 if(String(id).charAt(0)==='T'){
  var f=factsTable(o.name)||{};
  rows.push(['归类',e(o.category||'-')+(o.category==='unclassified'?' <code>'+e(o.classification_unknown_reason||'')+'</code>':'')+' · 依据 '+e(o.classified_by||'-')]);
  rows.push(['分片',o.sharded?'<span class="badge warn">分片</span> '+e(o.shard_note||'')+' <code>'+e((o.physical_variants||[]).join(', '))+'</code>':'否']);
  rows.push(['facts 形态',e(f.access_shape||'未命中 facts')+' · 读 '+(f.reads||0)+' / 写 '+(f.writes||0)+(f.base_mapper?' · BaseMapper '+e(f.base_mapper):'')]);
  rows.push(['表名来源',e(f.table_name_source||'-')+' '+ev(f.table_name_evidence?[f.table_name_evidence]:[])]);
  rows.push(['命名推断',e((f.name_hint||{}).value||'-')]);
  rows.push(['DDL/迁移列',('DDL '+(f.ddl_columns_count||0)+' 列 · 迁移新增 '+(f.alter_columns_from_migrations||0)+' 列')+(f.zombie_candidate?' <span class="badge warn">僵尸候选</span>':'')]);
  rows.push(['列清单',(o.columns||f.columns||[]).map(function(c){return '<code>'+e(typeof c==='string'?c:c.name)+'</code>';}).join(' ')||'<span class="sub">无列级证据（无 DDL 且 SQL 用 select *）</span>']);
  rows.push(['facts 语句',(f.statements||[]).map(function(s){return '<code>'+e(s.op)+' '+e(s.id)+'</code> '+(s.conditional?'<span class="badge warn">conditional</span> ':'')+e(s.file)+':'+e(s.line);}).join('<br>')||'-']);
 } else if(String(id).charAt(0)==='C'){
  rows.push(['键形态','<code>'+e(o.key_pattern||'-')+'</code>'],['操作',(o.op_kinds||[]).map(function(x){return e(x);}).join(', ')||'-'],['TTL',tri(o.ttl)],['存储',e(o.store||'-')]);
 } else if(String(id).indexOf('MSG')===0){
  rows.push(['主题','<code>'+e(o.topic||'-')+'</code>'],['方向',e(o.direction||'-')]);
 } else {
  rows.push(['客户端',e(o.client||'-')],['目标','<code>'+e(o.target||'-')+'</code>'],['契约',e(o.contract||'-')],
   ['超时',tri(o.timeout)],['重试',tri(o.retry)],['降级',tri(o.degrade)],['归属',tri(o.owner)],
   ['黑盒',o.blackbox?'<span class="badge warn">是（内部不建模）</span>':'否']);
 }
 rows.push(['置信度',conf(o.confidence)],['证据',ev(o.evidence)]);
 drawer('<h2>'+e(id)+' · '+e(o.name||o.key_pattern||o.topic||o.label||'')+'</h2>'+dl(rows)+touchRows(id));}
function openChain(id){var en=byId[id];if(!en)return;
 drawer('<h2>'+e(id)+' · 调用链</h2><p class="sub">'+e(en.identifier)+'</p>'
  +'<ul class="tight">'+(((en.layers||[]).map(function(l){return '<li><code>'+e(l.layer)+'</code> '+e(l.where||('合并于 '+l.collapsed_in))+' '+ev(l.evidence)+'</li>';}).join(''))||'<li>无 layers（浅档卡，见 pattern_ref）</li>')+'</ul>'
  +(en.pattern_ref?'<p class="sub">pattern_ref='+e(en.pattern_ref)+'</p>':''));}
function openPattern(id){var p=byId[id];if(!p)return;
 var n=entries.filter(function(en){return en.pattern_ref===id;}).length;
 drawer('<h2>'+e(id)+' · '+e(p.name)+'</h2><p class="sub">适用：'+e(p.applies_when||'-')+' · 覆盖 '+n+' 条浅档入口</p>'
  +'<ul class="tight">'+(p.layers||[]).map(function(l){return '<li><code>'+e(l.layer)+'</code> '+e(l.where||l.collapsed_in)+' '+ev(l.evidence)+'</li>';}).join('')+'</ul>'
  +'<h3>横切</h3><ul class="tight">'+((p.cross_cutting||[]).map(function(x){return '<li>'+e(x)+'</li>';}).join('')||'<li>未声明</li>')+'</ul>'+ev(p.evidence));}
function refLink(ref,label){
 var o=byId[ref]||{};
 var linkable=!!o.identifier||String(ref).indexOf('T-')===0||String(ref).indexOf('CA-')===0||String(ref).indexOf('MSG-')===0||String(ref).indexOf('OUT-')===0;
 var text=e(label||(ref||'-'))+(o.name&&o.name!==ref?' '+e(trunc(o.name,26)):'');
 return linkable?'<span class="link" data-ref="'+e(ref)+'">'+text+'</span>':text;}
function nodeLink(id){return '<span class="link" data-node="'+e(id)+'">'+e(id)+'</span>';}
function openRef(id){var o=byId[id]||{};
 if(o.identifier)return openCard(id);
 if(String(id).indexOf('T-')===0||String(id).indexOf('CA-')===0||String(id).indexOf('MSG-')===0||String(id).indexOf('OUT-')===0)return openResource(id);}
function openNode(id){
 if(id.indexOf('E:')===0)return openCard(id.slice(2));
 if(id.indexOf('C:')===0)return openChain(id.slice(2));
 if(id.indexOf('R:PAT:')===0)return openPattern(id.slice(6));
 if(id.indexOf('R:')===0)return openResource(id.slice(2));
 var n=(window.__gnodes||{})[id]||null;
 var o=byId[id]||{};
 // 被 domain 聚合折入的节点不再单独落图：下钻到它指向的资源卡，而不是当成入口卡渲染。
 if(!n){if(o.identifier)return openCard(id);if(o.ref)return openRef(o.ref);return;}
 var outs=edges.filter(function(x){return x.from===n.id;}).map(function(x){return '<li><code>'+e(x.id)+'</code> <b>'+e(x.op)+'</b> → '+nodeLink(x.to)+' · '+e(x.trigger)+' · 幂等 '+tri(x.idempotent)+' · 频率 '+tri(x.frequency)+' · 量级 '+tri(x.volume)+' · 失败 '+e(x.failure_handling||'-')+'<br>'+ev(x.evidence)+'</li>';});
 var ins=edges.filter(function(x){return x.to===n.id;}).map(function(x){return '<li><code>'+e(x.id)+'</code> <b>'+e(x.op)+'</b> ← '+nodeLink(x.from)+' · '+ev(x.evidence)+'</li>';});
 drawer('<h2>'+e(n.id)+' · '+e(n.label)+'</h2><p class="sub">'+e(n.role||'')+' / '+e(n.type||'')+' / 域 '+e(n.domain||'-')+' / 指向 '+refLink(n.ref)+'</p>'
  +'<h3>出边</h3><ul class="tight">'+(outs.join('')||'<li>无</li>')+'</ul><h3>入边</h3><ul class="tight">'+(ins.join('')||'<li>无</li>')+'</ul>'
  +'<h3>证据</h3>'+ev(n.evidence)
  +(n.__members?'<h3>聚合成员（'+n.__members.length+'，已折入本节点）</h3><ul class="tight">'+n.__members.map(function(m){return '<li><code>'+e(m.id)+'</code> '+e(m.label)+' → '+refLink(m.ref)+'</li>';}).join('')+'</ul>':''));}
document.addEventListener('click',function(ev2){
 var t=ev2.target;
 var tab=t.closest&&t.closest('[data-v]');if(tab){setView(tab.getAttribute('data-v'));return;}
 var node=t.closest&&t.closest('[data-node]');if(node){openNode(node.getAttribute('data-node'));return;}
 var rf=t.closest&&t.closest('[data-ref]');if(rf){openRef(rf.getAttribute('data-ref'));return;}
 var card=t.closest&&t.closest('[data-card]');if(card){openCard(card.getAttribute('data-card'));return;}
 if(t.closest&&t.closest('.drawer')===null&&t.id!=='q')closeDrawer();});
document.addEventListener('change',function(ev2){var s=ev2.target;var k=s.getAttribute&&s.getAttribute('data-k');if(!k)return;
 state[k]=s.type==='checkbox'?s.checked:s.value;render();});
document.addEventListener('keyup',function(ev2){if(ev2.target.id==='q'){state.q=ev2.target.value.trim().toLowerCase();render();}});
document.addEventListener('mouseover',function(ev2){var g=ev2.target.closest&&ev2.target.closest('[data-node]');if(!g)return;hl(g.getAttribute('data-node'));});
document.addEventListener('mouseout',function(ev2){if(ev2.target.closest&&ev2.target.closest('[data-node]'))clear();});
function reach(start,adj){var seen={},q=[start];
 while(q.length){var c=q.shift();(adj[c]||[]).forEach(function(nx){if(!seen[nx]){seen[nx]=1;q.push(nx);}});}
 return seen;}
function hl(id){
 var down=reach(id,window.__down||{}),up=reach(id,window.__up||{});
 var dn=0,un=0,dh=0,uh=0;
 document.querySelectorAll('.node').forEach(function(n){var k=n.getAttribute('data-node');
  var isSelf=k===id;
  if(!isSelf&&down[k])dn+=1;
  if(!isSelf&&up[k])un+=1;
  n.classList.toggle('sel',isSelf);
  n.classList.toggle('down',!isSelf&&!!down[k]);
  n.classList.toggle('up',!isSelf&&!!up[k]);});
 document.querySelectorAll('.edge').forEach(function(p){
  var a=p.getAttribute('data-from'),b=p.getAttribute('data-to');
  var d=(a===id||!!down[a])&&!!down[b], u=!d&&((b===id||!!up[b])&&!!up[a]);
  if(d)dh+=1;
  if(u)uh+=1;
  p.classList.toggle('hl-down',d);p.classList.toggle('hl-up',u);});
 var st=document.getElementById('hlstat');
 if(st)st.innerHTML='悬停 <code>'+e(id)+'</code>：下游 <b>'+dn+'</b> 节点 / '+dh+' 边（红）· 上游 <b>'+un+'</b> 节点 / '+uh+' 边（绿）· 闭包为完整传递，未截断';}
function clear(){
 document.querySelectorAll('.node.sel,.node.down,.node.up').forEach(function(n){n.classList.remove('sel','down','up');});
 document.querySelectorAll('.edge.hl-down,.edge.hl-up').forEach(function(p){p.classList.remove('hl-down','hl-up');});
 var st=document.getElementById('hlstat');if(st)st.innerHTML='';}
window.closeDrawer=closeDrawer;window.openCard=openCard;window.openNode=openNode;window.setView=setView;
render();
})();
`;

function main() {
  let args;
  try { args = parseArgs(process.argv); } catch (error) { fail(error.message); return 2; }
  let loaded;
  try { loaded = load(args.root); } catch (error) { fail(error.message); return 2; }
  if (loaded.missing.length) {
    fail(`缺少 ${loaded.missing.join(', ')}：模型未生成或未落盘，先完成 S2（填 panorama/*.json）再渲染。`);
    return 2;
  }
  if (loaded.models.entries.fill_status === 'skeleton') {
    fail('entries.json 仍是骨架（fill_status=skeleton）：骨架不是成品，填完语义字段再渲染。');
    return 2;
  }
  const payload = {
    renderer_version: RENDERER_VERSION,
    generated_at: new Date().toISOString(),
    fingerprint: modelFingerprint(loaded.models),
    models: loaded.models,
    facts: loaded.facts,
    report: loaded.report,
  };
  const html = shell(payload);
  if (!args.dryRun) {
    fs.mkdirSync(path.dirname(args.out), { recursive: true });
    fs.writeFileSync(args.out, html, 'utf8');
  }
  process.stdout.write(`${JSON.stringify({
    out: path.isAbsolute(args.out) ? args.out : args.out,
    dry_run: args.dryRun,
    bytes: Buffer.byteLength(html, 'utf8'),
    model_fingerprint: payload.fingerprint,
    gate: payload.report ? { valid: payload.report.valid, errors: (payload.report.errors || []).length, notices: (payload.report.notices || []).length } : 'check-report.json 不存在（先跑 panorama-check.js）',
    counts: {
      entries: (payload.models.entries.entries || []).length,
      tables: (payload.models.entries.tables || []).length,
      dataflow_nodes: (payload.models.dataFlow.nodes || []).length,
      dataflow_edges: (payload.models.dataFlow.edges || []).length,
      info_items: (payload.models.infoFlow.items || []).length,
      gaps: (payload.models.infoFlow.gaps || []).length,
    },
  }, null, 2)}\n`);
  return 0;
}

if (require.main === module) process.exitCode = main();

module.exports = { shell, load, CSS, CLIENT };
