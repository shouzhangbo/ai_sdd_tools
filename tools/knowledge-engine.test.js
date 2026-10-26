'use strict';
const assert = require('assert');
const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tool = path.resolve(__dirname, 'knowledge-engine.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'knowledge-engine-'));
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.mkdirSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'modules'), { recursive: true });
fs.mkdirSync(path.join(root, 'src', 'test'), { recursive: true });
fs.writeFileSync(path.join(root, 'src', 'test', 'OrderControllerTest.java'), '@GetMapping("/excluded-route")\nclass OrderControllerTest { public String off() { return "x"; } }\n');
fs.writeFileSync(path.join(root, 'src', 'OrderController.java'), '@GetMapping("/orders")\nclass OrderController { public String find() { return "ok"; } }\n');
fs.writeFileSync(path.join(root, 'src', 'OrderService.java'), 'package com.example;\nimport com.example.OrderController;\nclass OrderService { public String create() { return "created"; } }\n');
fs.writeFileSync(path.join(root, 'src', 'HealthController.php'), "<?php\nRoute::get('/health', 'HealthController@index');\n");
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'design.md'), '# 既有设计文档\n\n订单域状态机说明。\n');
fs.writeFileSync(path.join(root, 'Dockerfile'), 'FROM eclipse-temurin:17\n');
fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
fs.writeFileSync(path.join(root, '.claude', 'generated.js'), 'should not be scanned\n');
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'wiki_plan.yaml'), 'version: 1\nscope:\n  include:\n    - "src/**"\n    - "docs/*.md"\n    - Dockerfile\n  exclude:\n    - "src/test/**"\n');
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'modules', 'order.md'), `---
uuid: kb-tech-module-agg-order-001
type: tech.module.aggregate
title: 订单模块
source_files: ["src/OrderController.java"]
last_updated: 2026-10-12
status: active
kb_card: "订单读取入口"
---
# 订单模块
`);
fs.mkdirSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts'), { recursive: true });
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'route-ledger.md'), `---
uuid: kb-tech-route-ledger-test-001
type: tech.api.route.ledger
title: HTTP 路由台账
source_files: ["src/OrderController.java", "src/HealthController.php", "docs/design.md"]
last_updated: 2026-10-21
status: active
---
# HTTP 路由台账

| METHOD | 完整路径 | Controller:方法 | 源码位置 | 契约条目 |
|--------|---------|----------------|----------|----------|
| GET | /orders | OrderController:find | src/OrderController.java:1 | [§](order.md) |
| GET | /health | HealthController:index | src/HealthController.php:2 | [§](order.md) |
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'order.md'), `---
uuid: kb-tech-api-contract-test-001
type: tech.api.contract
title: API 契约文档 — 订单域
source_files: ["src/OrderController.java", "src/HealthController.php"]
entry_count: 2
contract_ledger: tech/contracts/route-ledger.md
last_updated: 2026-10-21
status: active
---
# API 契约

### GET /orders - 查询订单
**认证**: 无

### GET /health - 健康检查
**认证**: 无
`);
fs.mkdirSync(path.join(root, '.aisdd', 'knowledges', 'manual'), { recursive: true });
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'manual', 'repository-history.md'), `---
uuid: kb-manual-repository-history-order-001
type: manual.repository.history
title: 仓库历史
git_state: ok
source_files: [".git/HEAD"]
last_updated: 2026-10-13
status: active
---
# 仓库历史
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'manual', 'deployment.md'), `---
uuid: kb-manual-deployment-topology-001
type: manual.deployment.topology
title: 部署与运行拓扑
source_files: ["Dockerfile"]
last_updated: 2026-10-21
status: active
---
# 部署与运行拓扑
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'manual', 'troubleshooting.md'), `---
uuid: kb-manual-troubleshooting-001
type: manual.troubleshooting
title: 故障排查手册
source_files: ["src/OrderController.java"]
last_updated: 2026-10-21
status: active
---
# 故障排查手册

