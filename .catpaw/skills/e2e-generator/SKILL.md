---
skillId: e2e-generator
name: 端到端测试用例生成
version: 1.0.0
description: 根据锁定的PRD(Gherkin场景)和技术设计(API契约),生成可执行的E2E测试脚本
trigger:
  - task-executor 完成后自动触发
  - 用户手动执行 e2e-generate
dependencies:
  - task-executor
  - prd-review
  - tech-design-review
output:
  - test/e2e/specs/feature_name.spec.ts
  - 更新后的 INDEX.md
tags: [e2e, testing, gherkin, playwright]
---

# 端到端测试用例生成 Skill

## 概述

端到端测试用例生成 Skill 负责根据锁定的 PRD(Gherkin 场景)和技术设计(API 契约),生成可执行的 E2E 测试脚本。它将业务验收标准转化为自动化测试,确保实现的功能符合需求预期。

## 核心原则

### 1. 业务驱动

测试用例直接映射 PRD 中的验收标准(Gherkin 场景):
- Given: 前置条件
- When: 用户行为
- Then: 预期结果

### 2. API 契约一致性

测试用例遵循技术设计中的 API 契约:
- URL、Method 与设计一致
- 请求参数、响应格式与设计一致

### 3. 可执行性

生成的测试脚本可直接执行:
- 使用 Playwright / Cypress 等主流测试框架
- 包含完整的环境配置和断言

## 执行流程

### 1. 读取 PRD 验收标准

从 `prd_final.lock.md` 中提取 Gherkin 场景:

```markdown
## 验收标准

### 场景 1: 正常退款流程

**Given** 用户已登录且订单状态为"已支付"
**When** 用户发起退款请求,金额为订单实付金额
**Then** 系统应返回退款成功,退款状态为"处理中"
**And** 用户收到退款通知

### 场景 2: 退款金额超限

**Given** 用户已登录且订单状态为"已支付"
**When** 用户发起退款请求,金额超过订单实付金额
**Then** 系统应返回错误"退款金额超过订单实付"
**And** 退款状态不变

### 场景 3: 订单不存在

**Given** 用户已登录
**When** 用户对不存在的订单发起退款请求
**Then** 系统应返回错误"订单不存在"
```

### 2. 读取技术设计 API 定义

从 `tech_design_final.lock.md` 中提取 API 契约:

```yaml
POST /api/v1/orders/{orderId}/refund
Request:
  orderId: string (path, required)
  amount: number (body, required)
  reason: string (body, optional)
  
Response:
  success: boolean
  data:
    refundId: string
    status: string
  error:
    code: string
    message: string
```

### 3. 检索历史测试模式

从 `knowledges/tech/tests/e2e_examples` 中检索历史测试模式:

```markdown
---
uuid: kb-tech-test-e2e-refund-001
type: tech.test.e2e
title: 退款功能E2E测试示例
framework: playwright
last_updated: 2026-04-18
---

## 测试模式

```typescript
test('正常退款流程', async ({ request }) => {
  // 1. 准备数据: 创建已支付订单
  const order = await createPaidOrder();
  
  // 2. 发起退款请求
  const response = await request.post(`/api/v1/orders/${order.id}/refund`, {
    data: { amount: order.amount }
  });
  
  // 3. 断言响应
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.success).toBe(true);
  expect(body.data.status).toBe('PROCESSING');
});
```
```

### 4. 生成测试文件

根据 Gherkin 场景生成 Playwright 测试脚本:

