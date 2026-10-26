#!/usr/bin/env node
'use strict';

/**
 * prd-gate-check.js — 校验 prd-review Phase 0.5 的门禁产物是否真的逐条评过。
 *
 * 它不重复做语义判定（那是 Agent 的活），只做机器可查的形式校验：
 * 覆盖率、留痕完整性、枚举合法性、counts 统计、以及 flow_decision 与
 * skills/prd-review/resources/gates.yaml 的 flow_rules 推导结果是否一致。
 *
 * 用法:
 *   node tools/prd-gate-check.js <prd_gate_result.json> [--catalog <gates.yaml>] [--fix-hint]
 * 退出码: 0 产物合法 / 1 存在违规（评审视为未完成）/ 2 用法或文件错误
 */

const fs = require('fs');
const path = require('path');

const EXPECTED_SCHEMA_VERSION = '1.0';
const RESULTS = new Set(['PASS', 'FAIL', 'NA', 'PENDING']);
const SEVERITIES = new Set(['BLOCK', 'WARN', 'INFO']);
const DECISIONS = new Set(['PASS', 'CONDITIONAL', 'BLOCK', 'PENDING']);
const REQUIRED_FIELDS = ['id', 'severity', 'result', 'evidence', 'reason', 'how_to_verify'];

function parseArgs(argv) {
  const args = { file: null, catalog: null, verbose: false };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--catalog') { args.catalog = argv[++i]; }
    else if (a === '--fix-hint') { args.verbose = true; }
    else if (!args.file) { args.file = a; }
    else { throw new Error(`未知参数: ${a}`); }
  }
  if (!args.file) throw new Error('缺少入参: <prd_gate_result.json>');
  return args;
}

/** 从 gates.yaml 里抽取门禁目录（只依赖本仓库自己写的扁平结构，不引入 yaml 依赖）。 */
function readCatalog(catalogPath) {
  const lines = fs.readFileSync(catalogPath, 'utf8').split('\n');
  const ids = [];
  const severity = {};
  const core = new Set();
  let cur = null;
  let inCoreList = false;
  for (const line of lines) {
    const top = line.match(/^([a-z_]+):/);
    if (top) inCoreList = top[1] === 'core_gates';
    const coreItem = line.match(/^\s+-\s+([A-S]-\d{2})\s*$/);
    if (inCoreList && coreItem) core.add(coreItem[1]);
    const id = line.match(/^  - id: ([A-S]-\d{2})\s*$/);
    if (id) {
      cur = id[1];
      ids.push(cur);
      continue;
    }
    const sev = line.match(/^    severity: (BLOCK|WARN|INFO)\s*$/);
    if (sev && cur) severity[cur] = sev[1];
  }
  const maxWarn = Number((lines.find((l) => /^max_warn_fail:\s*\d+/.test(l)) || ['', '', '0'])[1].replace('max_warn_fail:', '').trim());
  const schemaLine = (lines.find((l) => /^gate_schema_version:/.test(l)) || '');
  const schema = schemaLine.replace(/^gate_schema_version:\s*"?/, '').replace(/"?$/, '');
  return { ids, severity, core, maxWarn, schema };
}

function locatable(evidence) {
  return /\d/.test(evidence) || /\.md\b/.test(evidence) || /L\d+/.test(evidence);
}