### T-001 下单接口 5xx
定位顺序：先看连接池指标
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'INDEX.md'), `---
index_version: 3.1
project_name: "测试项目"
generated_by: knowledge-init
last_updated: 2026-10-21
---
# 知识库索引

## 技术知识库

### 模块聚合文档
- [订单模块](tech/modules/order.md)
- [退款模块](tech/modules/refund.md)
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'modules', 'refund.md'), `---
uuid: kb-tech-module-agg-refund-001
type: tech.module.aggregate
title: 退款模块
parent: 订单模块
source_files: ["src/OrderService.java"]
last_updated: 2026-10-21
status: active
---
# 退款模块
`);
const run = (...args) => childProcess.execFileSync(process.execPath, [tool, ...args, root], { encoding: 'utf8' });
childProcess.execFileSync('git', ['init', '-q', root]);
childProcess.execFileSync('git', ['-C', root, 'add', 'src']);
childProcess.execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'add order entrypoint']);
childProcess.execFileSync('git', ['-C', root, 'tag', 'v0.1.0']);
run('scan');
const manifest = JSON.parse(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'manifest.json'), 'utf8'));
assert.deepEqual(manifest.files.map((file) => file.path), ['Dockerfile', 'docs/design.md', 'src/HealthController.php', 'src/OrderController.java', 'src/OrderService.java']);
const orderFile = manifest.files.find((file) => file.path === 'src/OrderController.java');
assert.equal(orderFile.entrypoints[0].kind, 'http');
assert.equal(manifest.files.find((file) => file.path === 'src/HealthController.php').routes[0].path, '/health');
assert.equal(manifest.scope.include[0], 'src/**');
assert.equal(manifest.scope.exclude[0], 'src/test/**');
assert.ok(!manifest.files.some((file) => file.path.startsWith('src/test/')));
assert.ok(manifest.git && manifest.git.branch);
assert.equal(manifest.gitState, 'ok');
assert.ok(manifest.git.headTags.includes('v0.1.0'));
run('cards');
const cards = JSON.parse(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'cards.json'), 'utf8'));
assert.equal(cards.cards[0].id, 'kb-tech-module-agg-order-001');
const search = JSON.parse(run('search', '--query', 'orders'));
assert.ok(search.code.some((item) => item.path === 'src/OrderController.java'));
assert.ok(search.code.find((item) => item.path === 'src/OrderController.java').entrypoints.some((entry) => entry.value.includes('/orders')));
const graphSearch = JSON.parse(run('search', '--query', 'find'));
const relatedService = graphSearch.related.find((item) => item.path === 'src/OrderService.java');
assert.equal(relatedService.direction, 'imported-by');
assert.equal(relatedService.from, 'src/OrderController.java');
assert.equal(relatedService.via, 'com.example.OrderController');
assert.ok(graphSearch.graph.expanded >= 1);
assert.ok(!graphSearch.related.some((item) => item.path === 'src/HealthController.php'), '无 import 关系的文件不得被当成邻居');
run('profile');
const profilePath = path.join(root, '.aisdd', 'knowledges', 'service-map.json');
const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
profile.service = { name: '订单服务', application: '商城 App', role: '订单模块', owns: ['创建订单'], doesNotOwn: ['支付扣款'] };
profile.flows[0].status = 'confirmed';
profile.flows[0].steps = [{ type: 'service', label: '校验订单并持久化', evidence: ['src/OrderController.java:1'] }, { type: 'mq-producer', label: '发布 order.created', evidence: [] }];
fs.writeFileSync(profilePath, `${JSON.stringify(profile, null, 2)}\n`);
run('render');
const runtimeHtml = fs.readFileSync(path.join(root, '.aisdd', 'knowledges', 'visualizations', 'service-runtime-map.html'), 'utf8');
assert.match(runtimeHtml, /订单服务/);
assert.match(runtimeHtml, /发布 order\.created/);
assert.match(runtimeHtml, /部分确认/);
run('language-init', '--language', 'en');
const enModule = fs.readFileSync(path.join(root, '.aisdd', 'knowledges', 'en', 'tech', 'modules', 'order.md'), 'utf8');
assert.match(enModule, /translation_status: pending/);
assert.match(enModule, /status: stale/);
assert.match(enModule, /uuid: kb-tech-module-agg-order-001-en/);
assert.match(enModule, /source_document: tech\/modules\/order\.md/);
run('export');
assert.match(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', 'export.html'), 'utf8'), /订单模块/);
run('embed', '--dry-run');
run('hook');
assert.match(fs.readFileSync(path.join(root, '.git', 'hooks', 'pre-commit'), 'utf8'), /knowledge-engine\.js validate/);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'modules', 'glob-scope.md'), `---
uuid: kb-tech-module-agg-glob-001
type: tech.module.aggregate
title: 通配范围模块
source_files: ["src/**"]
last_updated: 2026-10-12
status: active
---
# 通配范围模块
`);
fs.writeFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'modules', 'prefix-scope.md'), `---
uuid: kb-tech-module-agg-prefix-001
type: tech.module.aggregate
title: 目录前缀模块
source_files: ["src"]
last_updated: 2026-10-12
status: active
---
# 目录前缀模块
`);
fs.appendFileSync(path.join(root, 'src', 'OrderController.java'), '// change\n');
run('diff');
const impact = JSON.parse(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'impact-report.json'), 'utf8'));
assert.deepEqual(impact.changed, ['src/OrderController.java']);
assert.ok(impact.affectedDocuments.some((doc) => doc.path === '.aisdd/knowledges/tech/modules/order.md'));
const globDoc = impact.affectedDocuments.find((doc) => doc.path === '.aisdd/knowledges/tech/modules/glob-scope.md');
const prefixDoc = impact.affectedDocuments.find((doc) => doc.path === '.aisdd/knowledges/tech/modules/prefix-scope.md');
assert.equal(globDoc.matchedBy[0].reason, 'glob');
assert.equal(prefixDoc.matchedBy[0].reason, 'prefix');
// 同批新增路由：台账行 + 契约小节 + entry_count 一起改，验证端点级变更能被 diff 报出来
fs.appendFileSync(path.join(root, 'src', 'OrderController.java'), '@PostMapping("/orders/export")\n');
fs.appendFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'route-ledger.md'), '| POST | /orders/export | OrderController:export | src/OrderController.java:2 | [§](order.md) |\n');
fs.appendFileSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'order.md'), '\n### POST /orders/export - 导出订单\n**认证**: 无\n');
const contractPage = path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'order.md');
fs.writeFileSync(contractPage, fs.readFileSync(contractPage, 'utf8').replace('entry_count: 2', 'entry_count: 3'));
// 主树已改、语言树未跟改 → validate 必须报出翻译漂移
const drift = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.equal(drift.status, 2, '主树更新后语言页应被判为漂移');
const driftErrors = JSON.parse(drift.stdout).errors;
assert.ok(driftErrors.some((error) => error.includes('.aisdd/knowledges/en/tech/contracts/order.md') && error.includes('entry_count')));
assert.ok(driftErrors.some((error) => error.includes('.aisdd/knowledges/en/tech/contracts/order.md') && error.includes('小节')));
const enContract = path.join(root, '.aisdd', 'knowledges', 'en', 'tech', 'contracts', 'order.md');
fs.appendFileSync(enContract, '\n### POST /orders/export - Export orders\n**Auth**: none\n');
fs.writeFileSync(enContract, fs.readFileSync(enContract, 'utf8').replace('entry_count: 2', 'entry_count: 3'));
run('diff');
const endpointImpact = JSON.parse(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'impact-report.json'), 'utf8'));
assert.equal(endpointImpact.requiresLedgerUpdate, true);
const orderFactChange = endpointImpact.factChanges.find((item) => item.file === 'src/OrderController.java');
assert.ok(orderFactChange.endpoints.added.includes('ROUTE POST /orders/export'));
assert.deepEqual(orderFactChange.endpoints.removed, []);
run('update');
const updateRecord = JSON.parse(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'update-record.json'), 'utf8'));
assert.equal(updateRecord.validation.valid, true);
assert.ok(updateRecord.git && updateRecord.git.head);
assert.equal(updateRecord.gitState, 'ok');
assert.deepEqual(updateRecord.validation.translation.languages, ['en']);
assert.equal(updateRecord.validation.translation.mismatches, 0);
assert.equal(updateRecord.validation.translation.done, 0);
assert.ok(updateRecord.validation.translation.pending >= 1);
const validation = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.equal(validation.status, 0, validation.stderr);
const validationJson = JSON.parse(validation.stdout);
assert.ok(!validationJson.warnings.some((warning) => warning.includes('docs/design.md')), 'Markdown 文档应可作为证据来源');
assert.equal(validationJson.contract.httpRoutes, 3);
assert.equal(validationJson.contract.contractEntries, 3);
assert.equal(validationJson.gitState, 'ok');
assert.equal(validationJson.deployment.evidenceFiles, 1);
assert.deepEqual(validationJson.deployment.byKind, { image: 1 });
assert.equal(validationJson.deployment.uncoveredEvidenceFiles, 0);
assert.equal(validationJson.deployment.troubleshootingRequired, true);
assert.equal(validationJson.deployment.troubleshootingDocuments, 1);
assert.ok(!validationJson.errors.some((error) => error.includes('INDEX.md: missing frontmatter')), 'INDEX.md 按索引字段校验，不得套用知识页必填项');
assert.ok(!validationJson.warnings.some((warning) => warning.includes('标题重复')));
const ghostDoc = path.join(root, '.aisdd', 'knowledges', 'tech', 'modules', 'ghost.md');
const ghost = (parent) => `---
uuid: kb-tech-module-agg-ghost-001
type: tech.module.aggregate
title: 幽灵模块
parent: ${parent}
source_files: ["src/OrderService.java"]
last_updated: 2026-10-21
status: active
---
# 幽灵模块
`;
fs.writeFileSync(ghostDoc, ghost('不存在的父页'));
const missingParent = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.equal(missingParent.status, 2);
assert.ok(JSON.parse(missingParent.stdout).errors.some((error) => error.includes('parent "不存在的父页"')));
fs.writeFileSync(ghostDoc, ghost('幽灵模块'));
const selfParent = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.ok(JSON.parse(selfParent.stdout).errors.some((error) => error.includes('parent 不得指向自身标题')));
fs.writeFileSync(ghostDoc, ghost('订单模块'));
const parentOk = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.equal(parentOk.status, 0, JSON.parse(parentOk.stdout).errors.join('\n'));
fs.rmSync(ghostDoc);
const manifestBefore = fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'manifest.json'), 'utf8');
const dryScan = JSON.parse(run('scan', '--dry-run'));
assert.equal(dryScan.files.find((file) => file.path === 'src/OrderController.java').routes[0].path, '/orders');
assert.ok(dryScan.documents.some((doc) => doc.type === 'tech.api.route.ledger'));
assert.equal(fs.readFileSync(path.join(root, '.aisdd', 'knowledges', '.engine', 'manifest.json'), 'utf8'), manifestBefore);
fs.rmSync(path.join(root, '.aisdd', 'knowledges', 'tech', 'contracts', 'route-ledger.md'));
const brokenRun = childProcess.spawnSync(process.execPath, [tool, 'validate', root], { encoding: 'utf8' });
assert.equal(brokenRun.status, 2);
const broken = JSON.parse(brokenRun.stdout);
assert.equal(broken.contract.ledgerDocuments, 0);
assert.ok(broken.errors.some((error) => error.includes('必产物缺失') && error.includes('route-ledger.md')));
fs.rmSync(root, { recursive: true, force: true });

// —— 静态路由为 0 条时仍要有可信分母（框架未被识别 / 路由动态注册）——
const root2 = fs.mkdtempSync(path.join(os.tmpdir(), 'knowledge-manual-denominator-'));
fs.mkdirSync(path.join(root2, 'src'), { recursive: true });
fs.writeFileSync(path.join(root2, 'src', 'routes.rb'), "get '/legacy/orders', to: 'orders#index'\n");
fs.mkdirSync(path.join(root2, '.aisdd', 'knowledges', 'tech', 'contracts'), { recursive: true });
const run2 = (...args) => childProcess.execFileSync(process.execPath, [tool, ...args, root2], { encoding: 'utf8' });
const zeroRoute = JSON.parse(run2('validate'));assert.equal(zeroRoute.contract.denominator, 'none');
assert.ok(zeroRoute.warnings.some((warning) => warning.includes('denominator: manual')));
const ledgerDoc = (denominator) => `---
uuid: kb-tech-route-ledger-rails-001
type: tech.api.route.ledger
title: HTTP 路由台账
denominator: ${denominator}
source_files: ["src/routes.rb"]
last_updated: 2026-10-21
status: active
---
# HTTP 路由台账

