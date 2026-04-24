---
uuid: e2e-{timestamp}-{random}
type: e2e.testcase
feature: {功能模块名称，如 refund / order-create}
version: 1.0.0
generated_at: {YYYY-MM-DD HH:mm:ss}
generated_by: e2e-generator
sources:
  prd_ref: {prd_final.lock.md 路径}
  api_contract_ref: {contracts/api-contract.yaml 路径}
  tech_design_ref: {tech-design.md 路径}
git_commit: {生成时的 git commit hash}
language: {java | python | curl}  # 根据项目主语言选择执行方式
coverage_tool: {jacoco | coverage.py | none}
---

# E2E 测试用例：{功能模块名称}

> 📋 **来源**：由 `e2e-generator` 自动生成
> 🔗 **PRD 引用**：`{prd_final.lock.md}`
> 🔗 **API 契约引用**：`{contracts/api-contract.yaml}`
> ⚠️ 本文件由 `e2e-generator` 生成，需经 `e2e-executor` 执行。禁止手动修改 `sources` 和 `git_commit` 字段。

---

## 一、用例概览

| 字段 | 值 |
|------|-----|
| **功能模块** | {功能模块名称} |
| **测试类型** | API 接口测试 / RPC 接口测试 |
| **总用例数** | {N} |
| **正向用例** | {N} |
| **异常用例** | {N} |
| **权限用例** | {N} |
| **幂等性用例** | {N} |

---

## 二、测试环境

```yaml
base_url: ${E2E_BASE_URL:-http://localhost:8080}
auth:
  type: bearer                    # bearer | basic | api-key | none
  token_endpoint: /api/v1/auth/login
  credentials:
    username: ${E2E_TEST_USER}
    password: ${E2E_TEST_PASSWORD}
timeout_ms: 30000
retry: 2
```

---

## 三、前置条件（Setup）

```yaml
setup:
  - name: 获取认证 Token
    type: http
    method: POST
    path: /api/v1/auth/login
    body:
      username: "${E2E_TEST_USER}"
      password: "${E2E_TEST_PASSWORD}"
    extract:
      auth_token: "$.data.token"

  - name: {其他前置数据准备步骤}
    type: http | sql | script
    # ...
```

---

## 四、测试用例列表

### TC-001：{正向场景名称}

> **Gherkin 来源**：`{prd_final.lock.md}` - 场景 {N}
> **对应接口**：`{HTTP Method} {path}` | `EP-{NNN}`

```yaml
id: TC-001
name: {正向场景名称}
type: happy_path
priority: P0
api:
  method: POST              # GET | POST | PUT | DELETE | PATCH
  path: /api/v1/{resource}/{id}/action
  operationId: ep001-xxx    # 对应 api-contract.yaml 中的 operationId
  protocol: http            # http | rpc | grpc

given:
  description: {前置条件描述，如"用户已登录且资源状态为X"}
  setup:
    - use: auth_token       # 复用 setup 中提取的变量
    - create:
        resource: {资源名}
        data:
          field1: value1
          field2: value2
        extract:
          resource_id: "$.data.id"

when:
  description: {操作描述，如"用户发起请求"}
  request:
    headers:
      Authorization: "Bearer ${auth_token}"
      Content-Type: application/json
    path_params:
      id: "${resource_id}"
    body:
      field1: value1
      field2: value2

then:
  description: {预期结果描述}
  assertions:
    - path: "$.success"
      op: eq
      value: true
    - path: "$.data.status"
      op: eq
      value: "PROCESSING"
    - path: "$.data.id"
      op: not_null
  http_status: 200
```

---

### TC-002：{异常场景名称}

> **Gherkin 来源**：`{prd_final.lock.md}` - 场景 {N}
> **对应接口**：`{HTTP Method} {path}` | `EP-{NNN}`

