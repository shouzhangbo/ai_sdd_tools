'use strict';
const assert = require('assert');
const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tool = path.resolve(__dirname, 'implementation-map-check.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'implementation-map-'));
const map = path.join(root, '.aisdd', 'workspaces', 'session-demo', 'implementation-map.md');
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.mkdirSync(path.dirname(map), { recursive: true });
fs.writeFileSync(path.join(root, 'src', 'RefundService.java'), 'class RefundService {}\n');
const valid = `---
schema_version: 1
status: implementation_ready
tech_design: .aisdd/workspaces/session-demo/tech_design_final.lock.md
generated_at: 2026-10-29
---
# Implementation map

## IM-REFUND-001: Create refund
### Traceability
- FR-001
- EP-001
### Code targets
| Action | Path | Symbol | Reason |
|---|---|---|---|
| MODIFY | src/RefundService.java | RefundService#create | Add request rule |
### Implementation sketch
\`\`\`java
void create() { }
\`\`\`
### Control flow and rules
\`\`\`text
validate request, then persist exactly once
\`\`\`
### Tests
- reject invalid request
### Evidence
- \`src/RefundService.java\`
### Blockers
- none
`;
fs.writeFileSync(map, valid);
const run = () => childProcess.spawnSync(process.execPath, [tool, root, '--map', path.relative(root, map)], { encoding: 'utf8' });
let result = run();
assert.equal(result.status, 0, result.stderr);
assert.equal(JSON.parse(result.stdout).valid, true);
fs.writeFileSync(map, valid.replace('- none', '- 待确认下游协议'));
result = run();
assert.equal(result.status, 2);
assert.match(result.stdout, /unresolved marker/);
fs.rmSync(root, { recursive: true, force: true });
console.log('implementation-map-check tests passed');
