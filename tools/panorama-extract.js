#!/usr/bin/env node
'use strict';

/**
 * Deterministic side-effect fact extractor for the panorama-site skill.
 *
 * It only emits facts that can be read off source text (routes, SQL statements,
 * tables, columns, cache ops, MQ topics, outbound clients) and never drops what
 * it cannot parse: unresolved fragments land in `unresolved` for audit.
 * Call-chain binding (which entry point reaches which statement) is left to the
 * Agent, because that is a semantic judgement, not a text fact.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const EXTRACTOR_VERSION = '1.1.1';
const SCHEMA_VERSION = '1';

const SKIP_DIRS = new Set(['.git', '.aisdd', '.idea', '.vscode', 'node_modules', 'target', 'build', 'out', 'dist', '.next', '.venv', 'venv', '__pycache__', 'vendor', 'logs']);
const SOURCE_EXT = new Set(['.java', '.kt', '.xml', '.sql', '.yml', '.yaml', '.properties']);

function fail(message) { process.stderr.write(`panorama-extract: ${message}\n`); process.exitCode = 2; }

function parseArgs(argv) {
  const args = { root: '.', out: null, skeleton: null, dryRun: false };
  for (let index = 2; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--out') args.out = argv[++index];
    else if (token === '--skeleton') args.skeleton = argv[++index] || path.join('.aisdd', 'knowledges', 'panorama', 'entries.skeleton.json');
    else if (token === '--dry-run') args.dryRun = true;
    else if (token.startsWith('-')) throw new Error(`unknown argument: ${token}`);
    else if (args.root === '.') args.root = token;
    else throw new Error('only one project root accepted');
  }
  args.root = path.resolve(args.root);
  args.out = args.out ? path.resolve(args.out) : path.join(args.root, '.aisdd', 'knowledges', 'panorama', 'facts.json');
  if (args.skeleton) args.skeleton = path.resolve(args.root, args.skeleton);
  return args;
}

function toPosix(value) { return value.split(path.sep).join('/'); }

function now() { return new Date().toISOString(); }

function shortCommit(root) {
  try { return execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch (error) { return 'no-git'; }
}

function walk(root) {
  const out = [];
  (function visit(dir) {
    let items = [];
    try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch (error) { return; }
    for (const item of items) {
      if (SKIP_DIRS.has(item.name)) continue;
      const full = path.join(dir, item.name);
      let stat = null;
      try { stat = fs.statSync(full); } catch (error) { continue; }
      if (stat.isDirectory()) visit(full);
      else if (stat.isFile() && SOURCE_EXT.has(path.extname(item.name).toLowerCase())) out.push(full);
    }
  })(root);
  return out.sort();
}

/** Blank out comments while preserving byte offsets and line numbers. */
function stripJavaComments(source) {
  const chars = source.split('');
  let state = 'code';
  for (let index = 0; index < chars.length; index += 1) {
    const next = source[index + 1];
    if (state === 'code') {
      if (source[index] === '/' && next === '/') { state = 'line'; chars[index] = ' '; continue; }
      if (source[index] === '/' && next === '*') { state = 'block'; chars[index] = ' '; chars[index + 1] = ' '; continue; }
      if (source[index] === '"') { state = 'string'; }
      continue;
    }
    if (state === 'line') {
      if (source[index] === '\n') { state = 'code'; continue; }
      chars[index] = ' '; continue;
    }
    if (state === 'block') {
      if (source[index] === '*' && next === '/') { chars[index] = ' '; chars[index + 1] = ' '; index += 1; state = 'code'; continue; }
      if (source[index] !== '\n') chars[index] = ' ';
      continue;
    }
    if (state === 'string') {
      if (source[index] === '\\') { index += 1; continue; }
      if (source[index] === '"') state = 'code';
    }
  }
  return chars.join('');
}

function stripXmlComments(source) {
  return source.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
}

function lineAt(source, index) {
  let line = 1;
  for (let cursor = 0; cursor < index && cursor < source.length; cursor += 1) if (source[cursor] === '\n') line += 1;
  return line;
}

/** MyBatis/Java string values may be arrays and use value/path attributes. */
function annotationValues(argument) {
  if (!argument) return [];
  const quoted = [...argument.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]);
  if (quoted.length) return quoted;
  const bare = argument.replace(/\s+/g, ' ').trim();
  return bare ? [bare] : [];
}

function attributeOf(argument, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"((?:[^"\\\\]|\\\\.)*)"|([A-Za-z0-9_.:-]+))`, '').exec(argument || '');
  if (!match) return null;
  return match[1] !== undefined ? match[1] : match[2];
}

function normalizeBasePath(value) {
  if (!value) return '';
  let out = value.startsWith('/') ? value : `/${value}`;
  if (out.length > 1 && out.endsWith('/')) out = out.slice(0, -1);
  return out === '/' ? '' : out;
}

function joinPath(base, value) {
  const left = normalizeBasePath(base);
  const right = normalizeBasePath(value);
  if (right === '') return left || '/';
  if (!right.startsWith('/') && left) return `${left}/${right}`;
  return `${left}${right}` || '/';
}

/* ------------------------------------------------------------------ SQL */

const MYBATIS_TAG_RE = /<\/?(?:select|insert|update|delete|sql|if|foreach|choose|when|otherwise|trim|where|set|bind|include|param|arg|constructor|id|result|association|collection)\b[^>]*>/gi;
const SQL_NOISE = new Set(['select', 'dual', 'values', 'set', 'unnecessary', 'lateral', 'final', 'if', 'exists', 'as', 'on', 'and', 'or', 'not', 'where', 'group', 'order', 'limit', 'offset']);

/**
 * Tables touched by a statement, split into read and write.
 * Positional scanning lets `insert into a select from b` and
 * `update a join b on ...` record both roles correctly.
 */