| METHOD | 完整路径 | Controller:方法 | 源码位置 | 契约条目 |
|--------|---------|----------------|----------|----------|
| GET | /legacy/orders | orders#index | src/routes.rb:1 | [§](order.md) |
`;
const validate2 = () => { const result = childProcess.spawnSync(process.execPath, [tool, 'validate', root2], { encoding: 'utf8' }); return { code: result.status, json: JSON.parse(result.stdout) }; };
fs.writeFileSync(path.join(root2, '.aisdd', 'knowledges', 'tech', 'contracts', 'route-ledger.md'), ledgerDoc('static'));
const undeclared = validate2();
assert.equal(undeclared.code, 2);
assert.ok(undeclared.json.errors.some((error) => error.includes('denominator: manual')));
fs.writeFileSync(path.join(root2, '.aisdd', 'knowledges', 'tech', 'contracts', 'route-ledger.md'), ledgerDoc('manual'));
fs.writeFileSync(path.join(root2, '.aisdd', 'knowledges', 'tech', 'contracts', 'order.md'), `---
uuid: kb-tech-api-contract-rails-001
type: tech.api.contract
title: API 契约文档 — legacy 订单
source_files: ["src/routes.rb"]
entry_count: 1
contract_ledger: tech/contracts/route-ledger.md
last_updated: 2026-10-21
status: active
---
# API 契约