```yaml
id: TC-002
name: {异常场景名称}
type: error_case
priority: P1
api:
  method: POST
  path: /api/v1/{resource}/{id}/action
  operationId: ep001-xxx
  protocol: http

given:
  description: {前置条件}
  setup:
    - use: auth_token

when:
  description: {异常操作描述，如"传入非法参数"}
  request:
    headers:
      Authorization: "Bearer ${auth_token}"
    path_params:
      id: "${resource_id}"
    body:
      field1: {非法值}

then:
  description: {预期错误响应}
  assertions:
    - path: "$.success"
      op: eq
      value: false
    - path: "$.error.code"
      op: eq
      value: "{ERROR_CODE}"
    - path: "$.error.message"
      op: contains
      value: "{错误消息关键字}"
  http_status: 400
```

---

### TC-003：{权限校验场景}

```yaml
id: TC-003
name: 未认证用户访问
type: auth
priority: P0
api:
  method: POST
  path: /api/v1/{resource}/{id}/action
  operationId: ep001-xxx
  protocol: http

given:
  description: 用户未登录

when:
  description: 不携带 Token 发起请求
  request:
    headers: {}             # 不带认证头
    body:
      field1: value1

then:
  assertions:
    - path: "$.code"
      op: eq
      value: "UNAUTHORIZED"
  http_status: 401
```

---

### TC-004：{幂等性场景}

```yaml
id: TC-004
name: 重复提交幂等性
type: idempotency
priority: P1
api:
  method: POST
  path: /api/v1/{resource}/{id}/action
  operationId: ep001-xxx
  protocol: http

given:
  description: 已成功执行一次操作
  setup:
    - use: auth_token
    - exec_once:            # 先执行一次，使资源进入目标状态
        method: POST
        path: /api/v1/{resource}/{id}/action
        body:
          field1: value1

when:
  description: 再次提交相同请求
  request:
    headers:
      Authorization: "Bearer ${auth_token}"
    body:
      field1: value1

then:
  description: 返回幂等错误或相同成功结果
  assertions:
    - path: "$.error.code"
      op: eq
      value: "{ALREADY_PROCESSED_CODE}"
  http_status: 400
```

---

## 五、RPC 用例（如有）

### RPC-001：{RPC 接口场景名称}

> **适用**：仅当系统存在 RPC 接口时生成此章节

```yaml
id: RPC-001
name: {RPC 场景名称}
type: happy_path
priority: P0
api:
  protocol: rpc             # rpc | grpc
  service: {ServiceName}
  method: {MethodName}
  endpoint: ${RPC_ENDPOINT:-localhost:9090}

given:
  description: {前置条件}

when:
  description: {RPC 调用描述}
  request:
    metadata:
      Authorization: "Bearer ${auth_token}"
    params:
      field1: value1

then:
  assertions:
    - path: "$.code"
      op: eq
      value: 0
    - path: "$.data"
      op: not_null
```

---

## 六、数据清理（Teardown）

```yaml
teardown:
  - name: 清理测试数据
    type: http | sql | script
    description: {清理步骤描述}
    # 示例 - HTTP 删除
    method: DELETE
    path: /api/v1/{resource}/${resource_id}
    headers:
      Authorization: "Bearer ${auth_token}"
  
  - name: 重置测试状态
    type: sql
    query: "UPDATE {table} SET status = 'INIT' WHERE id = '${resource_id}'"
```

---

## 七、用例与需求追溯

| 用例 ID | 用例名称 | Gherkin 场景 | PRD 需求 | API operationId |
|---------|---------|-------------|---------|----------------|
| TC-001 | {名称} | 场景 {N} | FR-{NNN} | ep{NNN}-{slug} |
| TC-002 | {名称} | 场景 {N} | FR-{NNN} | ep{NNN}-{slug} |
| TC-003 | {名称} | 场景 {N} | FR-{NNN} | ep{NNN}-{slug} |
| TC-004 | {名称} | 场景 {N} | FR-{NNN} | ep{NNN}-{slug} |
| RPC-001 | {名称} | 场景 {N} | FR-{NNN} | {ServiceName}.{MethodName} |