function sqlTables(sql) {
  const masked = sql.replace(/\bon\s+duplicate\s+key\s+update\b/gi, 'on_duplicate_key_placeholder');
  const found = [];
  // `${tableId}` must stay one token, otherwise `style_feed_comment_${tableId}` truncates to `..._$`.
  const IDENT = '[`A-Za-z_][\\w.$]*(?:\\{[^{}]*\\})?';
  const SOURCES = {
    write: [`\\b(?:insert|replace)\\s+(?:ignore\\s+)?into\\s+(${IDENT})`, `\\bupdate\\s+(${IDENT})`, `\\bdelete\\s+from\\s+(${IDENT})`],
    read: [`\\bfrom\\s+(${IDENT})`, `\\bjoin\\s+(${IDENT})`],
  };
  function collect(sql, role) {
    for (const source of SOURCES[role]) {
      const scan = new RegExp(source, 'gi');
      let match = null;
      while ((match = scan.exec(sql))) {
        const raw = match[1].replace(/`/g, '').replace(/[();]/g, '');
        if (!raw || SQL_NOISE.has(raw.toLowerCase())) continue;
        found.push({ raw, role });
      }
    }
  }
  collect(masked, 'write');
  collect(masked, 'read');
  return found;
}

/** `${...}` in a table name means a routed/sharded physical table. */
function logicalTable(rawIdentifier) {
  const raw = rawIdentifier.replace(/`/g, '');
  const base = { raw, schema: raw.includes('.') ? raw.split('.')[0] : null };
  if (!/\$\{[^}]*\}/.test(raw)) return { ...base, name: raw.split('.').pop(), sharded: false, dynamic_name: /#\{[^}]*\}/.test(raw) };
  const stripped = raw.replace(/_?\$\{[^}]*\}/g, '');
  return { ...base, name: (stripped.split('.').pop() || raw), sharded: true, dynamic_name: true };
}

function explicitColumns(sql) {
  const result = { columns: [], star: false, precise: true };
  const insertList = /\b(?:insert|replace)\s+(?:ignore\s+)?into\s+[`A-Za-z_][\w.$]*\s*\(([^)]{0,4000})\)/gi.exec(sql);
  if (insertList) {
    for (const token of insertList[1].split(',')) {
      const column = token.trim().replace(/`/g, '');
      if (/^[A-Za-z_]\w*$/.test(column)) result.columns.push(column);
    }
    return result;
  }
  const setClause = /\bset\s+(.{0,4000}?)(?:\bwhere\b|\bon_duplicate|\blimit\b|$)/is.exec(sql);
  if (setClause && /\bupdate\b/i.test(sql)) {
    for (const part of setClause[1].split(',')) {
      const column = /^\s*[`"]?([A-Za-z_]\w*)[`"]?\s*=/ .exec(part);
      if (column) result.columns.push(column[1]);
      else result.precise = false;
    }
    return result;
  }
  const selectList = /\bselect\s+(.{0,6000}?)\s+from\s/is.exec(sql);
  if (selectList) {
    for (const part of selectList[1].split(',')) {
      const trimmed = part.trim();
      if (trimmed === '*' || /\.\*$/.test(trimmed)) { result.star = true; continue; }
      const aliased = /\s+(?:as\s+)?[`"]?([A-Za-z_]\w*)[`"]?$/i.exec(trimmed);
      const bare = /^[`"]?([A-Za-z_]\w*)[`"]?$/.exec(trimmed);
      const column = bare ? bare[1] : (aliased && !/\(/.test(trimmed) ? aliased[1] : null);
      if (column && !SQL_NOISE.has(column.toLowerCase())) result.columns.push(column);
      else if (trimmed && trimmed !== '*') result.precise = false;
    }
    return result;
  }
  result.precise = false;
  return result;
}

/* ------------------------------------------------------------- mapper XML */

function parseMapperXml(relativePath, source) {
  const text = stripXmlComments(source);
  const namespace = (/<mapper\s+[^>]*namespace\s*=\s*"([^"]+)"/.exec(text) || [])[1] || null;
  const fragments = new Map();
  for (const match of text.matchAll(/<sql\s+id\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/sql>/gi)) {
    fragments.set(match[1], match[2]);
  }
  const resultMapColumns = new Map();
  for (const match of text.matchAll(/<(?:id|result)\s+[^>]*column\s*=\s*"([^"]+)"/gi)) {
    resultMapColumns.set(match[1], true);
  }

  const statements = [];
  const tagRe = /<(select|insert|update|delete)\s+([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match = null;
  while ((match = tagRe.exec(text))) {
    const [whole, op, attributes, body] = match;
    const start = match.index;
    let sql = body;
    const includes = [];
    sql = sql.replace(/<include\s+[^>]*refid\s*=\s*"([^"]+)"[^>]*\/?>/gi, (all, refid) => {
      includes.push(refid);
      return fragments.has(refid) ? ` ${fragments.get(refid)} ` : ' ';
    });
    const hadDynamic = /<(?:if|foreach|choose|when|otherwise|trim|where|set)\b/i.test(body);
    sql = sql.replace(MYBATIS_TAG_RE, ' ');
    sql = sql.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    if (/<include\s/i.test(body)) sql = sql.replace(/<include[^>]*>/gi, ' ');

    const unresolvedRefs = includes.filter((refid) => !fragments.has(refid));
    const tables = [];
    for (const entry of sqlTables(sql)) {
      const logical = logicalTable(entry.raw);
      tables.push({ ...logical, role: entry.role, conditional: hadDynamic });
    }
    const columns = explicitColumns(sql);
    statements.push({
      op: op.toLowerCase(),
      id: attributeOf(attributes, 'id') || null,
      file: relativePath,
      line: lineAt(source, start),
      namespace,
      dynamic: hadDynamic,
      tables,
      columns_hint: columns.columns,
      columns_star: columns.star,
      columns_precise: columns.precise,
      result_map_columns: [...resultMapColumns.keys()],
      includes_resolved: includes.filter((refid) => fragments.has(refid)),
      unresolved: [
        ...unresolvedRefs.map((refid) => ({ reason: 'sql_fragment_not_found', refid })),
        ...(/\$\{[^}]*\}/.test(sql) ? [{ reason: 'dollar_substitution', sample: /\$\{[^}]*\}/.exec(sql)[0] }] : []),
        ...(/#\{[^}]*\}/.test(sql) && /\b(?:from|join|into|update)\s+\w*#\{/i.test(sql) ? [{ reason: 'dynamic_table_name_hash' }] : []),
      ],
      raw_length: whole.length,
    });
  }
  return { namespace, statements, fragments: [...fragments.keys()] };
}

/* ------------------------------------------------------------- Java files */

