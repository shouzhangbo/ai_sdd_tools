'use strict';
const assert = require('assert');
const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tool = path.resolve(__dirname, 'panorama-check.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'panorama-check-'));
const dir = path.join(root, '.aisdd', 'knowledges', 'panorama');
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.writeFileSync(path.join(root, 'src', 'DemoController.java'), 'class Demo {\n  String demo() { return "x"; }\n}\n');

const AT = 'src/DemoController.java:2';
const facts = {
  schema_version: '1',
  denominator: { source: 'facts_static_scan', entry_count: 1, by_kind: { HTTP: 1 }, items: [{ kind: 'HTTP', identifier: 'GET /demo', at: AT }] },
  tables: [{ name: 'demo_note', writes: 1, reads: 1, base_mapper: null, access_shape: 'read_write_explicit', zombie_candidate: false }],
  sql_statements: [{ id: 'insertNote', namespace: 'DemoMapper', op: 'insert', file: AT }],
};
const baseFactsJson = JSON.stringify(facts);

const meta = {
  schema_version: '1', analysis_mode: 'static', runtime_evidence: 'unverified',
  denominator: { source: 'engine_scan', entry_count: 1 },
  inputs: { ddl: 'absent', gateway_log: 'absent', apm: 'absent', scheduler_console: 'absent', config_center: 'absent' },
};
function baseEntry() {
  return {
    id: 'EP-HTTP-001', kind: 'HTTP', identifier: 'GET /demo', name: '示例读', purpose: '返回一条笔记',
    visibility: 'explicit', lifecycle: 'unknown', lifecycle_basis: 'static_proxy', deep: true,
    layers: [{ layer: 'L2=L4', collapsed_in: 'DemoController', evidence: [AT] }],
    side_effects: { tables_read: [], tables_write: [{ table: 'T-001', via: 'insertNote', evidence: [AT] }], cache: [], mq_produce: [], mq_consume: [], external: [] },
    side_effect_none_reason: '',
    auth: { value: 'unknown', availability: 'not_found', reason: '仓库内无鉴权注解' },
    idempotency: { value: 'unknown', availability: 'no_input', missing_input: '网关配置不在仓库内' },
    sla: { value: 'unknown', availability: 'no_input', missing_input: '无 APM' },
    rate_limit: { value: 'unknown', availability: 'no_input', missing_input: '网关配置' },
    timeout_retry: { value: 'unknown', availability: 'no_input', missing_input: '配置文件未声明' },
    flows: { data_flow_edges: ['L-001'], info_items: ['IF-001'] },
    evidence: [AT], confidence: { source: 'S', strength: 'strong' },
  };
}
let entry = baseEntry();
const entries = {
  schema_version: '1', fill_status: 'filled', pattern_library: [], caches: [], messages: [], outbound: [],
  tables: [{ id: 'T-001', name: 'demo_note', category: 'transaction', evidence: [AT] }],
  entries: [entry],
};
const dataFlow = {
  schema_version: '1', lineage: [], aggregations: [],
  nodes: [
    { id: 'N-001', role: 'source', type: 'entry', label: 'GET /demo', ref: 'EP-HTTP-001', evidence: [AT], confidence: { source: 'S', strength: 'strong' } },
    { id: 'N-002', role: 'store', type: 'table', label: 'demo_note', ref: 'T-001', evidence: [AT], confidence: { source: 'S', strength: 'strong' } },
  ],
  edges: [{ id: 'L-001', from: 'N-001', to: 'N-002', op: 'insert', timing: 'sync', trigger: '请求内', idempotent: { value: 'unknown', availability: 'not_found', reason: '无唯一索引' }, frequency: { value: 'unknown', availability: 'no_input', missing_input: 'APM' }, volume: { value: 'unknown', availability: 'no_input', missing_input: 'APM' }, evidence: [AT], confidence: { source: 'S', strength: 'strong' } }],
};
const infoFlow = {
  schema_version: '1', gaps: [],
  items: [{ id: 'IF-001', name: '笔记内容', producer: 'EP-HTTP-001', carrier_kind: 'mysql', carrier_ref: 'T-001',
    consumers: [{ value: 'App 详情页', kind: 'system', source: 'S', evidence: [AT], use: '展示给-user' }],
    timeliness: { value: 'unknown', availability: 'no_input', missing_input: '人工确认' },
    accuracy: { value: 'unknown', availability: 'no_input', missing_input: '人工确认' },
    supply_break_impact: { value: 'unknown', availability: 'no_input', missing_input: '人工确认' },
    evidence: [AT], confidence: { source: 'S', strength: 'medium' } }],
};

function write(name, value) { fs.writeFileSync(path.join(dir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8'); }
const pristine = JSON.stringify({ meta, entries, dataFlow, infoFlow });

function run() {
  write('facts.json', facts); write('meta.json', meta); write('entries.json', entries); write('data-flow.json', dataFlow); write('info-flow.json', infoFlow);
  const result = childProcess.spawnSync('node', [tool, root, '--quiet'], { encoding: 'utf8' });
  const reportFile = JSON.parse(fs.readFileSync(path.join(dir, 'check-report.json'), 'utf8'));
  return { status: result.status, out: JSON.parse(result.stdout), errors: reportFile.errors, notices: reportFile.notices };
}

function report() { return run(); }

function restore() {
  const base = JSON.parse(pristine);
  Object.assign(meta, base.meta);
  entries.tables = base.entries.tables;
  entries.pattern_library = base.entries.pattern_library;
  entries.messages = base.entries.messages;
  entries.outbound = base.entries.outbound;
  entries.entries = [baseEntry()];
  entry = entries.entries[0];
  Object.assign(dataFlow, base.dataFlow);
  Object.assign(infoFlow, base.infoFlow);
  facts.tables[0] = JSON.parse(baseFactsJson).tables[0];
}

// 1. happy path
let r = run();
assert.equal(r.status, 0, JSON.stringify(r.errors));
assert.equal(r.out.valid, true);

// 2. skeleton must not pass
restore(); entry._fill = ['name'];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /骨架/.test(e.message)), 'skeleton blocked');
assert.equal(r.status, 2);

// 3. dead evidence
restore(); entry.evidence = ['src/Nope.java:1'];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-02' && /不存在/.test(e.message)), 'missing file blocked');

restore(); entry.evidence = ['src/DemoController.java:99'];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-02' && /越界/.test(e.message)), 'line overflow blocked');

// 4. dangling reference
restore(); entry.flows.info_items = ['IF-404'];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-01' && /IF-404/.test(e.message)), 'dangling id blocked');

// 5. unknown vs 漏填
restore(); entry.auth = 'unknown';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /availability/.test(e.message)), 'bare unknown blocked');
restore(); entry.auth = { value: 'unknown', availability: 'no_input' };
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /missing_input/.test(e.message)), 'no_input without source named');