### GET /legacy/orders - 查询订单
**认证**: 无
`);
const manualDenominator = validate2();
assert.equal(manualDenominator.code, 0, manualDenominator.json.errors.join('\n'));
assert.equal(manualDenominator.json.contract.denominator, 'manual');
assert.deepEqual(manualDenominator.json.errors, []);
fs.rmSync(root2, { recursive: true, force: true });

// —— 非 Git 目录：repository-history 必须留痕降级，不得 active 或谎报 git_state ——
const root3 = fs.mkdtempSync(path.join(os.tmpdir(), 'knowledge-no-git-'));
fs.mkdirSync(path.join(root3, '.aisdd', 'knowledges', 'manual'), { recursive: true });
const historyFile = path.join(root3, '.aisdd', 'knowledges', 'manual', 'repository-history.md');
const historyDoc = (declared, status) => `---
uuid: kb-manual-repository-history-nogit-001
type: manual.repository.history
title: 仓库演进历史
git_state: ${declared}
source_files: [".git/HEAD"]
last_updated: 2026-10-21
status: ${status}
---
# 仓库演进历史
`;
const run3 = () => { const result = childProcess.spawnSync(process.execPath, [tool, 'validate', root3], { encoding: 'utf8' }); return { code: result.status, json: JSON.parse(result.stdout) }; };
const empty3 = run3();
assert.equal(empty3.json.gitState, 'no-git');
assert.ok(empty3.json.warnings.some((warning) => warning.includes('repository-history')), '缺页必须告警，不得静默通过');
fs.writeFileSync(historyFile, historyDoc('ok', 'active'));
const lying = run3();
assert.equal(lying.code, 2);
assert.ok(lying.json.errors.some((error) => error.includes('实测为 "no-git"')));
assert.ok(lying.json.errors.some((error) => error.includes('status 不得为 active')));
fs.writeFileSync(historyFile, historyDoc('no-git', 'stale'));
const degraded = run3();
assert.equal(degraded.code, 0, degraded.json.errors.join('\n'));
assert.deepEqual(degraded.json.errors, []);
fs.rmSync(root3, { recursive: true, force: true });

// —— scope 的 .gitignore 语义子集：裸名任意层级 / 仅目录 / 锚定 / 跨层级 / ! 反向豁免 ——
const root4 = fs.mkdtempSync(path.join(os.tmpdir(), 'knowledge-gitignore-scope-'));
for (const file of ['fixtures/a.js', 'src/deep/fixtures/b.js', 'notes/readme.md', 'artifacts/x.js', 'src/artifacts/keep.js', 'src/test/java/AppTest.java', 'src/main/test/Keep.java', 'src/main/java/App.java', 'top.md']) {
  fs.mkdirSync(path.join(root4, path.dirname(file)), { recursive: true });
  fs.writeFileSync(path.join(root4, file), 'x\n');
}
fs.mkdirSync(path.join(root4, '.aisdd', 'knowledges'), { recursive: true });
fs.writeFileSync(path.join(root4, '.aisdd', 'knowledges', 'wiki_plan.yaml'), 'version: 1\nscope:\n  include: []\n  exclude:\n    - fixtures\n    - notes/\n    - /artifacts\n    - "**/test/**"\n    - "!src/main/test/"\n');
const scopedScan = JSON.parse(childProcess.execFileSync(process.execPath, [tool, 'scan', '--dry-run', root4], { encoding: 'utf8' }));
assert.deepEqual(scopedScan.files.map((file) => file.path), ['src/artifacts/keep.js', 'src/main/java/App.java', 'src/main/test/Keep.java', 'top.md']);
assert.deepEqual(scopedScan.scope.exclude, ['fixtures', 'notes/', '/artifacts', '**/test/**', '!src/main/test/']);
fs.rmSync(root4, { recursive: true, force: true });

// —— 部署证据 / 排障手册对账：证据文件为分母，缺页、漏列、谎报 active 都要报错 ——
const root5 = fs.mkdtempSync(path.join(os.tmpdir(), 'knowledge-ops-manual-'));
for (const file of ['Dockerfile', 'docker-compose.yml', 'deploy/api.yaml', '.github/workflows/ci.yml', 'Makefile']) {
  fs.mkdirSync(path.join(root5, path.dirname(file)), { recursive: true });
  fs.writeFileSync(path.join(root5, file), file === 'Makefile' ? 'deploy:\n\tdocker build -t app .\n' : 'x\n');
}
fs.mkdirSync(path.join(root5, '.aisdd', 'knowledges', 'manual'), { recursive: true });
fs.writeFileSync(path.join(root5, '.aisdd', 'knowledges', 'manual', 'faq.md'), `---
uuid: kb-manual-faq-ops-001
type: manual.faq
title: FAQ
source_files: ["docker-compose.yml"]
last_updated: 2026-10-21
status: active
---
# FAQ

