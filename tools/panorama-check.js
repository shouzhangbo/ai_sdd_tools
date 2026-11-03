#!/usr/bin/env node
'use strict';

/**
 * Acceptance gate for the panorama-site skill.
 *
 * It only enforces rules that are decidable from the model files, facts.json and
 * the repository itself. Rules that need human judgement are listed in
 * `not_machine_checked` instead of being silently skipped, so a passing run never
 * reads as "everything verified".
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CHECKER_VERSION = '1.1.0';
const PANORAMA = ['.aisdd', 'knowledges', 'panorama'];
const ID_RE = /^(EP|OUT|T|CA|MSG|N|L|IF|FND|PAT)-[A-Za-z0-9_.:/-]+$/;
const PLACEHOLDER_RE = /^<[^<>]*>$/;
const EMPTY_TOKENS = ['', 'N/A', 'n/a', 'NA', 'TBD', '待补', '待确认', 'unknown'];
const CONFIDENCE_SOURCES = ['S', 'R', 'H', 'I'];
const STRENGTHS = ['strong', 'medium', 'weak'];
const LIFECYCLES = ['active', 'low_frequency', 'zombie_suspected', 'deprecated', 'unknown'];
const TRISTATE_FIELDS = ['auth', 'idempotency', 'sla', 'rate_limit', 'timeout_retry'];
// Full metadata is only demanded of `deep` cards, and only for the fields that a
// job or a lifecycle hook can even have: a @Scheduled method has no rate limit.
const TRISTATE_REQUIRED_BY_KIND = {
  HTTP: ['auth', 'idempotency', 'rate_limit', 'sla', 'timeout_retry'],
  RPC: ['auth', 'idempotency', 'rate_limit', 'sla', 'timeout_retry'],
  WS: ['auth', 'idempotency', 'rate_limit', 'sla', 'timeout_retry'],
  MQ: ['idempotency', 'timeout_retry'],
  JOB: ['idempotency', 'timeout_retry'],
  EVENT: ['idempotency', 'timeout_retry'],
  SYNC: ['idempotency', 'timeout_retry'],
  CLI: ['idempotency'],
  LIFECYCLE: ['idempotency'],
};

const RULES = {
  'P-01': { level: 'P0', title: '悬空引用：模型引用的 ID 未声明' },
  'P-02': { level: 'P0', title: '证据失效：文件:行号 不存在或越界' },
  'P-03': { level: 'P0', title: '分母不一致：入口卡与声明分母/facts 不吻合' },
  'P-04': { level: 'P0', title: '副作用与事实冲突：表名或读写方向与抽取事实不符' },
  'P-05': { level: 'P0', title: '表未归类：facts 出现的表未进入归类清单' },
  'P-06': { level: 'P1', title: '漏填：必填字段缺失或为占位（含出站契约三态；unknown 三态除外）' },
  'P-07': { level: 'P1', title: '无副作用且未给原因' },
  'P-08': { level: 'P1', title: '有表无写入入口：facts 显示有写但无入口声明' },
  'P-09': { level: 'P0', title: '敏感数据进入产物' },
  'P-10': { level: 'P0', title: '模型与站点不一致：HTML 指纹 ≠ 当前模型' },
  'P-11': { level: 'P1', title: '缺口未闭环：partial/unknown 血缘、僵尸候选表未在 gaps 登记' },
  'P-12': { level: 'P2', title: '僵尸候选：显式 SQL 显示单向读写（仅提示，结论需人工确认）' },
  'P-17': { level: 'P0', title: '运行时声明与输入不符：无外部输入却声明 runtime_evidence' },
  'P-18': { level: 'P1', title: '入口卡副作用与数据流边不吻合：边无声明支撑，或 deep 卡副作用未落边' },
};

const NOT_MACHINE_CHECKED = [
  { id: 'P-13', level: 'P2', title: '疑似语义漂移', how: 'Agent 判断，逐条写入 info-flow gaps 并标 semantic_drift + 待确认' },
  { id: 'P-14', level: 'P1', title: '分层违规（L4 反向依赖 L1、跨层直连）', how: 'Agent 结合调用链判断，工具不阻断' },
  { id: 'P-15', level: 'P1', title: '信息流消费者来源核实', how: '人工确认，标 confidence.source = H 并填 confirmed_by' },
  { id: 'P-16', level: 'P0/P1', title: '运行时对账差异', how: '需外部日志/trace 输入，人工放入 panorama/inputs/' },
];

function fail(message) { process.stderr.write(`panorama-check: ${message}\n`); }

function levelOf(rule) { return RULES[rule] ? RULES[rule].level : 'P1'; }

/** `entries` + `$.entries[0].id` → `entries.entries[0].id` so messages are copy-pasteable JSON paths. */
function label(modelName, where) { return where === '$' ? modelName : modelName + where.slice(1); }

function parseArgs(argv) {
  const args = { root: '.', report: null, quiet: false };
  for (let index = 2; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--report') args.report = argv[++index];
    else if (token === '--quiet') args.quiet = true;
    else if (token.startsWith('-')) throw new Error(`unknown argument: ${token}`);
    else if (args.root === '.') args.root = token;
    else throw new Error('only one project root accepted');
  }
  args.root = path.resolve(args.root);
  args.dir = path.join(args.root, ...PANORAMA);
  args.report = args.report ? path.resolve(args.root, args.report) : path.join(args.dir, 'check-report.json');
  return args;
}

function toPosix(value) { return value.split(path.sep).join('/'); }