// 6. denominator drift
restore(); meta.denominator.entry_count = 2;
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-03' && /≠/.test(e.message)), 'denominator mismatch blocked');
restore(); entry.identifier = 'GET /other';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-03' && /无卡/.test(e.message)), 'card not in facts blocked');

// 7. read/write contradicts facts
restore(); entry.side_effects.tables_read = [{ table: 'T-001', via: 'insertNote', evidence: [AT] }];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-04' && /facts 显示该语句为 insert/.test(e.message)), 'read/write conflict blocked');

// 8. table not classified
restore(); entries.tables[0].category = 'unknown_kind';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-05' && /非法/.test(e.message)), 'bad category blocked');
restore(); entries.tables = [];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-05' && /未归类/.test(e.message)), 'unclassified table blocked');

// 9. silent card without reason
restore(); entry.side_effects.tables_write = []; entry.side_effect_none_reason = '';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-07' && /side_effect_none_reason/.test(e.message)), 'no side effect needs a reason');

// 10. written table with no declaring entry
restore(); entries.entries = []; meta.denominator.entry_count = 0;
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-08' && /demo_note/.test(e.message)), 'write without entry blocked');

// 11. aspirational runtime claim
restore(); meta.runtime_evidence = 'verified';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-17' && /verified/.test(e.message)), 'runtime claim blocked');
restore(); meta.analysis_mode = 'static_with_runtime';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-17' && /provided/.test(e.message)), 'mode without runtime input blocked');