function check(result, catalog) {
  const issues = [];
  const add = (rule, msg) => issues.push({ rule, msg });

  if (result.gate_schema_version !== EXPECTED_SCHEMA_VERSION) {
    add('S-06', `gate_schema_version=${result.gate_schema_version}，期望 ${EXPECTED_SCHEMA_VERSION}`);
  }
  if (!result.evaluated_at) add('S-06', 'evaluated_at 为空');
  if (!Array.isArray(result.gates) || result.gates.length === 0) {
    add('S-02', 'gates[] 缺失或为空');
    return issues;
  }

  const seen = new Map();
  for (const g of result.gates) {
    const id = g && g.id ? g.id : '(missing-id)';
    if (seen.has(id)) add('S-05', `${id} 重复出现`);
    seen.set(id, g);
    for (const f of REQUIRED_FIELDS) {
      if (!(f in g)) add('S-05', `${id} 缺字段 ${f}`);
    }
    if (g.result && !RESULTS.has(g.result)) add('S-05', `${id} result=${g.result} 不在枚举内`);
    if (g.severity && !SEVERITIES.has(g.severity)) add('S-05', `${id} severity=${g.severity} 不在枚举内`);
    if (g.result === 'NA' && !(g.reason || '').trim()) add('S-05', `${id} NA 但 reason 为空`);
    if (g.result === 'PASS' && g.severity === 'BLOCK' && !(locatable(g.evidence || ''))) {
      add('S-02', `${id} BLOCK PASS 但 evidence 无法定位（缺章节/行号）`);
    }
    if (g.result === 'FAIL' && g.severity === 'BLOCK' && !(g.suggestion || g.how_to_verify || '').toString().trim()) {
      add('S-05', `${id} BLOCK FAIL 未给 suggestion 或 how_to_verify`);
    }
    if (g.result === 'FAIL' && g.severity === 'WARN' && !(g.suggestion || '').trim()) {
      add('S-05', `${id} WARN FAIL 缺处理建议`);
    }
    const catalogSev = catalog.severity[id];
    if (catalogSev && g.severity && catalogSev !== g.severity) {
      add('S-05', `${id} severity=${g.severity} 与目录 ${catalogSev} 不一致`);
    }
  }

  const ids = new Set(seen.keys());
  const pending = [...ids].filter((i) => (seen.get(i) || {}).result === 'PENDING');
  const missing = catalog.ids.filter((i) => !ids.has(i) && !pending.includes(i));
  if (missing.length) add('S-02', `未评估门禁 ${missing.length} 条: ${missing.join(', ')}`);
  const missingCore = [...catalog.core].filter((i) => !ids.has(i) && !pending.includes(i));
  if (missingCore.length) add('S-01', `核心门禁缺失: ${missingCore.join(', ')}`);
  const unknown = [...ids].filter((i) => !catalog.ids.includes(i));
  if (unknown.length) add('S-05', `目录中不存在的门禁 id: ${unknown.join(', ')}`);

  const blockFail = [...ids].filter((i) => {
    const g = seen.get(i);
    return g.result === 'FAIL' && catalog.severity[i] === 'BLOCK';
  }).sort();
  const declaredBlockFail = (result.block_fail || []).slice().sort();
  if (blockFail.join(',') !== declaredBlockFail.join(',')) {
    add('S-03', `block_fail 应为 [${blockFail.join(', ')}]，实际 [${declaredBlockFail.join(', ')}]`);
  }

  const warnFail = [...ids].filter((i) => seen.get(i).result === 'FAIL' && catalog.severity[i] === 'WARN');
  const na = [...ids].filter((i) => seen.get(i).result === 'NA');

  const c = result.counts || {};
  const expectCounts = {
    pass: [...ids].filter((i) => seen.get(i).result === 'PASS').length,
    fail: [...ids].filter((i) => seen.get(i).result === 'FAIL').length,
    na: na.length,
    block_fail: blockFail.length,
    warn_fail: warnFail.length,
  };
  for (const [k, v] of Object.entries(expectCounts)) {
    if (k in c && Number(c[k]) !== v) add('S-06', `counts.${k}=${c[k]} 与 gates 实算 ${v} 不符`);
  }
  if ('total' in c && Number(c.total) !== ids.size) add('S-06', `counts.total=${c.total} 与 gates 条数 ${ids.size} 不符`);

  const j = (id) => (seen.get(id) || {}).result;
  const gNaByUnavailable = (result.not_assessed || []).length > 0
    || [...ids].some((i) => /^G-(0[2-9]|10)$/.test(i) && seen.get(i).result === 'NA'
      && /仓库不可访问|未评估/.test(seen.get(i).reason || ''));
  let derived = 'BLOCK';
  if (pending.length) derived = 'PENDING';
  else if (blockFail.length === 0 && j('J-01') === 'PASS' && j('J-02') === 'PASS' && j('J-03') === 'PASS') {
    derived = (warnFail.length > catalog.maxWarn || gNaByUnavailable) ? 'CONDITIONAL' : 'PASS';
  }
  if (result.flow_decision !== derived) {
    add('S-04', `flow_decision=${result.flow_decision}，按 flow_rules 应为 ${derived}`);
  }

  const sc = result.self_check || {};
  if (Object.keys(sc).length === 0) add('S-04', 'self_check 缺失');
  for (const [k, v] of Object.entries(sc)) {
    if (v === false) add('S-04', `self_check.${k}=false`);
  }
  return issues;
}

function main() {
  let args;
  try { args = parseArgs(process.argv); } catch (e) { console.error(`用法错误: ${e.message}`); return 2; }
  const resultPath = path.resolve(args.file);
  if (!fs.existsSync(resultPath)) { console.error(`文件不存在: ${resultPath}`); return 2; }
  const catalogPath = path.resolve(args.catalog
    || path.join(__dirname, '..', 'skills', 'prd-review', 'resources', 'gates.yaml'));
  if (!fs.existsSync(catalogPath)) { console.error(`门禁目录不存在: ${catalogPath}`); return 2; }

  let result;
  try { result = JSON.parse(fs.readFileSync(resultPath, 'utf8')); }
  catch (e) { console.error(`JSON 解析失败: ${e.message}`); return 2; }

  const catalog = readCatalog(catalogPath);
  if (catalog.schema !== EXPECTED_SCHEMA_VERSION) {
    console.error(`目录 schema 版本 ${catalog.schema} 与校验器 ${EXPECTED_SCHEMA_VERSION} 不符`);
    return 2;
  }
  if (catalog.ids.length === 0) { console.error(`未能从目录解析出门禁: ${catalogPath}`); return 2; }
  const noSev = catalog.ids.filter((i) => !catalog.severity[i]);
  if (noSev.length) { console.error(`目录缺 severity 的门禁: ${noSev.join(', ')}`); return 2; }
  const blocks = catalog.ids.filter((i) => catalog.severity[i] === 'BLOCK');
  const coreDiff = [...new Set([...blocks.filter((i) => !catalog.core.has(i)), ...[...catalog.core].filter((i) => !blocks.includes(i))])];
  if (coreDiff.length) { console.error(`目录一致性错误：core_gates 与 severity=BLOCK 集合不等，差异 ${coreDiff.join(', ')}`); return 2; }

  const issues = check(result, catalog);
  const summary = `门禁目录 ${catalog.ids.length} 条 | 产物 ${result.gates ? result.gates.length : 0} 条 | flow_decision=${result.flow_decision || '(空)'}`;
  if (issues.length === 0) {
    console.log(`✅ 门禁产物校验通过\n${summary}`);
    return 0;
  }
  console.error(`❌ 门禁产物不合法，违规 ${issues.length} 项（评审视为未完成，禁止流转）\n${summary}`);
  for (const it of issues) console.error(`  [${it.rule}] ${it.msg}`);
  if (args.verbose) {
    console.error('\n修复提示: 逐条补齐 gates.yaml 中缺失 id 的状态行；每个 BLOCK PASS 必须给 PRD 章节+行号（G 组另给仓库 文件:行号）；'
      + 'NA 必须写 applies_when 不成立的理由；最后按 flow_rules 重算 flow_decision 并回填 counts/self_check。');
  }
  return 1;
}

process.exit(main());