const HTTP_METHOD_BY_ANNOTATION = { GetMapping: 'GET', PostMapping: 'POST', PutMapping: 'PUT', DeleteMapping: 'DELETE', PatchMapping: 'PATCH' };
const MQ_CONSUMER_ANNOTATIONS = { RocketMQMessageListener: 'topic', KafkaListener: 'topics', RabbitListener: 'queues', JmsListener: 'destination' };

/**
 * Swagger annotations declare the business meaning of a route in the code
 * itself, so `name`/`purpose` can be filled with source S instead of guessed
 * from the handler name. They live between the previous member's terminator
 * and the mapping annotation.
 */
function swaggerSummary(text, mappingStart, mappingEnd) {
  const start = Math.max(text.lastIndexOf(';', mappingStart), text.lastIndexOf('}', mappingStart)) + 1;
  let end = text.indexOf('{', mappingEnd);
  if (end === -1) end = text.length;
  const region = text.slice(start, end);
  const api = /@ApiOperation\b\s*\(([\s\S]{0,600}?)\)\s*(?:@|\r?\n)/.exec(region);
  const op = /@Operation\b\s*\(([\s\S]{0,600}?)\)\s*(?:@|\r?\n)/.exec(region);
  const match = api || op;
  if (!match) return { value: '', line: null };
  const raw = api ? (attributeOf(api[1], 'value') || attributeOf(api[1], 'notes')) : (attributeOf(op[1], 'summary') || attributeOf(op[1], 'description'));
  return { value: String(raw || '').trim(), line: start + match.index };
}