// 12. stale site fingerprint
restore();
const site = path.join(root, '.aisdd', 'knowledges', 'visualizations');
fs.mkdirSync(site, { recursive: true });
fs.writeFileSync(path.join(site, 'panorama.html'), '<html>old</html>', 'utf8');
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-10' && /指纹/.test(e.message)), 'stale site blocked');
fs.rmSync(site, { recursive: true, force: true });

// 13. zombie candidate must be registered as a gap
restore(); facts.tables[0].zombie_candidate = true; facts.tables[0].access_shape = 'read_only_explicit_sql'; facts.tables[0].writes = 0;
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-11' && /僵尸候选表/.test(e.message)), 'unregistered zombie blocked');
infoFlow.gaps = [{ id: 'FND-001', type: 'data_without_info', subject_ref: 'T-001', detail: '只读无写', rule: 'P-12', level: 'P2', action: '确认写入方', evidence: [AT], status: 'open' }];
r = run(); assert.equal(r.status, 0, JSON.stringify(r.errors));

// 14. consumer provenance
restore(); infoFlow.items[0].consumers[0].source = 'H';
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /confirmed_by/.test(e.message)), 'H consumer needs a name');
restore(); infoFlow.items[0].consumers = [];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /data_without_info/.test(e.message)), 'consumerless info item blocked');

// 15. shallow cards may point at a pattern instead of re-describing layers
restore(); entry.deep = false; delete entry.layers;
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-06' && /pattern_ref/.test(e.message)), 'shallow card needs pattern_ref');
entries.pattern_library = [{ id: 'PAT-001', name: '通用读', evidence: [AT] }];
entry.pattern_ref = 'PAT-001';
delete entry.auth; delete entry.sla; delete entry.rate_limit; delete entry.timeout_retry; delete entry.idempotency;
r = run(); assert.equal(r.status, 0, JSON.stringify(r.errors));

// 16. artifacts must stay desensitised
restore(); entries.messages = [{ id: 'MSG-001', topic: 'note.created', direction: 'produce', evidence: [AT], confidence: { source: 'S', strength: 'medium' }, note: 'password="hunter2hunter2"' }];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-09' && /明文凭据/.test(e.message)), 'credentials in artifacts blocked');

// 17. entry side effects and data-flow edges must back each other
restore();
dataFlow.edges = [];
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-18' && /EP-HTTP-001 → T-001 的边/.test(e.message)), 'declared effect with no edge blocked');

restore();
entries.caches = [{ id: 'CA-001', name: 'demo_cache_key', evidence: [AT] }];
dataFlow.nodes.push({ id: 'N-003', role: 'store', type: 'cache', label: 'demo_cache', ref: 'CA-001', evidence: [AT], confidence: { source: 'S', strength: 'strong' } });
dataFlow.edges.push({ id: 'L-002', from: 'N-001', to: 'N-003', op: 'update', timing: 'sync', trigger: '请求内', idempotent: { value: 'unknown', availability: 'not_found', reason: '无' }, frequency: { value: 'unknown', availability: 'no_input', missing_input: 'APM' }, volume: { value: 'unknown', availability: 'no_input', missing_input: 'APM' }, evidence: [AT], confidence: { source: 'S', strength: 'strong' } });
r = report(); assert.ok(r.errors.some((e) => e.rule === 'P-18' && /side_effects 未声明/.test(e.message)), 'edge with no card declaration blocked');
entry.side_effects.cache = [{ ref: 'CA-001', op: 'update', evidence: [AT] }];
r = run(); assert.equal(r.status, 0, JSON.stringify(r.errors));

process.stdout.write('panorama-check tests passed\n');