function readJson(file) {
  if (!fs.existsSync(file)) return { missing: true, file: toPosix(path.relative(process.cwd(), file)) };
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { return { broken: true, message: error.message, file }; }
}

function walk(node, visit, trail) {
  const at = trail || '$';
  if (Array.isArray(node)) { node.forEach((item, index) => walk(item, visit, `${at}[${index}]`)); return; }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) { visit(key, value, `${at}.${key}`, node); walk(value, visit, `${at}.${key}`); }
    return;
  }
  visit(null, node, at, null);
}

const lineCountCache = new Map();
function lineCount(root, relative) {
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep)) return null;
  if (!lineCountCache.has(absolute)) {
    if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) lineCountCache.set(absolute, -1);
    else lineCountCache.set(absolute, fs.readFileSync(absolute, 'utf8').split('\n').length);
  }
  const count = lineCountCache.get(absolute);
  return count === -1 ? null : count;
}

function evidenceTargets(prefix, value, out) {
  if (typeof value === 'string') { out.push({ ref: value, where: prefix }); return; }
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (typeof item === 'string') out.push({ ref: item, where: prefix });
    else if (item && (item.file || item.path)) out.push({ ref: `${item.file || item.path}:${item.line || ''}`, where: prefix });
    else out.push({ ref: '', where: prefix });
  }
}