### 🧠 本地起不来：Kafka 未启动
| 维度 | 内容 |
|------|------|
| 问题现象 | 下单超时 |
`);
const run5 = () => { const result = childProcess.spawnSync(process.execPath, [tool, 'validate', root5], { encoding: 'utf8' }); return { code: result.status, json: JSON.parse(result.stdout) }; };
const noOps = run5();
assert.equal(noOps.code, 2);
assert.equal(noOps.json.deployment.evidenceFiles, 4, 'Makefile 只是发布命令线索，不计入分母');
assert.deepEqual(noOps.json.deployment.byKind, { image: 1, compose: 1, k8s: 1, ci: 1 });
assert.equal(noOps.json.deployment.troubleshootingRequired, true, 'FAQ 已出现「🧠 经验沉淀」条目即触发的排障手册门禁');
assert.ok(noOps.json.errors.some((error) => error.includes('必产物缺失: manual/deployment.md') && !/Makefile/.test(error)));
assert.ok(noOps.json.errors.some((error) => error.includes('必产物缺失: manual/troubleshooting.md') && error.includes('FAQ 含「🧠 经验沉淀」条目')));
const deploymentDoc = (sources, status) => `---
uuid: kb-manual-deployment-topology-ops-001
type: manual.deployment.topology
title: 部署与运行拓扑
source_files: [${sources.map((item) => `"${item}"`).join(', ')}]
last_updated: 2026-10-21
status: ${status}
---
# 部署与运行拓扑
`;
fs.writeFileSync(path.join(root5, '.aisdd', 'knowledges', 'manual', 'deployment.md'), deploymentDoc(['Dockerfile'], 'active'));
const partial = run5();
assert.equal(partial.code, 2);
assert.equal(partial.json.deployment.uncoveredEvidenceFiles, 3);
assert.ok(partial.json.errors.some((error) => error.includes('部署证据覆盖缺口: 3 个') && error.includes('docker-compose.yml')));
assert.ok(partial.json.errors.some((error) => error.includes('status 不得为 active')));
fs.writeFileSync(path.join(root5, '.aisdd', 'knowledges', 'manual', 'deployment.md'), deploymentDoc(['Dockerfile', 'docker-compose.yml', 'deploy/api.yaml', '.github/workflows/ci.yml'], 'active'));
fs.writeFileSync(path.join(root5, '.aisdd', 'knowledges', 'manual', 'troubleshooting.md'), `---
uuid: kb-manual-troubleshooting-ops-001
type: manual.troubleshooting
title: 故障排查手册
source_files: ["docker-compose.yml"]
last_updated: 2026-10-21
status: active
---
# 故障排查手册

### T-001 本地起不来：Kafka 未启动
定位顺序与判定证据见 [FAQ](faq.md)
`);
const opsFixed = run5();
assert.equal(opsFixed.code, 0, opsFixed.json.errors.join('\n'));
assert.deepEqual(opsFixed.json.errors, []);
assert.equal(opsFixed.json.deployment.troubleshootingDocuments, 1);
fs.rmSync(root5, { recursive: true, force: true });
console.log('knowledge-engine tests passed');