```typescript:test/e2e/specs/refund.spec.ts
import { test, expect, APIRequestContext } from '@playwright/test';

interface Order {
  id: string;
  amount: number;
  status: string;
}

interface RefundResponse {
  success: boolean;
  data?: {
    refundId: string;
    status: string;
  };
  error?: {
    code: string;
    message: string;
  };
}

/**
 * E2E Tests for Refund Feature
 * 
 * @requirement REQ-20260412143052012
 * @prd_ref prd_final.lock.md - 验收标准章节
 * @tech_ref tech_design_final.lock.md - 接口设计章节
 */

test.describe('退款功能 E2E 测试', () => {
  let apiContext: APIRequestContext;
  let authToken: string;

  test.beforeAll(async ({ playwright }) => {
    // 创建 API 上下文
    apiContext = await playwright.request.newContext({
      baseURL: process.env.API_BASE_URL || 'http://localhost:8080',
    });
    
    // 获取认证 Token
    const loginResponse = await apiContext.post('/api/v1/auth/login', {
      data: {
        phone: '13800138000',
        code: '123456'
      }
    });
    const loginBody = await loginResponse.json();
    authToken = loginBody.data.token;
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  /**
   * 场景 1: 正常退款流程
   * 
   * Given: 用户已登录且订单状态为"已支付"
   * When: 用户发起退款请求,金额为订单实付金额
   * Then: 系统应返回退款成功,退款状态为"处理中"
   */
  test('场景1_正常退款流程', async () => {
    // Given: 创建已支付订单
    const order = await createPaidOrder(apiContext, authToken, 100.00);
    expect(order.status).toBe('PAID');

    // When: 发起退款请求
    const response = await apiContext.post(`/api/v1/orders/${order.id}/refund`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      data: {
        amount: order.amount,
        reason: '测试退款'
      }
    });

    // Then: 断言响应
    expect(response.status()).toBe(200);
    const body: RefundResponse = await response.json();
    expect(body.success).toBe(true);
    expect(body.data?.status).toBe('PROCESSING');
    expect(body.data?.refundId).toBeDefined();
  });

  /**
   * 场景 2: 退款金额超限
   * 
   * Given: 用户已登录且订单状态为"已支付"
   * When: 用户发起退款请求,金额超过订单实付金额
   * Then: 系统应返回错误"退款金额超过订单实付"
   */
  test('场景2_退款金额超限', async () => {
    // Given: 创建已支付订单
    const order = await createPaidOrder(apiContext, authToken, 100.00);

    // When: 发起超额退款请求
    const response = await apiContext.post(`/api/v1/orders/${order.id}/refund`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      data: {
        amount: order.amount + 50.00, // 超过实付金额
        reason: '测试超额退款'
      }
    });

    // Then: 断言错误响应
    expect(response.status()).toBe(400);
    const body: RefundResponse = await response.json();
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe('REFUND_AMOUNT_EXCEEDED');
    expect(body.error?.message).toContain('退款金额超过订单实付');
  });

  /**
   * 场景 3: 订单不存在
   * 
   * Given: 用户已登录
   * When: 用户对不存在的订单发起退款请求
   * Then: 系统应返回错误"订单不存在"
   */
  test('场景3_订单不存在', async () => {
    // When: 对不存在的订单发起退款
    const response = await apiContext.post('/api/v1/orders/NONEXISTENT_ORDER/refund', {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      data: {
        amount: 100.00,
        reason: '测试不存在的订单'
      }
    });

    // Then: 断言错误响应
    expect(response.status()).toBe(404);
    const body: RefundResponse = await response.json();
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe('ORDER_NOT_FOUND');
    expect(body.error?.message).toContain('订单不存在');
  });

  /**
   * 场景 4: 未登录用户退款
   * 
   * Given: 用户未登录
   * When: 发起退款请求
   * Then: 系统应返回 401 未授权
   */
  test('场景4_未登录用户退款', async () => {
    const order = await createPaidOrder(apiContext, authToken, 100.00);

    // When: 不带 Token 发起退款
    const response = await apiContext.post(`/api/v1/orders/${order.id}/refund`, {
      data: {
        amount: 100.00,
        reason: '测试未授权'
      }
    });

    // Then: 断言未授权
    expect(response.status()).toBe(401);
  });

  /**
   * 场景 5: 重复退款(幂等性测试)
   * 
   * Given: 订单已退款成功
   * When: 再次发起退款请求
   * Then: 系统应返回错误"订单已退款"
   */
  test('场景5_重复退款', async () => {
    const order = await createPaidOrder(apiContext, authToken, 100.00);

    // 第一次退款
    const firstResponse = await apiContext.post(`/api/v1/orders/${order.id}/refund`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      data: {
        amount: order.amount,
        reason: '第一次退款'
      }
    });
    expect(firstResponse.status()).toBe(200);

    // 第二次退款(重复)
    const secondResponse = await apiContext.post(`/api/v1/orders/${order.id}/refund`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      data: {
        amount: order.amount,
        reason: '重复退款'
      }
    });

    // Then: 断言错误
    expect(secondResponse.status()).toBe(400);
    const body: RefundResponse = await secondResponse.json();
    expect(body.error?.code).toBe('REFUND_ALREADY_PROCESSED');
  });
});

/**
 * Helper: 创建已支付订单
 */
async function createPaidOrder(
  apiContext: APIRequestContext,
  authToken: string,
  amount: number
): Promise<Order> {
  // 创建订单
  const createResponse = await apiContext.post('/api/v1/orders', {
    headers: {
      'Authorization': `Bearer ${authToken}`
    },
    data: {
      items: [{ productId: 'PROD001', quantity: 1, price: amount }],
      addressId: 'ADDR001'
    }
  });
  
  const order = await createResponse.json();
  
  // 模拟支付成功(测试环境)
  await apiContext.post(`/api/v1/orders/${order.data.id}/pay`, {
    headers: {
      'Authorization': `Bearer ${authToken}`
    },
    data: {
      paymentMethod: 'MOCK'
    }
  });
  
  return order.data;
}
```