function checkEvidence(root, refs, errors) {
  const seen = new Set();
  for (const item of refs) {
    const match = /^(.+):(\d+)$/.exec(item.ref.trim());
    if (!match) { errors.push({ rule: 'P-02', message: `${item.where} 证据格式须为 文件:行号，实为 "${item.ref}"` }); continue; }
    const relative = match[1].replace(/^\.\//, '');
    if (path.isAbsolute(relative) || relative.includes('..')) { errors.push({ rule: 'P-02', message: `${item.where} 证据路径必须是仓库内相对路径: ${relative}` }); continue; }
    const key = `${relative}:${match[2]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const total = lineCount(root, relative);
    if (total === null) errors.push({ rule: 'P-02', message: `${item.where} 证据文件不存在: ${relative}` });
    else if (Number(match[2]) < 1 || Number(match[2]) > total) errors.push({ rule: 'P-02', message: `${item.where} 行号越界: ${relative}:${match[2]}（文件共 ${total} 行）` });
  }
}

function checkTriState(where, value, errors) {
  if (value === undefined || value === null) { errors.push({ rule: 'P-06', message: `${where} 缺失（unknown 需显式写对象，不得省略）` }); return; }
  if (typeof value === 'string') {
    if (value.trim().toLowerCase() === 'unknown') errors.push({ rule: 'P-06', message: `${where} 写了裸 "unknown"，缺 availability` });
    else errors.push({ rule: 'P-06', message: `${where} 须为 {value, availability} 对象或可证值，实为 "${value}"` });
    return;
  }
  if (typeof value !== 'object') { errors.push({ rule: 'P-06', message: `${where} 类型不正确` }); return; }
  const raw = value.value;
  if (raw === undefined || (typeof raw === 'string' && EMPTY_TOKENS.includes(raw.trim()) && raw.trim().toLowerCase() !== 'unknown')) {
    errors.push({ rule: 'P-06', message: `${where}.value 漏填（"${raw === undefined ? '缺失' : raw}"）；查无实据请写 value:"unknown" + availability` });
    return;
  }
  if (typeof raw === 'string' && raw.trim().toLowerCase() === 'unknown') {
    if (!['no_input', 'not_found'].includes(value.availability)) errors.push({ rule: 'P-06', message: `${where}.availability 须为 no_input|not_found，实为 "${value.availability || '缺失'}"` });
    else if (value.availability === 'no_input' && !value.missing_input) errors.push({ rule: 'P-06', message: `${where} availability=no_input 必须说明 missing_input（缺哪个输入源）` });
    else if (value.availability === 'not_found' && !value.reason) errors.push({ rule: 'P-06', message: `${where} availability=not_found 必须说明 reason（查过哪些位置）` });
  }
}

function declaredIds(models) {
  const declared = { EP: new Set(), OUT: new Set(), T: new Set(), CA: new Set(), MSG: new Set(), N: new Set(), L: new Set(), IF: new Set(), FND: new Set(), PAT: new Set() };
  const add = (set, list) => { for (const item of list || []) if (item && item.id) set.add(item.id); };
  add(declared.EP, models.entries.entries);
  add(declared.PAT, models.entries.pattern_library);
  add(declared.T, models.entries.tables);
  add(declared.CA, models.entries.caches);
  add(declared.MSG, models.entries.messages);
  add(declared.OUT, models.entries.outbound);
  add(declared.N, models.dataFlow.nodes);
  add(declared.L, models.dataFlow.edges);
  add(declared.IF, models.infoFlow.items);
  add(declared.FND, models.infoFlow.gaps);
  return declared;
}

function modelFingerprint(models) {
  const hash = crypto.createHash('sha256');
  for (const key of ['meta', 'entries', 'dataFlow', 'infoFlow']) hash.update(JSON.stringify(models[key] || null));
  return hash.digest('hex').slice(0, 16);
}

function validate(root, models, facts) {
  const errors = [];
  const notices = [];
  const entries = Array.isArray(models.entries.entries) ? models.entries.entries : [];
  const tables = Array.isArray(models.entries.tables) ? models.entries.tables : [];
  const declared = declaredIds(models);

  /* P-01 悬空引用 */
  const refSites = [];
  for (const [name, model] of [['entries', models.entries], ['data-flow', models.dataFlow], ['info-flow', models.infoFlow]]) {
    walk(model, (key, value, where) => { if (typeof value === 'string' && ID_RE.test(value)) refSites.push({ key, value, where: label(name, where) }); });
  }
  for (const site of refSites) {
    const prefix = site.value.split('-')[0];
    if (!declared[prefix]) continue;
    if (!declared[prefix].has(site.value)) errors.push({ rule: 'P-01', message: `${site.where} 引用未声明的 ${site.value}（${site.key}）` });
  }

  /* P-02 证据 */
  const refs = [];
  const EVIDENCE_KEYS = new Set(['evidence', 'table_name_evidence', 'migration_evidence', 'shard_evidence_file']);
  for (const [name, model] of [['meta', models.meta], ['entries', models.entries], ['data-flow', models.dataFlow], ['info-flow', models.infoFlow]]) {
    walk(model, (key, value, where) => { if (EVIDENCE_KEYS.has(key)) evidenceTargets(label(name, where), value, refs); });
  }
  checkEvidence(root, refs, errors);

  /* P-03 分母 */
  const denominator = (models.meta && models.meta.denominator) || {};
  if (!['engine_scan', 'manual'].includes(denominator.source)) errors.push({ rule: 'P-03', message: `meta.denominator.source 须为 engine_scan|manual，实为 "${denominator.source || '缺失'}"` });
  if (Number(denominator.entry_count) !== entries.length) errors.push({ rule: 'P-03', message: `声明分母 ${denominator.entry_count} ≠ 实际入口卡 ${entries.length}` });
  for (const entry of entries) {
    if (!/^EP-[A-Za-z]+-\d+$/.test(String(entry.id || ''))) errors.push({ rule: 'P-03', message: `入口 ID 不符合 EP-{KIND}-{NNN}: ${entry.id}` });
    if (!entry.identifier) errors.push({ rule: 'P-03', message: `${entry.id} 缺 identifier，无法与分母对账` });
  }
  if (denominator.source === 'engine_scan') {
    if (!facts || !facts.denominator || !Array.isArray(facts.denominator.items)) {
      errors.push({ rule: 'P-03', message: 'facts.denominator.items 缺失：facts.json 由旧版抽取器生成，重跑 panorama-extract.js' });
    } else {
      const keyed = (item) => `${item.kind}::${item.identifier}`;
      const carded = new Set(entries.map((entry) => keyed(entry)));
      const missing = facts.denominator.items.filter((item) => !carded.has(keyed(item)));
      if (missing.length) errors.push({ rule: 'P-03', message: `facts 分母中 ${missing.length} 条入口无卡，前 10 条: ${missing.slice(0, 10).map((item) => `${item.kind} ${item.identifier}`).join(' | ')}` });
      const factKeys = new Set(facts.denominator.items.map(keyed));
      for (const entry of entries) {
        if (factKeys.has(keyed(entry))) continue;
        if (entry.visibility !== 'implicit') errors.push({ rule: 'P-03', message: `${entry.id} 不在静态分母内，须标 visibility:"implicit" 并给证据（动态注册/SPI/网关路由）` });
        else if (!(entry.evidence || []).length) errors.push({ rule: 'P-03', message: `${entry.id} 声明为隐式入口但无证据` });
      }
    }
  }
  if (denominator.source === 'manual' && (!denominator.declared_by || String(denominator.declared_by).trim().toLowerCase() === 'unknown:no_input')) {
    errors.push({ rule: 'P-03', message: 'denominator.source=manual 必须填 declared_by（谁确认的人工分母）' });
  }

  /* P-04 副作用与事实一致 */
  const factTableByName = new Map((facts ? facts.tables : []).map((table) => [String(table.name).toLowerCase(), table]));
  const tableIdToName = new Map(tables.map((table) => [table.id, String(table.name || '').toLowerCase()]));
  const tableIdByName = new Map(tables.map((table) => [String(table.name || '').toLowerCase(), table.id]));
  const statementIndex = new Map();
  for (const statement of (facts ? facts.sql_statements : [])) {
    if (!statement.id) continue;
    statementIndex.set(statement.id.toLowerCase(), statement);
    if (statement.namespace) statementIndex.set(`${statement.namespace}.${statement.id}`.toLowerCase(), statement);
  }
  for (const table of tables) {
    if (table.origin === 'external') continue;
    if (!factTableByName.has(String(table.name).toLowerCase())) errors.push({ rule: 'P-04', message: `表 ${table.id} "${table.name}" 不在 facts.tables 中；facts 里没有的表须标 origin:"external" 并给证据来源` });
  }
  for (const entry of entries) {
    const effects = entry.side_effects || {};
    for (const item of effects.tables_read || []) {
      const name = tableIdToName.get(item.table);
      if (name === undefined) continue;
      const statement = item.via ? statementIndex.get(String(item.via).toLowerCase()) : null;
      if (statement && ['insert', 'update', 'delete'].includes(statement.op)) errors.push({ rule: 'P-04', message: `${entry.id} 声明读 ${item.via}，但 facts 显示该语句为 ${statement.op}` });
      if (!statement && item.via && factTableByName.get(name) && !factTableByName.get(name).base_mapper) notices.push({ rule: 'P-04', level: 'P1', message: `${entry.id} 的 via "${item.via}" 未命中 facts 语句（可能是 BaseMapper 方法名，需人工确认）` });
    }
    for (const item of effects.tables_write || []) {
      const statement = item.via ? statementIndex.get(String(item.via).toLowerCase()) : null;
      if (statement && statement.op === 'select') errors.push({ rule: 'P-04', message: `${entry.id} 声明写 ${item.via}，但 facts 显示该语句为 select` });
    }
  }

  /* P-18 入口卡副作用 ↔ 数据流边（双向）：血缘视图的每条边都必须有卡声明支撑，deep 卡的每项副作用都必须落边 */
  const nodeRefById = new Map((models.dataFlow.nodes || []).map((node) => [node.id, String(node.ref || '')]));
  const cardById = new Map((models.entries.entries || []).map((card) => [card.id, card]));
  const effectRefs = (card) => {
    const effects = card.side_effects || {};
    return new Set([].concat(effects.tables_read || [], effects.tables_write || [], effects.cache || [], effects.mq_produce || [], effects.mq_consume || [], effects.external || [])
      .map((item) => String(item.table || item.ref || '')).filter(Boolean));
  };
  const outRefsByNode = new Map();
  let edgePairsChecked = 0;
  for (const edge of models.dataFlow.edges || []) {
    const from = nodeRefById.get(edge.from) || '';
    const to = nodeRefById.get(edge.to) || '';
    if (!from || !to) continue;
    if (!outRefsByNode.has(from)) outRefsByNode.set(from, new Set());
    outRefsByNode.get(from).add(to);
  }
  for (const edge of models.dataFlow.edges || []) {
    const from = nodeRefById.get(edge.from) || '';
    const to = nodeRefById.get(edge.to) || '';
    const card = cardById.get(from);
    if (!card) continue;
    edgePairsChecked += 1;
    if (!effectRefs(card).has(to)) errors.push({ rule: 'P-18', message: `边 ${edge.id} 让入口 ${from} 触达 ${to || '(无 ref)'}，但 ${from}.side_effects 未声明该资源` });
  }
  let deepEffectsDeclared = 0, deepEffectsUnlinked = 0;
  for (const card of models.entries.entries || []) {
    if (!card.deep) continue;
    const declared = effectRefs(card);
    if (!declared.size) continue;
    const linked = new Set();
    for (const [ref, targets] of outRefsByNode) {
      if (ref !== card.id) continue;
      for (const target of targets) linked.add(target);
    }
    deepEffectsDeclared += declared.size;
    for (const ref of declared) if (!linked.has(ref)) { deepEffectsUnlinked += 1; errors.push({ rule: 'P-18', message: `deep 卡 ${card.id} 声明副作用 ${ref}，但 data-flow 没有 ${card.id} → ${ref} 的边（血缘视图会漏这条线）` }); }
  }

  /* P-05 表归类 */
  const classified = new Set(tables.map((table) => String(table.name).toLowerCase()));
  const unclassified = tables.filter((table) => table.category === 'unclassified').map((table) => String(table.name).toLowerCase());
  const missingClass = (facts ? facts.tables : []).filter((table) => !classified.has(String(table.name).toLowerCase()));
  if (missingClass.length) errors.push({ rule: 'P-05', message: `${missingClass.length} 张 facts 表未归类，前 10 张: ${missingClass.slice(0, 10).map((table) => table.name).join(', ')}（确实无法判定时须在清单写 category:"unclassified" + 原因）` });
  for (const table of tables) {
    if (!['master', 'transaction', 'config', 'log_audit', 'report', 'temp', 'integration', 'unclassified'].includes(table.category)) errors.push({ rule: 'P-05', message: `表 ${table.id} category "${table.category || '缺失'}" 非法` });
    if (table.category === 'unclassified' && !table.classification_unknown_reason) errors.push({ rule: 'P-05', message: `表 ${table.id} 标 unclassified 但没写 classification_unknown_reason` });
  }

  /* P-06 / P-07 入口卡完整性 */
  if (models.entries.fill_status === 'skeleton' || (models.entries.entries || []).some((entry) => Array.isArray(entry._fill) && entry._fill.length)) {
    errors.push({ rule: 'P-06', message: 'entries.json 仍是骨架（存在 _fill 或 fill_status=skeleton）：语义字段未填完不得通过门禁' });
  }
  let evidenceBearing = 0;
  for (const entry of entries) {
    const at = `${entry.id || '(无 id)'}`;
    for (const field of ['kind', 'identifier']) if (!entry[field]) errors.push({ rule: 'P-06', message: `${at} 缺 ${field}` });
    for (const field of ['name', 'purpose']) {
      const value = entry[field];
      if (typeof value !== 'string' || !value.trim()) errors.push({ rule: 'P-06', message: `${at}.${field} 漏填` });
      else if (PLACEHOLDER_RE.test(value.trim()) || EMPTY_TOKENS.includes(value.trim())) errors.push({ rule: 'P-06', message: `${at}.${field} 为占位值 "${value}"` });
    }
    if (!['explicit', 'implicit'].includes(entry.visibility)) errors.push({ rule: 'P-06', message: `${at}.visibility 须为 explicit|implicit` });
    if (!LIFECYCLES.includes(entry.lifecycle)) errors.push({ rule: 'P-06', message: `${at}.lifecycle 须为 ${LIFECYCLES.join('|')}` });
    if (entry.lifecycle !== 'unknown' && !['static_proxy', 'runtime'].includes(entry.lifecycle_basis)) errors.push({ rule: 'P-06', message: `${at}.lifecycle_basis 缺失：判为 ${entry.lifecycle} 的依据是 static_proxy 还是 runtime` });
    if (typeof entry.deep !== 'boolean') errors.push({ rule: 'P-06', message: `${at}.deep 必须显式写 true|false（分档决定这张卡要不要填满）` });
    const shallow = entry.deep === false;
    if (shallow && !entry.pattern_ref) errors.push({ rule: 'P-06', message: `${at} deep=false 但无 pattern_ref：同构入口要指向 pattern_library 的通用调用模式，否则等于未建档` });
    if (!shallow && (!Array.isArray(entry.layers) || !entry.layers.length)) errors.push({ rule: 'P-06', message: `${at}.layers 为空（层允许合并，须写 collapsed_in，不允许留空壳）` });
    for (const [index, layer] of (entry.layers || []).entries()) if (!layer.evidence || !layer.evidence.length) errors.push({ rule: 'P-06', message: `${at}.layers[${index}] 无证据` });
    const confidence = entry.confidence || {};
    if (!CONFIDENCE_SOURCES.includes(confidence.source)) errors.push({ rule: 'P-06', message: `${at}.confidence.source 须为 S|R|H|I` });
    if (!STRENGTHS.includes(confidence.strength)) errors.push({ rule: 'P-06', message: `${at}.confidence.strength 须为 strong|medium|weak` });
    const requiredTristate = shallow ? [] : TRISTATE_REQUIRED_BY_KIND[entry.kind] || [];
    for (const field of TRISTATE_FIELDS) {
      if (entry[field] !== undefined) checkTriState(`${at}.${field}`, entry[field], errors);
      else if (requiredTristate.includes(field)) errors.push({ rule: 'P-06', message: `${at}.${field} 缺失：deep 卡必须给三态，查无实据写 {value:"unknown", availability, missing_input|reason}` });
    }
    if ((entry.evidence || []).length) evidenceBearing += 1;
    else errors.push({ rule: 'P-02', message: `${at} 无 evidence` });
    const effects = entry.side_effects || {};
    const effectCount = ['tables_read', 'tables_write', 'cache', 'mq_produce', 'mq_consume', 'external'].reduce((sum, key) => sum + (effects[key] || []).length, 0);
    if (!effectCount && !String(entry.side_effect_none_reason || '').trim()) errors.push({ rule: 'P-07', message: `${at} 无任何副作用且未写 side_effect_none_reason` });
  }

  /* 出站契约三态：超时/重试/降级/归属，是"契约缺口"唯一的机器可判形态 */
  for (const item of models.entries.outbound || []) {
    for (const field of ['timeout', 'retry', 'degrade', 'owner']) checkTriState(`${item.id || '(无 id)'}.${field}`, item[field], errors);
  }

  /* P-08 有表无写入入口（浅档模式下允许登记为缺口，但必须解释） */
  const written = new Set();
  for (const entry of entries) for (const item of (entry.side_effects || {}).tables_write || []) written.add(item.table);
  const declaredWriteNames = new Set([...written].map((id) => tableIdToName.get(id)).filter(Boolean));
  const explained = new Set((models.infoFlow.gaps || []).map((gap) => String(gap.subject_ref || '').toLowerCase()));
  for (const table of facts ? facts.tables : []) {
    if (table.writes === 0 || table.access_shape === 'base_mapper_crud_only') continue;
    const name = String(table.name).toLowerCase();
    const id = tableIdByName.get(name);
    if (declaredWriteNames.has(name) || explained.has(name) || (id && explained.has(String(id).toLowerCase()))) continue;
    errors.push({ rule: 'P-08', message: `表 ${table.name}（${id || '未归类'}）在 facts 有 ${table.writes} 处写语句，但无入口声明写入且未登记缺口：绑定到入口卡，或写 gaps（写入方=脚本/数仓/其他服务/未定位）` });
  }

  /* P-09 敏感数据 */
  const secretPatterns = [
    [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, '私钥'],
    [/\b(?:password|passwd|pwd|secret|access[_-]?key[_-]?secret|api[_-]?key|token)\b\s*[:=]\s*\\?["'](?!unknown|not_found|no_input|absent|provided)[^"'\\]{6,}\\?["']/i, '明文凭据'],
    [/\b(?:10|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}\b/, '内网 IP'],
  ];
  for (const file of ['meta.json', 'entries.json', 'data-flow.json', 'info-flow.json']) {
    const text = safeText(path.join(root, ...PANORAMA, file));
    for (const [re, label] of secretPatterns) if (re.test(text)) errors.push({ rule: 'P-09', message: `${file} 命中${label}模式，产物必须脱敏` });
  }

  /* P-10 模型与站点一致 */
  const htmlFile = path.join(root, '.aisdd', 'knowledges', 'visualizations', 'panorama.html');
  const sha = modelFingerprint(models);
  let siteFingerprintMatch;
  if (!fs.existsSync(htmlFile)) {
    notices.push({ rule: 'P-10', level: 'P2', message: '尚未渲染站点：S4 前跑 panorama-render.js（渲染前不阻断，交付时必须有）' });
  } else {
    siteFingerprintMatch = safeText(htmlFile).includes(sha);
    if (!siteFingerprintMatch) errors.push({ rule: 'P-10', message: `站点内嵌模型指纹 ≠ 当前模型 ${sha}：模型改后未重渲` });
  }

  /* P-11 缺口闭环 + P-12 僵尸候选提示 */
  for (const lineage of models.dataFlow.lineage || []) {
    for (const column of lineage.columns || []) {
      if (!['closed', 'partial', 'unknown'].includes(column.status)) errors.push({ rule: 'P-11', message: `${lineage.entity}.${column.column} status "${column.status || '缺失'}" 非法` });
      if (['partial', 'unknown'].includes(column.status) && !declared.FND.has(column.gap_ref)) errors.push({ rule: 'P-11', message: `${lineage.entity}.${column.column} 标 ${column.status} 但 gap_ref 未指向已登记的 FND-*` });
    }
  }
  const gapSubjects = new Set((models.infoFlow.gaps || []).map((gap) => String(gap.subject_ref || '').toLowerCase()));
  for (const table of facts ? facts.tables : []) {
    if (!table.zombie_candidate) continue;
    const name = String(table.name).toLowerCase();
    const registered = gapSubjects.has(name) || gapSubjects.has(String(tableIdByName.get(name) || '').toLowerCase());
    notices.push({ rule: 'P-12', level: 'P2', message: `表 ${table.name} 显式 SQL 呈 ${table.access_shape}，${registered ? '已登记待确认' : '未登记'}` });
    if (!registered) errors.push({ rule: 'P-11', message: `僵尸候选表 ${table.name}（${tableIdByName.get(name) || '未归类'}）未写入 info-flow.gaps 的 subject_ref` });
  }

  /* meta / data-flow / info-flow 字段自查（与模板 enum、三态一一对应） */
  const meta = models.meta || {};
  if (!['static', 'static_manual_ledger', 'static_with_runtime'].includes(meta.analysis_mode)) errors.push({ rule: 'P-06', message: `meta.analysis_mode "${meta.analysis_mode || '缺失'}" 非法（static|static_manual_ledger|static_with_runtime）` });
  if (!['unverified', 'verified'].includes(meta.runtime_evidence)) errors.push({ rule: 'P-06', message: `meta.runtime_evidence 须为 unverified|verified，实为 "${meta.runtime_evidence || '缺失'}"` });
  for (const [key, value] of Object.entries(meta.inputs || {})) if (!['provided', 'absent'].includes(value)) errors.push({ rule: 'P-06', message: `meta.inputs.${key} 须为 provided|absent，实为 "${value}"` });

  for (const node of models.dataFlow.nodes || []) {
    const at = node.id || '(无 id)';
    if (!['source', 'process', 'store', 'sink'].includes(node.role)) errors.push({ rule: 'P-06', message: `节点 ${at}.role "${node.role || '缺失'}" 非法（源/加工/存储/汇）` });
    if (!['entry', 'service', 'table', 'cache', 'mq', 'external', 'consumer', 'domain'].includes(node.type)) errors.push({ rule: 'P-06', message: `节点 ${at}.type "${node.type || '缺失'}" 非法` });
    if (!String(node.label || '').trim()) errors.push({ rule: 'P-06', message: `节点 ${at} 无 label（图上要显示，不能只有 ID）` });
    if (!(node.evidence || []).length) errors.push({ rule: 'P-02', message: `节点 ${at} 无 evidence` });
  }
  for (const edge of models.dataFlow.edges || []) {
    const at = edge.id || '(无 id)';
    if (!['insert', 'read', 'update', 'delete', 'sync', 'subscribe', 'derive'].includes(edge.op)) errors.push({ rule: 'P-06', message: `边 ${at}.op "${edge.op || '缺失'}" 非法` });
    if (!['sync', 'async'].includes(edge.timing)) errors.push({ rule: 'P-06', message: `边 ${at}.timing 须为 sync|async，实为 "${edge.timing || '缺失'}"` });
    if (!String(edge.trigger || '').trim()) errors.push({ rule: 'P-06', message: `边 ${at} 无 trigger（请求内/事务后/定时/MQ 回调）` });
    for (const field of ['idempotent', 'frequency', 'volume']) checkTriState(`${at}.${field}`, edge[field], errors);
    for (const field of ['from', 'to']) if (!declared.N.has(edge[field])) errors.push({ rule: 'P-01', message: `边 ${at}.${field} = "${edge[field]}" 不是已声明的 N-*` });
    if (!(edge.evidence || []).length) errors.push({ rule: 'P-02', message: `边 ${at} 无 evidence` });
  }

  for (const item of models.infoFlow.items || []) {
    const at = item.id || '(无 id)';
    if (!String(item.name || '').trim()) errors.push({ rule: 'P-06', message: `${at}.name 漏填（写业务含义，不是字段名）` });
    if (!['mysql', 'msg', 'cache', 'report', 'doc', 'chat'].includes(item.carrier_kind)) errors.push({ rule: 'P-06', message: `${at}.carrier_kind "${item.carrier_kind || '缺失'}" 非法` });
    if (['mysql', 'msg', 'cache'].includes(item.carrier_kind) && !String(item.carrier_ref || '').trim()) errors.push({ rule: 'P-06', message: `${at} 载体是 ${item.carrier_kind} 却没写 carrier_ref（T-*/MSG-*/CA-*）` });
    for (const field of ['timeliness', 'accuracy', 'supply_break_impact']) checkTriState(`${at}.${field}`, item[field], errors);
    if (!(item.consumers || []).length) errors.push({ rule: 'P-06', message: `${at} 无消费者：这属于 data_without_info，应登记进 gaps 而不是留作信息项` });
    for (const [index, consumer] of (item.consumers || []).entries()) {
      const where = `${at}.consumers[${index}]`;
      if (!['system', 'algorithm', 'human', 'report', 'external'].includes(consumer.kind)) errors.push({ rule: 'P-06', message: `${where}.kind "${consumer.kind || '缺失'}" 非法` });
      if (!CONFIDENCE_SOURCES.includes(consumer.source)) errors.push({ rule: 'P-06', message: `${where}.source 须为 S|R|H|I，实为 "${consumer.source || '缺失'}"` });
      if (consumer.source === 'H' && !String(consumer.confirmed_by || '').trim()) errors.push({ rule: 'P-06', message: `${where} 标 H（人工确认）但无 confirmed_by` });
      if (['S', 'R'].includes(consumer.source) && !(consumer.evidence || []).length) errors.push({ rule: 'P-02', message: `${where} 声称 ${consumer.source} 证据却没有 evidence` });
      if (!String(consumer.use || '').trim()) errors.push({ rule: 'P-06', message: `${where}.use 漏填（拿去做什么决策，信息流的核心）` });
    }
    if (!(item.evidence || []).length) errors.push({ rule: 'P-02', message: `${at} 无 evidence` });
  }
  for (const gap of models.infoFlow.gaps || []) {
    const at = gap.id || '(无 id)';
    if (!['data_without_info', 'info_without_data', 'semantic_drift'].includes(gap.type)) errors.push({ rule: 'P-06', message: `缺口 ${at}.type "${gap.type || '缺失'}" 非法（三类差异之一）` });
    if (!['P0', 'P1', 'P2'].includes(gap.level)) errors.push({ rule: 'P-06', message: `缺口 ${at}.level 须为 P0|P1|P2，实为 "${gap.level || '缺失'}"` });
    if (!['open', 'confirmed', 'accepted', 'wont_fix'].includes(gap.status)) errors.push({ rule: 'P-06', message: `缺口 ${at}.status 非法（open|confirmed|accepted|wont_fix）` });
    if (!RULES[gap.rule] && !NOT_MACHINE_CHECKED.some((rule) => rule.id === gap.rule)) errors.push({ rule: 'P-06', message: `缺口 ${at}.rule "${gap.rule || '缺失'}" 不是已知门禁号` });
    if (!String(gap.subject_ref || '').trim()) errors.push({ rule: 'P-06', message: `缺口 ${at} 无 subject_ref（T-001 / EP-HTTP-001 等精确 ID，列级另写 subject_detail）` });
    if (!String(gap.detail || '').trim()) errors.push({ rule: 'P-06', message: `缺口 ${at}.detail 漏填` });
    if (!String(gap.action || '').trim()) errors.push({ rule: 'P-06', message: `缺口 ${at}.action 漏填` });
    if (!(gap.evidence || []).length) errors.push({ rule: 'P-02', message: `缺口 ${at} 无 evidence` });
  }

  /* 运行时声明核实：无外部输入却宣称运行时证实，即判 P0 */
  const inputs = (models.meta && models.meta.inputs) || {};
  const hasRuntimeInput = ['gateway_log', 'apm', 'scheduler_console', 'config_center'].some((key) => inputs[key] === 'provided');
  const mode = models.meta && models.meta.analysis_mode;
  if (mode === 'static_with_runtime' && !hasRuntimeInput) errors.push({ rule: 'P-17', message: 'analysis_mode=static_with_runtime 但 meta.inputs 无任何 provided 的外部运行时源' });
  const rSources = [];
  for (const [, model] of [['entries', models.entries], ['data-flow', models.dataFlow], ['info-flow', models.infoFlow]]) {
    walk(model, (key, value) => { if (key === 'source' && value === 'R') rSources.push(1); if (key === 'confidence' && value && value.source === 'R') rSources.push(1); });
  }
  if (models.meta && models.meta.runtime_evidence === 'verified' && !rSources.length) errors.push({ rule: 'P-17', message: 'runtime_evidence=verified 但模型里没有任何 confidence.source=R 的证据点' });
  if (models.meta && models.meta.runtime_evidence === 'unverified' && rSources.length) errors.push({ rule: 'P-17', message: `存在 ${rSources.length} 处 R 证据但 runtime_evidence 仍写 unverified` });

  /* 指标 */
  const factsTableTotal = facts ? facts.tables.length : 0;
  const metrics = {
    denominator_source: denominator.source || null,
    entries_declared: entries.length,
    entries_from_facts: facts && facts.denominator ? facts.denominator.entry_count : null,
    deep_entries: entries.filter((entry) => entry.deep === true).length,
    tables_total: factsTableTotal,
    tables_classified: tables.filter((table) => table.category && table.category !== 'unclassified').length,
    tables_unclassified: unclassified.length,
    lineage_columns: (models.dataFlow.lineage || []).reduce((sum, item) => sum + (item.columns || []).length, 0),
    lineage_closed: (models.dataFlow.lineage || []).reduce((sum, item) => sum + (item.columns || []).filter((column) => column.status === 'closed').length, 0),
    info_items: (models.infoFlow.items || []).length,
    gaps_open: (models.infoFlow.gaps || []).filter((gap) => gap.status === 'open').length,
    edge_pairs_checked: edgePairsChecked,
    deep_effects_declared: deepEffectsDeclared,
    deep_effects_unlinked: deepEffectsUnlinked,
    evidence_rate: entries.length ? Number((evidenceBearing / entries.length * 100).toFixed(1)) : 0,
    model_fingerprint: sha,
    runtime_confidence_points: rSources.length,
    by_level: {},
    notices_by_level: {},
  };
  for (const error of errors) metrics.by_level[levelOf(error.rule)] = (metrics.by_level[levelOf(error.rule)] || 0) + 1;
  for (const notice of notices) metrics.notices_by_level[notice.level || 'P2'] = (metrics.notices_by_level[notice.level || 'P2'] || 0) + 1;

  return { errors, notices, metrics, site_fingerprint_match: siteFingerprintMatch };
}

function safeText(file) { try { return fs.readFileSync(file, 'utf8'); } catch (error) { return ''; } }

function statusLines(models, facts, result) {
  const m = result.metrics;
  const entries = models.entries.entries || [];
  const emptyEffects = entries.filter((entry) => !['tables_read', 'tables_write', 'cache', 'mq_produce', 'mq_consume', 'external'].some((key) => ((entry.side_effects || {})[key] || []).length));
  const noReason = emptyEffects.filter((entry) => !String(entry.side_effect_none_reason || '').trim());
  const missing = facts && facts.denominator ? Math.max(0, facts.denominator.entry_count - m.entries_declared) : 0;
  return [
    `分母: ${m.denominator_source || '-'} → 声明入口 ${m.entries_declared} 条 | facts ${m.entries_from_facts === null ? '-' : m.entries_from_facts} 条 | 差集 ${missing ? `${missing} 条无卡` : 'none'}`,
    `建档: ${m.entries_declared}/${m.entries_from_facts === null ? m.entries_declared : m.entries_from_facts} | 深入 ${m.deep_entries} 条（未深入清单见 entries[].deep=false）`,
    `副作用: 无副作用入口 ${emptyEffects.length} 条 | 其中空且无原因 ${noReason.length}（必须为 0）`,
    `表归类: ${m.tables_classified + m.tables_unclassified}/${m.tables_total}（unclassified 显式 ${m.tables_unclassified} 张）`,
    `血缘: 列 ${m.lineage_columns} 个，闭环 ${m.lineage_closed} 个 | partial/unknown ${m.lineage_columns - m.lineage_closed} 个`,
    `信息流: 信息项 ${m.info_items} | 未登记缺口 ${m.gaps_open} 条`,
    `置信度: 运行时证据点 ${m.runtime_confidence_points} | runtime_evidence: ${(models.meta || {}).runtime_evidence || '-'} | mode: ${(models.meta || {}).analysis_mode || '-'}`,
    `门禁: 阻断 P0 ${m.by_level.P0 || 0} / P1 ${m.by_level.P1 || 0} → ${(m.by_level.P0 || 0) + (m.by_level.P1 || 0) ? 'BLOCK' : 'PASS'} | 提示 P2 ${(m.notices_by_level || {}).P2 || 0}（不阻断，需人工确认）`,
    `自检行: 站点: ${result.site_fingerprint_match === undefined ? '未渲染' : (result.site_fingerprint_match ? '指纹一致' : '指纹过期')} | 模型指纹 ${m.model_fingerprint} | 手写 SVG: 无（由 render 生成） | 无敏感数据: ${result.errors.some((error) => error.rule === 'P-09') ? 'no' : 'yes'}`,
  ];
}

function main() {
  let args;
  try { args = parseArgs(process.argv); } catch (error) { fail(error.message); return 2; }
  const factsResult = readJson(path.join(args.dir, 'facts.json'));
  const models = {
    meta: readJson(path.join(args.dir, 'meta.json')),
    entries: readJson(path.join(args.dir, 'entries.json')),
    dataFlow: readJson(path.join(args.dir, 'data-flow.json')),
    infoFlow: readJson(path.join(args.dir, 'info-flow.json')),
  };
  const facts = factsResult.missing || factsResult.broken ? null : factsResult;
  const blocking = [];
  for (const [name, model] of [['meta.json', models.meta], ['entries.json', models.entries], ['data-flow.json', models.dataFlow], ['info-flow.json', models.infoFlow]]) {
    if (model.missing) blocking.push({ rule: 'P-06', message: `缺少 ${name}（S2 模型未生成或未落盘）` });
    else if (model.broken) blocking.push({ rule: 'P-06', message: `${name} JSON 解析失败: ${model.message}` });
  }
  if (factsResult.missing) blocking.push({ rule: 'P-03', message: '缺少 panorama/facts.json，先跑 panorama-extract.js' });
  else if (factsResult.broken) blocking.push({ rule: 'P-03', message: `facts.json 解析失败: ${factsResult.message}` });

  let result;
  if (!facts || blocking.length) {
    result = { errors: blocking, notices: [], metrics: { by_level: { P0: 0, P1: 0 }, notices_by_level: { P2: 0 }, model_fingerprint: null }, site_fingerprint_match: undefined };
    for (const item of blocking) result.metrics.by_level[levelOf(item.rule)] += 1;
  } else {
    result = validate(args.root, models, facts);
  }
  result.lines = result.metrics && result.metrics.entries_declared !== undefined ? statusLines(models, facts, result) : [];
  const report = {
    checker_version: CHECKER_VERSION,
    generated_at: new Date().toISOString(),
    root: toPosix(path.relative(args.root, args.root)) || '.',
    valid: result.errors.length === 0,
    exit_code: result.errors.length ? 2 : 0,
    rule_catalog: RULES,
    not_machine_checked: NOT_MACHINE_CHECKED,
    metrics: result.metrics,
    errors: result.errors,
    notices: result.notices,
    status_lines: result.lines,
  };
  fs.mkdirSync(path.dirname(args.report), { recursive: true });
  fs.writeFileSync(args.report, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  if (!args.quiet) {
    process.stdout.write(`${JSON.stringify({ valid: report.valid, metrics: report.metrics, errors: report.errors.slice(0, 40), error_total: report.errors.length, notices: report.notices.slice(0, 20), status_lines: report.status_lines, report: toPosix(path.relative(args.root, args.report)) }, null, 2)}\n`);
  } else process.stdout.write(`${JSON.stringify({ valid: report.valid, report: toPosix(path.relative(args.root, args.report)) })}\n`);
  return report.valid ? 0 : 2;
}

if (require.main === module) process.exitCode = main();

module.exports = { validate, statusLines, declaredIds, modelFingerprint, RULES, NOT_MACHINE_CHECKED };