function parseJava(relativePath, source) {
  const text = stripJavaComments(source);
  const packageName = (/\bpackage\s+([\w.]+)\s*;/.exec(text) || [])[1] || null;
  const className = (/\b(?:class|interface|enum)\s+([A-Z]\w*)/.exec(text) || [])[1] || path.basename(relativePath, '.java');
  const isController = /@(?:Rest)?Controller\b/.test(text);
  const result = {
    file: relativePath, package: packageName, class: className,
    routes: [], outbound_endpoints: [], entrypoints: [], sql_statements: [], cache_ops: [], mq: [], outbound: [],
    mybatis_plus: null, table_hint: null, flags: {},
  };

  // A @FeignClient interface declares outbound calls, never inbound entry points.
  const feign = /@FeignClient\b\s*\(([\s\S]{0,400}?)\)/.exec(text);
  const classKeyword = new RegExp(`\\b(?:class|interface|enum)\\s+${className}\\b`).exec(text);
  const classIndex = classKeyword ? classKeyword.index : 0;
  const prefixMatch = lastMatchBefore(text, /@RequestMapping\b(?:\s*\(((?:[^()]|\([^()]*\))*)\))?/g, classIndex);
  const classPrefix = basePrefixOf(prefixMatch ? prefixMatch[1] : '');

  const mappingRe = /@(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)\b(?:\s*\(((?:[^()]|\([^()]*\))*)\))?/g;
  let mapping = null;
  while ((mapping = mappingRe.exec(text))) {
    if (mapping.index < classIndex) continue;
    const annotation = mapping[1];
    const argument = mapping[2] || '';
    const paths = pathsOf(argument);
    const verbs = annotation === 'RequestMapping'
      ? ([...argument.matchAll(/RequestMethod\s*\.\s*([A-Z_]+)/g)].map((m) => m[1]) .filter(Boolean))
      : [HTTP_METHOD_BY_ANNOTATION[annotation]];
    const handler = handlerAfter(text, mappingRe.lastIndex);
    const line = lineAt(source, mapping.index);
    const summary = swaggerSummary(text, mapping.index, mappingRe.lastIndex);
    const unresolved = paths.length === 0 || paths.some((value) => /\$\{|\{\}/.test(value));
    for (const verb of verbs.length ? verbs : ['ANY']) {
      const record = {
        method: verb,
        path: joinPath(classPrefix, paths.length ? paths[0] : ''),
        paths: paths.map((value) => joinPath(classPrefix, value)),
        handler, line,
        summary: summary.value,
        summary_line: summary.line === null ? null : lineAt(source, summary.line),
        file: relativePath,
        class: `${packageName || ''}.${className}`,
        unresolved,
        note: paths.length === 0 ? 'path_not_declared' : (unresolved ? 'placeholder_or_produced_value' : ''),
      };
      if (feign) result.outbound_endpoints.push({ ...record, via_feign: true });
      else result.routes.push(record);
    }
  }

  const pushEntry = (kind, value, index, extra) => result.entrypoints.push({ kind, value: value || `${packageName}.${className}`, file: relativePath, line: lineAt(source, index), ...extra });

  for (const [annotation, attr] of Object.entries(MQ_CONSUMER_ANNOTATIONS)) {
    let match = null;
    const re = new RegExp(`@${annotation}\\b\\s*\\(([\\s\\S]{0,400}?)\\)`, 'g');
    while ((match = re.exec(text))) {
      const topic = attributeOf(match[1], attr) || annotationValues(match[1])[0] || null;
      result.mq.push({ direction: 'consume', kind: annotation, topic: topic || 'unresolved', file: relativePath, line: lineAt(source, match.index), unresolved: !topic });
      pushEntry('mq_consumer', topic, match.index, { via: annotation });
    }
  }
  let scheduled = null;
  const scheduledRe = /@Scheduled\b(?:\s*\(([\s\S]{0,300}?)\))?/g;
  while ((scheduled = scheduledRe.exec(text))) {
    const cron = attributeOf(scheduled[1] || '', 'cron') || attributeOf(scheduled[1] || '', 'fixedDelayString') || attributeOf(scheduled[1] || '', 'fixedRateString');
    const method = handlerAfter(text, scheduledRe.lastIndex);
    pushEntry('scheduled', `${method || className}${cron ? ` (cron=${cron})` : ''}`, scheduled.index, { via: '@Scheduled', handler: method, schedule: cron || null });
  }
  let xxl = null;
  const xxlRe = /@XxlJob\b\s*\(([^)]*)\)/g;
  while ((xxl = xxlRe.exec(text))) {
    const jobName = annotationValues(xxl[1])[0] || null;
    const method = handlerAfter(text, xxlRe.lastIndex);
    pushEntry('scheduled', `${method || className}${jobName ? ` (${jobName})` : ''}`, xxl.index, { via: '@XxlJob', handler: method, job_name: jobName });
  }
  for (const annotation of ['EventListener', 'TransactionalEventListener', 'KafkaListener']) {
    if (annotation === 'KafkaListener') continue;
    const re = new RegExp(`@${annotation}\\b`, 'g');
    let match = null;
    while ((match = re.exec(text))) pushEntry('event_listener', match[1] || `${className}#${annotation}`, match.index, { via: `@${annotation}` });
  }
  if (/\bimplements\b[^{]*\b(?:ApplicationRunner|CommandLineRunner|SmartLifecycle|InitializingBean)\b/.test(text)) pushEntry('lifecycle', `${packageName}.${className}`, 0, { via: 'interface' });
  for (const match of text.matchAll(/@(PostConstruct|PreDestroy)\b/g)) {
    const method = handlerAfter(text, match.index + match[0].length);
    pushEntry('lifecycle', `${method || className} (@${match[1]})`, match.index, { via: `@${match[1]}`, handler: method });
  }
  if (/@ServerEndpoint\b/.test(text)) pushEntry('ws', attributeOf((/@ServerEndpoint\b\s*\(([^)]*)\)/.exec(text) || [])[1] || '', 'value') || 'endpoint', text.indexOf('@ServerEndpoint'), { via: '@ServerEndpoint' });
  if (/@MessageMapping\b/.test(text)) pushEntry('ws', '@MessageMapping', text.indexOf('@MessageMapping'), { via: '@MessageMapping' });
  if (/\bimplements\b[^{]*\bJob\b/.test(text) && /\bpackage\b/.test(text)) pushEntry('scheduled', `${packageName}.${className} (Quartz Job)`, 0, { via: 'implements Job' });
  if (/@DubboService\b|@DubboReference\b|@Service\s*\([^)]*interfaceClass/.test(text)) pushEntry('rpc', `${packageName}.${className}`, text.search(/@DubboService|@Service/), { via: 'dubbo' });
  if (/@GrpcService\b/.test(text)) pushEntry('rpc', `${packageName}.${className}`, text.indexOf('@GrpcService'), { via: '@GrpcService' });

  // MyBatis @Select/@Insert/... annotations
  for (const [annotation, op] of [['Select', 'select'], ['Insert', 'insert'], ['Update', 'update'], ['Delete', 'delete']]) {
    const re = new RegExp(`@${annotation}\\b\\s*\\(([\\s\\S]{0,3000}?)\\)\\s*\\n?\\s*(?:@\\w+[\\s\\S]{0,200}?\\n\\s*)?(?:public|default)?\\s*[\\w<>\\[\\],.\\s]*\\s([A-Za-z_]\\w*)\\s*\\(`, 'g');
    let match = null;
    while ((match = re.exec(text))) {
      const sql = annotationValues(match[1]).join(' ');
      if (!sql) continue;
      const tables = sqlTables(sql).map((entry) => ({ ...logicalTable(entry.raw), role: entry.role, conditional: false }));
      const columns = explicitColumns(sql);
      result.sql_statements.push({
        op, id: match[2], file: relativePath, line: lineAt(source, match.index),
        namespace: packageName ? `${packageName}.${className}` : className,
        dynamic: /\$\{/.test(sql), tables, columns_hint: columns.columns, columns_star: columns.star, columns_precise: columns.precise,
        result_map_columns: [], includes_resolved: [],
        unresolved: /\$\{[^}]*\}/.test(sql) ? [{ reason: 'dollar_substitution', sample: /\$\{[^}]*\}/.exec(sql)[0] }] : [],
      });
    }
  }
  if (/extends\s+BaseMapper\s*</.test(text)) {
    const entity = /extends\s+BaseMapper\s*<\s*([A-Za-z_]\w*)\s*>/.exec(text);
    if (entity) result.mybatis_plus = { mapper_interface: className, entity: entity[1], file: relativePath, line: lineAt(source, text.indexOf('BaseMapper')) };
  }
  const tableName = /@TableName\s*\(\s*(?:value\s*=\s*)?"([^"]+)"/.exec(text) || /@TableName\s*\(\s*value\s*=\s*"([^"]+)"/.exec(text);
  if (tableName) { result.table_hint = tableName[1]; result.table_hint_line = lineAt(source, tableName.index); }

  // Cache
  for (const annotation of ['Cacheable', 'CacheEvict', 'CachePut']) {
    const re = new RegExp(`@${annotation}\\b\\s*\\(([\\s\\S]{0,400}?)\\)`, 'g');
    let match = null;
    while ((match = re.exec(text))) {
      result.cache_ops.push({
        kind: 'annotation', op: annotation.replace('Cache', '').toUpperCase(), file: relativePath, line: lineAt(source, match.index),
        cache_names: (/\bcacheNames\s*=\s*\{?\s*"([^"]+)"/.exec(match[1]) || [])[1] || attributeOf(match[1], 'value') || 'unresolved',
        key: (/\bkey\s*=\s*"([^"]+)"/.exec(match[1]) || [])[1] || null,
      });
    }
  }
  const redisApiRe = /\b(?:redisTemplate|stringRedisTemplate|redissonClient|jedis|lettuce)\w*\s*\.\s*(opsForValue|opsForHash|opsForList|opsForSet|opsForZSet|getBucket|getLock|expire|delete|hasKey)\s*\(\s*([^,;)]{0,140})/g;
  let redisMatch = null;
  while ((redisMatch = redisApiRe.exec(text))) {
    const firstArg = (redisMatch[2] || '').trim();
    const quoted = /^"([^"]*)"$/.exec(firstArg);
    result.cache_ops.push({
      kind: 'api', op: redisMatch[1],
      key_hint: quoted ? quoted[1] : null,
      key_expr: quoted ? null : (firstArg || null),
      file: relativePath, line: lineAt(source, redisMatch.index),
    });
  }

  // Outbound
  if (feign) {
    result.outbound.push({
      client: 'FeignClient', target: attributeOf(feign[1], 'name') || attributeOf(feign[1], 'value') || attributeOf(feign[1], 'url') || 'unresolved',
      url_declared: Boolean(attributeOf(feign[1], 'url')), file: relativePath, line: lineAt(source, feign.index), interface: className,
      endpoints: result.outbound_endpoints.length,
    });
  }
  for (const [client, re] of [['RestTemplate', /\b(?:restTemplate|httpRequest)\s*\.\s*(getForObject|getForEntity|postForObject|postForEntity|exchange|execute)\s*\(/g], ['WebClient', /\bwebClient\s*\.\s*(get|post|put|delete)\s*\(/g], ['OkHttp', /\bnew\s+Request(?:\.Builder)?\s*\(/g]]) {
    let match = null;
    while ((match = re.exec(text))) result.outbound.push({ client, target: 'unresolved', file: relativePath, line: lineAt(source, match.index), note: 'target_from_variable_or_config' });
  }
  for (const match of text.matchAll(/\b(?:rocketMQTemplate|kafkaTemplate|rabbitTemplate|jmsTemplate)\s*\.\s*(syncSend|asyncSend|send|convertAndSend|sendOneWay)\s*\(\s*(?:"([^"]+)")?/g)) {
    result.mq.push({ direction: 'produce', kind: 'template', topic: match[2] || 'unresolved', file: relativePath, line: lineAt(source, match.index), unresolved: !match[2] });
    if (match[2]) pushEntry('mq_producer', match[2], match.index, { via: 'template' });
  }
  if (isController) result.flags.controller = true;
  if (/@Transactional\b/.test(text)) result.flags.transactional_lines = [...text.matchAll(/@Transactional\b/g)].map((m) => lineAt(source, m.index));
  if (/\bSwitches?\b|@AppSwitch|\bgray[A-Z]/.test(text)) result.flags.switch_hint = true;
  return result;
}

/** Last match of `re` that starts before `limit` — used for class-level annotations. */
function lastMatchBefore(text, re, limit) {
  let last = null;
  const scan = new RegExp(re.source, 'g');
  let match = null;
  while ((match = scan.exec(text))) { if (match.index < limit) last = match; else break; }
  return last;
}

/**
 * Path attributes only. Bare values (`"/a"`, `{"/a","/b"}`) and value/path
 * assignments are paths; produces/consumes/headers strings are not.
 */
function pathsOf(argument) {
  if (!argument) return [];
  if (!/[\w]+\s*=/.test(argument)) return annotationValues(argument);
  const named = /\b(?:value|path)\s*=\s*(\{[^}]*\}|"(?:[^"\\]|\\.)*")/.exec(argument);
  return named ? annotationValues(named[1]) : [];
}

/** Method name following an annotation, skipping further annotations. */
function handlerAfter(text, fromIndex) {
  const window = text.slice(fromIndex, fromIndex + 900);
  const stripped = window.replace(/^(?:\s*@[A-Za-z_][\w.]*(?:\s*\((?:[^()]|\([^()]*\))*\))?)+/, '');
  const match = /(?:public|protected|private|default|static|final|synchronized|abstract|\w)*[\w.<>\[\],?\s]*?\b([A-Za-z_]\w*)\s*\(/.exec(stripped);
  return match ? match[1] : null;
}

function basePrefixOf(argument) {
  if (!argument) return '';
  const values = annotationValues(argument).filter((value) => !/method\s*=|produces\s*=|consumes\s*=/.test(value));
  return normalizeBasePath(values[0] || '');
}

/* ------------------------------------------------------------------ DDL */

function parseDdl(relativePath, source) {
  const text = stripSqlComments(source);
  const tables = [];
  const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?[`"]?([\w.$]+)[`"]?\s*\(([\s\S]{0,20000}?)\)\s*(?:engine|default|charset|collate|comment|;|$)/gi;
  let match = null;
  while ((match = re.exec(text))) {
    const [, name, body] = match;
    const columns = [];
    const foreignKeys = [];
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim().replace(/,$/, '');
      if (!line) continue;
      if (/^primary\s+key/i.test(line)) continue;
      const fk = /foreign\s+key\s*\(\s*`?(\w+)`?\s*\)\s*references\s+`?([\w.$]+)`?/i.exec(line);
      if (fk) { foreignKeys.push({ column: fk[1], references: fk[2] }); continue; }
      if (/^(unique|index|key|constraint)\b/i.test(line)) continue;
      const column = /^[`"]?(\w+)[`"]?\s+[a-zA-Z]/.exec(line);
      if (column) columns.push(column[1]);
    }
    tables.push({ name: name.split('.').pop(), schema: name.includes('.') ? name.split('.')[0] : null, columns, foreign_keys: foreignKeys, file: relativePath, line: lineAt(source, match.index), comment: (/comment\s*=\s*'([^']{0,200})'/i.exec(match[0]) || [])[1] || null });
  }
  return tables;
}

/**
 * `ALTER TABLE ... ADD COLUMN` is real column evidence, and numbered physical
 * names (`style_note_0..19`) are what proves a table is a shard family. A single
 * numbered name is only a hint: two or more sharing one prefix is evidence.
 */
function parseAlterations(relativePath, source) {
  const text = stripSqlComments(source);
  const out = [];
  const re = /alter\s+table\s+[`"]?([\w.$]+)[`"]?\s+([\s\S]{0,400}?);/gi;
  let match = null;
  while ((match = re.exec(text))) {
    const physical = match[1].split('.').pop().replace(/[`"]/g, '');
    const body = match[2];
    const numbered = /^(.*?)[_](\d{1,4})$/.exec(physical);
    const column = /(?:add|change|modify|drop)\s+(?:column\s+)?[`"]?(\w+)[`"]?\s+[A-Za-z(]/i.exec(body);
    const isConstraint = /\b(?:add\s+(?:constraint|index|unique|key)|drop\s+(?:index|key|foreign\s+key))\b/i.test(body);
    out.push({
      physical, logical: numbered ? numbered[1] : physical,
      numeric_suffix_hint: numbered ? Number(numbered[2]) : null,
      column: column && !isConstraint ? column[1] : null,
      kind: isConstraint ? 'constraint' : (column ? 'column' : 'other'),
      file: relativePath, line: lineAt(source, match.index),
    });
  }
  return out;
}

function stripSqlComments(source) {
  return source.replace(/--[^\n]*/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

/* --------------------------------------------------------------- assemble */

function nameHint(tableName) {
  const rules = [
    [/(?:^|_)log$|_log_|record$|_history$|audit$/, 'log_audit', '后缀 log/record/history/audit'],
    [/^(?:sys_)?(?:.*_)?(?:config|conf|setting)s?$|_rule$|_level_system/, 'config', '名称含 config/setting/rule'],
    [/(?:^|_)(?:tmp|temp|cache)(?:_|$)/, 'temp', '名称含 tmp/temp/cache'],
    [/(?:^|_)(?:stat|stats|report|summary|daily)(?:_|$)/, 'report', '名称含 stat/report/summary'],
    [/_(?:rel|ref|map|hashtag|tag)$|_hashtag_/, 'integration', '名称为关系/映射表 —— 仅提示，多对多拆分也可能是主数据'],
  ];
  for (const [re, value, rule] of rules) if (re.test(tableName)) return { value, rule };
  return { value: null, rule: '命名无提示，需结合 DDL 与读写方判断' };
}

function extract(root) {
  const files = walk(root);
  const javaFiles = [], xmlFiles = [], sqlFiles = [];
  for (const file of files) {
    const relative = toPosix(path.relative(root, file));
    const ext = path.extname(file).toLowerCase();
    const record = { relative, file };
    if (ext === '.java') javaFiles.push(record);
    else if (ext === '.xml') xmlFiles.push(record);
    else if (ext === '.sql') sqlFiles.push(record);
  }

  const routes = [], outboundEndpoints = [], entrypoints = [], sqlStatements = [], cacheOps = [], mq = [], outbound = [], mybatisPlus = [], tableHints = [], unresolved = [], javaFlags = [];
  const entityTables = new Map();
  const globalFragments = new Map();
  const parsedXmls = [];

  for (const item of xmlFiles) {
    if (!/(?:mapper|mybatis)/i.test(item.relative) && !/<mapper[\s>]/i.test(safeRead(item.file))) continue;
    const source = safeRead(item.file);
    if (!/<mapper[\s>]/i.test(source)) continue;
    const parsed = parseMapperXml(item.relative, source);
    parsedXmls.push(parsed);
    for (const name of parsed.fragments) if (!globalFragments.has(name)) globalFragments.set(name, true);
  }

  for (const item of javaFiles) {
    const source = safeRead(item.file);
    if (!source) continue;
    const parsed = parseJava(item.relative, source);
    routes.push(...parsed.routes);
    outboundEndpoints.push(...parsed.outbound_endpoints);
    entrypoints.push(...parsed.entrypoints);
    sqlStatements.push(...parsed.sql_statements);
    cacheOps.push(...parsed.cache_ops);
    mq.push(...parsed.mq);
    outbound.push(...parsed.outbound);
    if (parsed.mybatis_plus) mybatisPlus.push({ ...parsed.mybatis_plus, table_hint: parsed.table_hint || null });
    if (parsed.table_hint) {
      entityTables.set(parsed.class, { table: parsed.table_hint, file: parsed.file, line: parsed.table_hint_line || 1 });
      tableHints.push({ table: parsed.table_hint, entity: parsed.class, file: parsed.file, line: parsed.table_hint_line || 1 });
    }
    for (const key of ['controller', 'switch_hint']) if (parsed.flags[key]) javaFlags.push({ file: parsed.file, class: parsed.class, flag: key });
    for (const route of parsed.routes) if (route.unresolved) unresolved.push({ reason: route.note || 'placeholder_in_path', file: route.file, line: route.line, raw: `${route.method} ${route.path}` });
    if (parsed.routes.length && !parsed.flags.controller) unresolved.push({ reason: 'route_outside_controller_class', file: parsed.file, line: parsed.routes[0].line, raw: parsed.class });
  }

  for (const parsed of parsedXmls) {
    for (const statement of parsed.statements) {
      for (const refid of statement.unresolved.filter((u) => u.reason === 'sql_fragment_not_found')) {
        if (globalFragments.has(refid.refid.split('.').pop())) refid.recoverable_via = 'other_mapper_file';
      }
      sqlStatements.push(statement);
      for (const entry of statement.unresolved) unresolved.push({ reason: entry.reason, file: statement.file, line: statement.line, raw: statement.id || '', sample: entry.sample });
    }
    if (!parsed.namespace) unresolved.push({ reason: 'mapper_namespace_missing', file: parsed.statements[0] ? parsed.statements[0].file : '', line: 1, raw: '' });
  }

  const ddlTables = [], alterations = [];
  for (const item of sqlFiles) {
    const source = safeRead(item.file);
    for (const table of parseDdl(item.relative, source)) ddlTables.push(table);
    for (const entry of parseAlterations(item.relative, source)) alterations.push(entry);
  }
  const shardFamilies = new Map();
  for (const item of alterations) {
    if (item.numeric_suffix_hint === null) continue;
    if (!shardFamilies.has(item.logical)) shardFamilies.set(item.logical, new Set());
    shardFamilies.get(item.logical).add(item.physical);
  }

  // Table ledger: merge facts from SQL statements, MyBatis-Plus base mappers and DDL.
  const ledger = new Map();
  const touch = (name, patch) => {
    if (!name) return;
    const key = String(name).toLowerCase();
    if (!ledger.has(key)) ledger.set(key, { id: `T-${String(ledger.size + 1).padStart(3, '0')}`, name, sharded: false, dynamic_name: false, physical_variants: [], writes: 0, reads: 0, statements: [], columns: [], column_sources: [], alter_columns: [], foreign_keys: [], ddl: null, mapper_namespaces: [], annotated_sql_lines: [] });
    const entry = ledger.get(key);
    Object.assign(entry, patch || {});
    return entry;
  };

  for (const statement of sqlStatements) {
    for (const table of statement.tables) {
      const entry = touch(table.name, {});
      if (!entry) continue;
      entry.sharded = entry.sharded || table.sharded;
      entry.dynamic_name = entry.dynamic_name || table.dynamic_name;
      if (table.raw && table.raw !== table.name && !entry.physical_variants.includes(table.raw)) entry.physical_variants.push(table.raw);
      if (table.role === 'write') entry.writes += 1; else entry.reads += 1;
      entry.statements.push({ op: statement.op, id: statement.id, file: statement.file, line: statement.line, conditional: statement.dynamic, columns_hint: statement.columns_hint, columns_star: statement.columns_star, columns_precise: statement.columns_precise });
      if (statement.namespace && !entry.mapper_namespaces.includes(statement.namespace)) entry.mapper_namespaces.push(statement.namespace);
      for (const column of statement.columns_hint || []) if (!entry.columns.includes(column) && statement.columns_precise) entry.columns.push(column);
      if (statement.op === 'select' && statement.result_map_columns?.length) for (const column of statement.result_map_columns) if (!entry.column_sources.includes(column)) entry.column_sources.push(column);
    }
  }
  for (const mapper of mybatisPlus) {
    // @TableName lives on the entity class, not the mapper interface: resolve through the entity map.
    const declared = entityTables.get(mapper.entity) || null;
    const name = mapper.table_hint || (declared && declared.table) || guessTableFromEntity(mapper.entity);
    const entry = touch(name, {});
    if (!entry) continue;
    entry.base_mapper = mapper.mapper_interface;
    entry.entity = mapper.entity;
    entry.table_name_source = mapper.table_hint ? '@TableName(mapper)' : (declared ? '@TableName(entity)' : 'entity_name_guess');
    if (declared && !entry.table_name_evidence) entry.table_name_evidence = `${declared.file}:${declared.line}`;
    if (mapper.table_hint) entry.table_name_evidence = entry.table_name_evidence || `${mapper.file}:${mapper.line}`;
    entry.statements.push({ op: 'base_mapper_crud', id: mapper.mapper_interface, file: mapper.file, line: mapper.line, conditional: false, columns_hint: [], columns_star: true, columns_precise: false });
  }
  for (const hint of tableHints) {
    const entry = touch(hint.table, {});
    if (!entry) continue;
    if (!entry.entity) { entry.entity = hint.entity; entry.table_name_source = entry.table_name_source || '@TableName'; }
    // @TableName 是唯一线索的表（无 SQL 语句、无 DDL）也要有可点开的位置，否则会落成假证据。
    if (!entry.table_name_evidence) entry.table_name_evidence = `${hint.file}:${hint.line}`;
  }
  for (const ddl of ddlTables) {
    const entry = touch(ddl.name, {});
    if (entry) {
      entry.ddl = { file: ddl.file, line: ddl.line, comment: ddl.comment };
      entry.columns = [...new Set([...entry.columns, ...ddl.columns])];
      entry.columns_precise = true;
      entry.foreign_keys = ddl.foreign_keys;
    }
  }
  for (const item of alterations) {
    const provenFamily = item.numeric_suffix_hint !== null && (shardFamilies.get(item.logical) || new Set()).size >= 2;
    const entry = touch(provenFamily ? item.logical : item.physical, {});
    if (!entry) continue;
    if (provenFamily) {
      entry.sharded = true;
      entry.shard_evidence = `迁移脚本中 ${[...shardFamilies.get(item.logical)].length} 张同前缀编号物理表`;
      if (!entry.physical_variants.includes(item.physical)) entry.physical_variants.push(item.physical);
    } else if (item.numeric_suffix_hint !== null && !entry.physical_variants.includes(item.physical)) {
      entry.physical_variants.push(item.physical);
      entry.numeric_suffix_unproven = true;
    }
    if (item.column) {
      if (!entry.alter_columns.includes(item.column)) entry.alter_columns.push(item.column);
      if (!entry.columns.includes(item.column)) entry.columns.push(item.column);
      if (!entry.migration_evidence) entry.migration_evidence = `${item.file}:${item.line}`;
    }
  }

  const tables = [...ledger.values()].map((table) => {
    const hint = nameHint(table.name);
    const explicit = table.statements.some((statement) => statement.op !== 'base_mapper_crud');
    const readOnly = explicit && table.writes === 0 && table.reads > 0;
    const writeOnly = explicit && table.reads === 0 && table.writes > 0;
    const accessShape = readOnly ? 'read_only_explicit_sql' : writeOnly ? 'write_only_explicit_sql'
      : table.writes && table.reads ? 'read_write' : table.base_mapper && !explicit ? 'base_mapper_crud_only' : 'unknown';
    const explicitEvidence = table.ddl ? [`${table.ddl.file}:${table.ddl.line}`]
      : table.statements.length ? [`${table.statements[0].file}:${table.statements[0].line}`]
        : [table.table_name_evidence || table.migration_evidence].filter(Boolean);
    return {
      ...table,
      name_hint: hint,
      ddl_columns_count: table.ddl ? table.ddl.columns.length : 0,
      alter_columns_from_migrations: table.alter_columns.length,
      access_shape: accessShape,
      // BaseMapper 可以读写任意列，仅凭显式 SQL 缺失就判僵尸会误报。
      zombie_candidate: (readOnly || writeOnly) && !table.base_mapper,
      evidence: explicitEvidence,
    };
  });

  const dynamicStatements = sqlStatements.filter((statement) => statement.dynamic).length;
  const dedupeBy = (items, keyOf) => { const seen = new Map(); for (const item of items) { const key = keyOf(item); if (!seen.has(key)) seen.set(key, item); } return [...seen.values()]; };

  const facts = {
    schema_version: SCHEMA_VERSION,
    extractor_version: EXTRACTOR_VERSION,
    generated_at: now(),
    commit: shortCommit(root),
    root: path.basename(root),
    source_files_scanned: files.length,
    reading_notes: {
      conditional: 'true 表示该语句含动态 SQL 片段，此表可能只在部分分支被触达；抽取器不判断分支条件',
      unresolved: '抽取器读不出但确实存在的形态，禁止当作"不存在"；逐条转 findings 或 denominator: manual',
      table_name_source: 'entity_name_guess 表示按实体名推断的表名，未经 @TableName 或 DDL 证实',
      binding: '入口 ↔ SQL 语句的调用链绑定不在本文件，由 Agent 在 entries.json 完成并附证据',
    },
    counts: {
      routes: routes.length, entrypoints: entrypoints.length, sql_statements: sqlStatements.length, dynamic_sql_statements: dynamicStatements,
      tables: tables.length, cache_ops: cacheOps.length, mq: mq.length, outbound: outbound.length, unresolved: unresolved.length,
      ddl_create_tables: ddlTables.length, migration_alterations: alterations.length, shard_families: shardFamilies.size,
      by_kind: entrypoints.reduce((acc, item) => { acc[item.kind] = (acc[item.kind] || 0) + 1; return acc; }, {}),
      by_route_method: routes.reduce((acc, item) => { acc[item.method] = (acc[item.method] || 0) + 1; return acc; }, {}),
    },
    routes: dedupeBy(routes, (r) => `${r.method} ${r.path} ${r.file} ${r.line}`),
    outbound_endpoints: dedupeBy(outboundEndpoints, (r) => `${r.method} ${r.path} ${r.file} ${r.line}`),
    entrypoints: dedupeBy(entrypoints, (e) => `${e.kind} ${e.value} ${e.file} ${e.line}`),
    sql_statements: sqlStatements,
    tables: tables.sort((a, b) => b.writes + b.reads - (a.writes + a.reads) || a.name.localeCompare(b.name)),
    cache_ops: dedupeBy(cacheOps, (c) => `${c.file} ${c.line} ${c.op}`),
    mq,
    outbound,
    java_flags: javaFlags,
    unresolved: dedupeBy(unresolved, (u) => `${u.reason} ${u.file} ${u.line} ${u.raw}`),
  };
  const items = denominatorItems(facts);
  facts.denominator = {
    source: 'facts_static_scan',
    entry_count: items.length,
    by_kind: items.reduce((acc, item) => { acc[item.kind] = (acc[item.kind] || 0) + 1; return acc; }, {}),
    unresolved_routes: facts.routes.filter((route) => route.unresolved).length,
    // Kept so `panorama-check.js` can diff the card set against the denominator without re-implementing scanning.
    items: items.map((item) => ({ kind: item.kind, identifier: item.identifier, at: `${item.file}:${item.line}` })),
  };
  return facts;
}

function guessTableFromEntity(entity) {
  // snake_case guess; flagged by table_name_source so the Agent can override.
  return String(entity).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase().replace(/^t_|^po_/, '');
}

function safeRead(file) { try { return fs.readFileSync(file, 'utf8'); } catch (error) { return ''; } }

/** mq_producer is a side effect, not an entry point, so it has no card kind. */
const ENTRYPOINT_KIND = { scheduled: 'JOB', mq_consumer: 'MQ', event_listener: 'EVENT', lifecycle: 'LIFECYCLE', ws: 'WS', rpc: 'RPC' };

/** One card per fact, in a stable order — the denominator both skeleton and checker share. */
function denominatorItems(facts) {
  const items = [];
  for (const route of facts.routes) {
    items.push({ kind: 'HTTP', identifier: `${route.method} ${route.path}`, file: route.file, line: route.line, extra: { handler: route.handler, class: route.class, summary: route.summary || null, summary_line: route.summary_line || null, unresolved: route.unresolved, note: route.note, via: 'mapping_annotation' } });
  }
  for (const entry of facts.entrypoints) {
    const kind = ENTRYPOINT_KIND[entry.kind];
    if (!kind) continue;
    items.push({ kind, identifier: entry.value, file: entry.file, line: entry.line, extra: { via: entry.via || entry.kind, handler: entry.handler || null, schedule: entry.schedule || null, topic: entry.topic || null } });
  }
  return items.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || String(a.identifier).localeCompare(String(b.identifier)));
}

/**
 * Skeleton entries keep the denominator honest: one card per fact, with the
 * semantic fields left empty and `_fill` listing what the Agent must complete.
 * `panorama-check.js` refuses to pass while `_fill` is non-empty.
 */
function buildSkeleton(facts) {
  const fillFields = ['name', 'purpose', 'lifecycle', 'layers', 'side_effects', 'branches', 'contract'];
  const counters = new Map();
  return {
    schema_version: SCHEMA_VERSION,
    generated_at: facts.generated_at,
    commit: facts.commit,
    fill_status: 'skeleton',
    note: '机械字段来自 facts.json，不得手改 id/identifier/evidence；语义字段由 Agent 填充后删除 _fill 与本字段',
    entries: denominatorItems(facts).map((item) => {
      const sequence = (counters.get(item.kind) || 0) + 1;
      counters.set(item.kind, sequence);
      return {
        id: `EP-${item.kind}-${String(sequence).padStart(3, '0')}`,
        kind: item.kind,
        identifier: item.identifier,
        name: '', purpose: '', visibility: 'explicit', lifecycle: 'unknown', lifecycle_basis: 'static_proxy',
        deep: false, layers: [], branches: [],
        side_effects: { tables_read: [], tables_write: [], cache: [], mq_produce: [], mq_consume: [], external: [] },
        side_effect_none_reason: '',
        contract: { request: '', response: '', errors: [], source: '' },
        flows: { data_flow_edges: [], info_items: [] },
        evidence: [`${item.file}:${item.line}`],
        confidence: { source: 'S', strength: 'weak' },
        _source: item.extra,
        _fill: fillFields,
      };
    }),
  };
}

function main() {
  let args;
  try { args = parseArgs(process.argv); } catch (error) { fail(error.message); return 2; }
  if (!fs.existsSync(args.root)) { fail(`project root not found: ${args.root}`); return 2; }
  let facts;
  try { facts = extract(args.root); } catch (error) { fail(`extraction failed: ${error.stack}`); return 2; }
  const payload = `${JSON.stringify(facts, null, 2)}\n`;
  if (args.dryRun) { process.stdout.write(`${JSON.stringify({ dryRun: true, out: args.out, counts: facts.counts }, null, 2)}\n`); return 0; }
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(args.out, payload, 'utf8');
  let skeletonWritten = null;
  if (args.skeleton) {
    const skeleton = buildSkeleton(facts);
    fs.mkdirSync(path.dirname(args.skeleton), { recursive: true });
    fs.writeFileSync(args.skeleton, `${JSON.stringify(skeleton, null, 2)}\n`, 'utf8');
    skeletonWritten = toPosix(args.skeleton);
  }
  process.stdout.write(`${JSON.stringify({ written: toPosix(args.out), skeleton: skeletonWritten, counts: facts.counts, commit: facts.commit }, null, 2)}\n`);
  if (facts.counts.routes === 0 && facts.java_flags.some((flag) => flag.flag === 'controller')) {
    fail('warn: 检测到 controller 类但静态路由为 0 —— 框架可能未被识别或路由为动态注册；请改用 meta.json.denominator.source = manual 并人工登记');
  }
  return process.exitCode || 0;
}

if (require.main === module) process.exitCode = main();

module.exports = { extract, buildSkeleton, denominatorItems, sqlTables, logicalTable, explicitColumns, parseMapperXml, parseJava, parseDdl, parseAlterations, stripJavaComments, nameHint };