### 5. 生成测试配置

生成 Playwright 配置文件:

```typescript:playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e/specs',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  
  use: {
    baseURL: process.env.API_BASE_URL || 'http://localhost:8080',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8080',
    reuseExistingServer: !process.env.CI,
  },
});
```

### 6. 更新知识库索引

将生成的测试用例索引写入 `INDEX.md`:

```markdown
# 添加到 INDEX.md 的文档列表部分
| UUID | 类型 | 标题 | 路径 | 框架 | 场景数 | 需求引用 | 最后更新 |
|------|------|------|------|------|--------|----------|----------|
| kb-tech-test-e2e-refund-001 | tech.test.e2e | 退款功能E2E测试 | test/e2e/specs/refund.spec.ts | playwright | 5 | REQ-20260412143052012 | 2026-04-18 |
```

## Gherkin 到测试用例映射

| Gherkin 关键字 | 测试用例对应 |
|---------------|-------------|
| Given | `beforeAll` / 测试前置步骤 |
| When | 发起 API 请求 |
| Then | `expect` 断言 |
| And | 额外的断言或步骤 |

## 测试用例类型

### 1. 正向测试(Happy Path)

```typescript
test('正常退款流程', async () => {
  // 测试正常业务流程
});
```

### 2. 异常测试(Error Cases)

```typescript
test('退款金额超限', async () => {
  // 测试边界条件和异常场景
});
```

### 3. 权限测试(Authentication)

```typescript
test('未登录用户退款', async () => {
  // 测试权限控制
});
```

### 4. 幂等性测试(Idempotency)

```typescript
test('重复退款', async () => {
  // 测试接口幂等性
});
```

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 测试脚本 | `test/e2e/specs/feature_name.spec.ts` | Playwright 测试文件 |
| 测试配置 | `playwright.config.ts` | Playwright 配置文件 |
| 测试数据 | `test/e2e/fixtures/` | 测试数据文件 |
| 更新索引 | `.aisdd/knowledges/INDEX.md` | 添加测试用例索引 |

## 配置项

在 `.aisdd/config.md` 中可配置 E2E 测试参数:

```markdown
## E2E 测试配置
- **是否启用**: true
- **测试框架**: playwright / cypress
- **测试基础 URL**: http://localhost:8080
- **超时时间(ms)**: 30000
- **重试次数**: 2
```

## 跳过配置

如果项目不需要 E2E 测试,可在 `.aisdd/config.md` 中设置:

```yaml
pipeline:
  skip_skills:
    - e2e-generator
```

输出提示:
```
⚠️ 根据配置已跳过 E2E 测试生成。
```

## 注意事项

1. **环境依赖**: E2E 测试依赖完整的测试环境(数据库、服务)
2. **数据隔离**: 测试之间应相互独立,避免数据污染
3. **幂等性**: 测试应可重复执行,不依赖执行顺序
4. **清理数据**: 测试后应清理创建的测试数据
5. **超时处理**: 合理设置超时时间,避免误判

## 相关 Skill

- **前置 Skill**: 
  - [task-executor](../task-executor/SKILL.md) - 功能实现完成
  - [prd-review](../prd-review/SKILL.md) - 提供验收标准
  - [tech-design-review](../tech-design-review/SKILL.md) - 提供 API 契约
- **后续 Skill**: 
  - [delivery-and-archive](../delivery-and-archive/SKILL.md) - 交付与归档
