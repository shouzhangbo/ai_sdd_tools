---
skillId: ui-designer
name: UI 设计生成
version: 1.0.0
description: >
  基于 PRD 生成完整的 UI 设计文档和 HTML 原型。支持版本管理，生成页面布局图、交互流程图、
  事件处理图，输出统一的视觉设计规范和可交互的 HTML 原型文件。
  核心能力：页面结构定义 → 布局设计 → 交互设计 → 视觉规范 → HTML 原型生成 → 版本管理。
trigger:
  - prd-review 评审通过后自动触发
  - 用户手动执行 ui-designer
  - 用户输入 PRD 文档或自然语言描述
input:
  - .aisdd/workspaces/session_xxx/prd_final.lock.md（已锁定的 PRD，标准流程）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review.json（评审报告，可选）
  - 用户直接输入的 PRD 文档或自然语言需求（直接输入模式）
output:
  - .aisdd/workspaces/session_xxx/ui_design/v{N}/ui_design.md（UI 设计文档）
  - .aisdd/workspaces/session_xxx/ui_design/v{N}/html/（HTML 原型文件目录）
  - .aisdd/workspaces/session_xxx/ui_design/v{N}/assets/（静态资源目录，含 SVG 图表）
  - .aisdd/workspaces/session_xxx/ui_design/ui_design.lock.md（当前锁定版本）
tags: [ui-designer, ui, design, prototype, html, interaction, version-control]
---

# UI 设计生成 Skill

## 概述

UI 设计生成 Skill 是 SDD/TDD 流程中的**界面设计节点**。它接收已通过评审的 PRD，生成完整的 UI 设计文档和可交互的 HTML 原型。

### 核心设计流程

```mermaid
flowchart LR
    A[PRD 需求] --> B[页面结构分析]
    B --> C[布局设计]
    C --> D[交互设计]
    D --> E[视觉规范]
    E --> F[HTML 原型]
    F --> G[版本锁定]
```

### 输出物规范

| 输出物 | 格式 | 位置 | 说明 |
|--------|------|------|------|
| UI 设计文档 | Markdown | `ui_design/v{N}/ui_design.md` | 完整的设计规范文档 |
| 页面原型 | HTML | `ui_design/v{N}/html/` | 可交互的静态页面 |
| 设计图表 | SVG/Mermaid | `ui_design/v{N}/assets/` | 布局图、流程图、交互图 |
| 版本锁定 | Markdown | `ui_design/ui_design.lock.md` | 当前生效版本标记 |

---

## 整体流程

```mermaid
flowchart TD
    Start(["开始"]) --> InputType{"输入类型判断"}
    
    InputType -- "已锁定 PRD" --> Phase0["Phase 0: 需求解析<br/>提取功能点和页面需求"]
    InputType -- "PRD 初稿/自然语言" --> ReqClarify["Phase -1: 需求澄清"]
    
    ReqClarify --> Phase0
    Phase0 --> Phase1["Phase 1: 页面结构定义<br/>识别所有页面和组件"]
    Phase1 --> Phase2["Phase 2: 布局设计<br/>生成页面布局图"]
    Phase2 --> Phase3["Phase 3: 交互设计<br/>定义事件和状态流转"]
    Phase3 --> Phase4["Phase 4: 视觉规范<br/>定义主题色和设计系统"]
    Phase4 --> Phase5["Phase 5: HTML 原型生成<br/>生成可交互页面"]
    Phase5 --> Phase6["Phase 6: 质量门禁<br/>设计完整性检查"]
    Phase6 --> Check{"通过?"}
    
    Check -- 否，循环 < 3次 --> Fix["修正设计"] --> Phase2
    Check -- 否，循环 >= 3次 --> Escalate["人工介入"]
    Check -- 是 --> Version["生成版本"] --> Output["输出文档和原型"]
    Output --> Lock["锁定版本"]
```

---

## 版本管理规范

### 版本号规则

采用语义化版本控制（Semantic Versioning）：

```
v{主版本}.{次版本}.{修订版本}
```

| 版本类型 | 说明 | 示例 |
|----------|------|------|
| 主版本 | 重大设计变更、页面重构 | v1.0.0 → v2.0.0 |
| 次版本 | 新增页面、功能模块 | v1.0.0 → v1.1.0 |
| 修订版本 | 样式调整、bug 修复 | v1.0.0 → v1.0.1 |

### 版本目录结构

```
ui_design/
├── ui_design.lock.md          # 当前锁定版本
├── v1.0.0/                     # v1.0.0 版本
│   ├── ui_design.md           # 设计文档
│   ├── html/                  # HTML 原型
│   │   ├── index.html
│   │   ├── login.html
│   │   └── dashboard.html
│   └── assets/                # 静态资源
│       ├── layouts/           # 布局 SVG
│       ├── flows/             # 流程图
│       └── icons/             # 图标
├── v1.1.0/                     # v1.1.0 版本（新增页面）
│   └── ...
└── CHANGELOG.md               # 版本变更日志
```

### 版本锁定文件格式

```markdown
---
version: "v1.1.0"
locked_at: "2024-01-15T10:30:00Z"
locked_by: "ui-designer"
prd_ref: "prd_final.lock.md"
---

# UI 设计版本锁定

## 当前版本: v1.1.0

### 包含页面
- [x] 登录页 (login.html)
- [x] 首页/仪表盘 (index.html)
- [x] 用户管理 (users.html)
- [x] 设置页 (settings.html) ← v1.1.0 新增

### 变更摘要
- v1.1.0: 新增设置页，优化导航栏样式
- v1.0.0: 初始版本，包含核心页面
```

---

## Phase 1: 页面结构定义

### 输入
- PRD 文档中的功能点列表
- 业务流程图
- 用户角色定义

### 输出
- 页面清单（Page Inventory）
- 页面层级结构图
- 组件清单

### 页面结构分析模板

```markdown
## 页面清单

| 页面 ID | 页面名称 | 页面类型 | 优先级 | 关联功能点 |
|---------|----------|----------|--------|------------|
| P001 | 登录页 | 入口页 | P0 | F-001, F-002 |
| P002 | 首页/仪表盘 | 核心页 | P0 | F-003, F-004 |
| P003 | 用户管理 | 列表页 | P1 | F-005 |
| P004 | 用户详情 | 详情页 | P1 | F-006 |
```

### 页面层级图（Mermaid）

```mermaid
graph TD
    A[登录页] --> B[首页/仪表盘]
    B --> C[用户管理]
    B --> D[内容管理]
    B --> E[系统设置]
    C --> C1[用户列表]
    C --> C2[用户详情]
    C --> C3[用户编辑]
    D --> D1[内容列表]
    D --> D2[内容编辑]
```

---

## Phase 2: 布局设计

### 布局类型定义

| 布局类型 | 适用场景 | 结构描述 |
|----------|----------|----------|
| Landing | 登录/注册页 | 居中卡片式，品牌展示 |
| Dashboard | 首页/仪表盘 | 侧边栏 + 顶部栏 + 内容区 |
| List | 列表页 | 筛选区 + 表格/卡片列表 + 分页 |
| Detail | 详情页 | 返回导航 + 信息卡片 + 操作区 |
| Form | 编辑页 | 分步指示器 + 表单区 + 操作按钮 |
| Split | 对比/双栏页 | 左右分栏，可拖拽调整 |

### 页面布局图规范

每个页面必须包含：
1. **线框图（Wireframe）**：使用 ASCII 或 SVG 表示布局结构
2. **区域标注**：标注各区域的名称和尺寸比例
3. **响应式断点**：标注不同屏幕尺寸下的布局变化

### 布局图示例（Dashboard 布局）

```markdown
## 页面布局: Dashboard

### 桌面端布局 (≥1280px)

```
+--------------------------------------------------+
|  Logo    |  搜索栏          |  通知  用户头像    |  ← Header (64px)
+----------+------------------+--------------------+
|          |                                       |
|  导航菜单 |          内容区域                     |
|  (240px) |          (弹性宽度)                   |
|          |                                       |
|  - 首页   +---------------------------------------+
|  - 用户   |  面包屑导航                           |
|  - 内容   +---------------------------------------+
|  - 设置   |                                       |
|          |  页面标题                             |
|          |                                       |
|          |  +--------------+  +--------------+  |
|          |  |   统计卡片    |  |   统计卡片    |  |
|          |  +--------------+  +--------------+  |
|          |                                       |
|          |  +---------------------------------+  |
|          |  |         数据表格/图表            |  |
|          |  +---------------------------------+  |
|          |                                       |
+----------+---------------------------------------+
```

### 响应式规则

| 断点 | 布局变化 |
|------|----------|
| ≥1280px | 完整侧边栏 |
| 768px-1279px | 侧边栏收缩为图标 |
| <768px | 侧边栏变为底部导航 |
```

### 布局 SVG 生成规范

使用统一的设计系统生成布局 SVG：

```svg
<svg viewBox="0 0 1200 800" xmlns="http://www.w3.org/2000/svg">
  <!-- 背景 -->
  <rect width="1200" height="800" fill="#f5f5f5"/>
  
  <!-- 侧边栏 -->
  <rect x="0" y="0" width="240" height="800" fill="#1a1a2e"/>
  <text x="120" y="40" text-anchor="middle" fill="#fff" font-size="18">导航</text>
  
  <!-- 顶部栏 -->
  <rect x="240" y="0" width="960" height="64" fill="#fff"/>
  <rect x="240" y="64" width="960" height="1" fill="#e0e0e0"/>
  
  <!-- 内容区示例 -->
  <rect x="260" y="84" width="400" height="200" rx="8" fill="#fff" stroke="#e0e0e0"/>
  <rect x="680" y="84" width="400" height="200" rx="8" fill="#fff" stroke="#e0e0e0"/>
  
  <!-- 尺寸标注 -->
  <text x="120" y="400" text-anchor="middle" fill="#666" font-size="12">240px</text>
  <text x="720" y="40" text-anchor="middle" fill="#666" font-size="12">Header: 64px</text>
</svg>
```

---

## Phase 3: 交互设计

### 交互事件清单

每个页面必须定义以下事件类型：

| 事件类型 | 触发方式 | 示例 |
|----------|----------|------|
| 点击 (Click) | 鼠标左键/触摸 | 按钮点击、链接跳转 |
| 双击 (Double Click) | 鼠标左键双击 | 进入编辑模式 |
| 右键 (Context Menu) | 鼠标右键 | 显示上下文菜单 |
| 悬停 (Hover) | 鼠标移入 | 显示提示信息 |
| 聚焦 (Focus) | Tab 键/点击输入框 | 高亮输入框 |
| 失焦 (Blur) | 离开输入框 | 表单验证 |
| 键盘 (Keyboard) | 按键 | Enter 提交、Esc 关闭 |
| 滚动 (Scroll) | 滚轮/触摸滑动 | 懒加载、无限滚动 |
| 拖拽 (Drag) | 按住拖动 | 排序、调整大小 |
| 缩放 (Pinch/Zoom) | 双指捏合 | 图片缩放 |

### 页面交互矩阵

```markdown
## 页面交互矩阵: 用户管理页

| 元素 | 点击 | 双击 | 右键 | 悬停 | 键盘 | 其他 |
|------|------|------|------|------|------|------|
| 用户行 | 选中 | 编辑 | 上下文菜单 | 显示预览 | ↑↓导航 | - |
| 新建按钮 | 打开弹窗 | - | - | 高亮 | Enter | - |
| 搜索框 | 聚焦 | - | - | - | 输入、Enter | 防抖搜索 |
| 分页器 | 切换页码 | - | - | 高亮 | ←→ | - |
| 排序表头 | 排序 | - | - | 显示方向 | - | - |
```

### 状态流转图（Mermaid）

```mermaid
stateDiagram-v2
    [*] --> 初始状态
    初始状态 --> 加载中: 页面加载
    加载中 --> 空状态: 无数据
    加载中 --> 列表展示: 有数据
    
    列表展示 --> 选中状态: 点击行
    选中状态 --> 列表展示: 取消选择
    选中状态 --> 编辑状态: 双击/编辑按钮
    
    编辑状态 --> 列表展示: 保存成功
    编辑状态 --> 错误状态: 保存失败
    错误状态 --> 编辑状态: 重试
    
    列表展示 --> 筛选状态: 输入筛选条件
    筛选状态 --> 加载中: 确认筛选
    
    列表展示 --> 新建弹窗: 点击新建
    新建弹窗 --> 列表展示: 关闭/保存
```

### 页面间跳转流程

```mermaid
flowchart TD
    A[登录页] -->|登录成功| B[首页]
    A -->|忘记密码| C[密码重置页]
    C -->|重置成功| A

    B -->|点击用户管理| D[用户列表]
    B -->|点击设置| E[设置页]

    D -->|点击用户| F[用户详情]
    D -->|点击新建| G[新建用户弹窗]
    F -->|点击编辑| H[编辑用户页]

    G -.->|保存成功| D
    H -.->|保存成功| F
```

---

### 前后端交互设计规范

每个涉及数据操作的页面必须定义完整的前后端交互规范。

#### 接口定义模板

| 接口名称 | 请求方法 | 接口路径 | 输入参数 | 输出数据 | 影响模块 |
|----------|----------|----------|----------|----------|----------|
| `getUserList` | GET | `/api/users` | `{ page, pageSize, keyword }` | `{ total, list: User[] }` | 用户表格、分页器 |
| `createUser` | POST | `/api/users` | `{ name, email, role }` | `{ id, ...User }` | 用户列表、统计卡片 |
| `updateUser` | PUT | `/api/users/:id` | `{ id, name, email, role }` | `{ ...User }` | 用户详情、列表项 |
| `deleteUser` | DELETE | `/api/users/:id` | `{ id }` | `{ success }` | 用户列表、统计卡片 |
| `getUserDetail` | GET | `/api/users/:id` | `{ id }` | `{ ...User }` | 用户详情面板 |

#### 数据状态定义

每个数据驱动的组件必须包含以下状态：

| 状态 | 标识 | 说明 | UI 展示 |
|------|------|------|---------|
| 初始状态 | `idle` | 未发起请求 | 占位符或空状态 |
| 加载中 | `loading` | 请求已发起，等待响应 | 加载动画/骨架屏 |
| 数据就绪 | `success` | 数据成功返回 | 数据渲染 |
| 空数据 | `empty` | 请求成功但无数据 | 空状态提示 |
| 加载失败 | `error` | 请求失败 | 错误提示 + 重试 |

#### 状态流转图

```mermaid
stateDiagram-v2
    [*] --> 初始状态
    初始状态 --> 加载中: 发起请求

    加载中 --> 数据就绪: 请求成功且有数据
    加载中 --> 空数据: 请求成功但无数据
    加载中 --> 加载失败: 请求失败

    数据就绪 --> 加载中: 刷新/分页/筛选
    空数据 --> 加载中: 刷新/重试
    加载失败 --> 加载中: 重试

    数据就绪 --> [*]: 页面卸载
    空数据 --> [*]: 页面卸载
    加载失败 --> [*]: 页面卸载
```

#### 加载状态 UI 规范

**1. 全屏加载（首次加载）**
- 使用场景：页面首次进入，需要加载核心数据
- UI 展示：中央显示加载动画 + 提示文字
- 遮罩：半透明遮罩覆盖内容区，阻止用户操作
- 超时处理：超过 10 秒显示"加载较慢"提示，提供刷新按钮

**2. 局部加载（刷新/筛选/分页）**
- 使用场景：表格刷新、筛选条件变化、分页切换
- UI 展示：表格顶部显示进度条或行内骨架屏
- 遮罩：无遮罩，用户可继续浏览当前数据
- 取消机制：提供取消按钮，中断正在进行的请求

**3. 按钮加载（提交操作）**
- 使用场景：表单提交、保存操作、删除确认
- UI 展示：按钮内显示加载动画，文字变为"保存中..."
- 状态：按钮禁用，防止重复提交
- 完成反馈：操作成功后显示成功图标 1 秒后恢复

#### 加载动画规范

| 类型 | 使用场景 | 尺寸 | 颜色 |
|------|----------|------|------|
| 转圈动画（Spinner） | 按钮、小区域加载 | 16-24px | Primary-500 |
| 骨架屏（Skeleton） | 列表、卡片、表格 | 100% 宽度 | Gray-200 |
| 进度条（Progress） | 文件上传、大数据加载 | 100% 宽度 | Primary-500 |
| 脉冲点（Dots） | 消息发送、实时更新 | 40-60px | Primary-500 |

**转圈动画 CSS 示例：**
```css
@keyframes spin {
  to { transform: rotate(360deg); }
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--primary-100);
  border-top-color: var(--primary-500);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
```

#### 数据渲染规范

**1. 列表/表格渲染**
- 首次加载：显示骨架屏，每行 3-5 列，共 5-8 行
- 数据更新：使用虚拟滚动处理大量数据（>100 条）
- 空状态：显示空状态插图 + 提示文字 + 新建按钮（如有权限）

**2. 详情页渲染**
- 首次加载：显示骨架屏，按信息区块分组
- 渐进加载：优先加载核心信息，次级信息延迟加载
- 错误处理：核心信息加载失败时显示全屏错误页

**3. 表单渲染**
- 编辑模式：先加载表单骨架，数据返回后填充值
- 默认值：显示占位符（Placeholder），数据返回后替换
- 脏检测：用户修改后标记为 dirty，离开前提示保存

#### 错误处理 UI 规范

**⚠️ 禁止使用浏览器原生 `alert()` / `confirm()` / `prompt()` 弹窗**

**统一使用 Modal 模态框组件替代，详见「Modal 弹窗组件」章节**

| 错误类型 | 严重程度 | UI 组件 | 替代方案 |
|----------|----------|---------|----------|
| 操作成功 | 成功 | Toast 轻提示 | Toast.success() - 3 秒后自动消失 |
| 轻微错误 | 警告 | Toast 轻提示 | Toast.warning() - 5 秒后自动消失 |
| 提醒通知 | 信息 | **Alert 模态框** | `modal.alert()` - 长方形设计，支持多行提示语 |
| 操作确认 | 确认 | **Confirm 模态框** | `modal.confirm()` - 替代 `confirm()` |
| 操作失败 | 错误 | **Modal 弹窗** | `modal.error()` 或 `modal.open()` - 需用户确认关闭 |
| 权限不足 | 严重 | **Permission 模态框** | `modal.permission()` - 引导申请权限 |
| 系统错误 | 严重 | 全屏错误页 | 带刷新按钮的错误状态页 |
| 网络错误 | 严重 | 顶部横幅 + 重试按钮 | 手动关闭 |

**Toast 轻提示规范：**
```
位置：页面右上角（桌面端）/ 顶部居中（移动端）
最大数量：同时最多显示 3 个，新消息顶掉最旧的
动画：从右侧滑入，停留指定时间后滑出
类型样式：
  - 成功：绿色边框 + 勾选图标
  - 警告：橙色边框 + 感叹号图标
  - 错误：红色边框 + 叉号图标
  - 信息：蓝色边框 + 信息图标
```

**Alert 提醒模态框规范（替代 `alert()`）：**
```
使用场景：需要用户知晓的提醒、操作结果通知
形状：长方形（max-width: 480px）
结构：
  - 左侧色条：类型标识（蓝/绿/橙/红）
  - 标题栏：图标 + 标题 + 关闭按钮
  - 内容区：主提示语 + 辅助说明（支持多行）
  - 详情区：可折叠的详细信息（可选）
  - 底部按钮："知道了" 或其他操作按钮
特点：
  - 支持多行提示语和格式化文本
  - 可包含链接和操作按钮
  - 按 ESC 或点击遮罩可关闭
```

**权限不足处理规范：**
```
使用场景：403 无权限访问时
组件：Permission 模态框
内容：
  - 明确告知用户缺少的权限名称
  - 展示权限申请流程（步骤图示）
  - 显示审批人信息
  - 提供「申请权限」和「返回」按钮
后续：
  - 点击申请后跳转至权限系统或调用申请接口
  - 申请成功后显示 Toast 提示
```

**错误状态页规范（全屏）：**
```
使用场景：页面核心数据加载失败
结构：
  - 插图：错误状态插图（404/500/网络错误）
  - 标题："页面加载失败"
  - 描述：简短说明原因 + 建议操作
  - 操作：刷新按钮、返回首页、联系客服
  - 错误详情：折叠显示完整错误信息（开发模式）
```

#### 网络异常处理

| 场景 | 用户感知 | 自动处理 | 用户操作 |
|------|----------|----------|----------|
| 请求超时 | Toast：请求超时，正在重试 | 自动重试 2 次 | 手动重试按钮 |
| 网络断开 | 顶部横幅：网络连接已断开 | 监听网络恢复 | 检查网络后刷新 |
| 服务器错误 | Modal：服务暂时不可用 | 记录错误日志 | 稍后重试或联系客服 |
| 权限不足 | Modal：暂无操作权限 | 无 | 申请权限或联系管理员 |
| 数据冲突 | Modal：数据已被修改 | 无 | 刷新查看最新数据 |

#### 乐观更新与回滚

对于即时反馈场景，采用乐观更新策略：

```
1. 用户点击删除 → 立即从 UI 移除该项
2. 同时发起删除请求
3. 请求成功 → 显示 Toast "删除成功"
4. 请求失败 → 恢复该项 + 显示错误提示
```

适用场景：点赞、收藏、删除、状态切换
不适用场景：创建、支付、重要数据修改

---

## Phase 4: 视觉规范

### 设计系统定义

每个项目必须定义统一的设计系统：

```markdown
## 设计系统: {项目名称}

### 色彩系统

#### 主色调（Primary）
| 色阶 | 色值 | 使用场景 |
|------|------|----------|
| Primary-50 | #E3F2FD | 最浅背景 |
| Primary-100 | #BBDEFB | 浅色背景 |
| Primary-500 | #2196F3 | 主按钮、链接 |
| Primary-600 | #1E88E5 | 悬停状态 |
| Primary-700 | #1976D2 | 激活状态 |
| Primary-900 | #0D47A1 | 深色文字 |

#### 中性色（Neutral）
| 色阶 | 色值 | 使用场景 |
|------|------|----------|
| Gray-50 | #FAFAFA | 页面背景 |
| Gray-100 | #F5F5F5 | 卡片背景 |
| Gray-200 | #EEEEEE | 分割线 |
| Gray-400 | #BDBDBD | 禁用文字 |
| Gray-600 | #757575 | 次要文字 |
| Gray-900 | #212121 | 主要文字 |

#### 功能色（Functional）
| 颜色 | 色值 | 使用场景 |
|------|------|----------|
| Success | #4CAF50 | 成功状态 |
| Warning | #FF9800 | 警告状态 |
| Error | #F44336 | 错误状态 |
| Info | #2196F3 | 信息提示 |

### 字体系统

| 样式 | 字号 | 字重 | 行高 | 用途 |
|------|------|------|------|------|
| Display | 32px | 600 | 1.25 | 页面标题 |
| Heading | 24px | 600 | 1.3 | 区块标题 |
| Title | 18px | 500 | 1.4 | 卡片标题 |
| Body | 14px | 400 | 1.5 | 正文内容 |
| Caption | 12px | 400 | 1.5 | 辅助说明 |

### 间距系统

基于 8px 网格系统：

| Token | 数值 | 用途 |
|-------|------|------|
| space-1 | 4px | 紧凑间距 |
| space-2 | 8px | 默认间距 |
| space-3 | 12px | 中等间距 |
| space-4 | 16px | 卡片内边距 |
| space-6 | 24px | 区块间距 |
| space-8 | 32px | 大区块间距 |

### 圆角系统

| Token | 数值 | 用途 |
|-------|------|------|
| radius-sm | 4px | 按钮、输入框 |
| radius-md | 8px | 卡片 |
| radius-lg | 12px | 弹窗 |
| radius-full | 9999px | 标签、头像 |
```

### 组件规范

#### 按钮（Button）

| 类型 | 背景色 | 文字色 | 高度 | 内边距 | 圆角 |
|------|--------|--------|------|--------|------|
| Primary | Primary-500 | #fff | 36px | 0 16px | 4px |
| Secondary | Gray-100 | Gray-900 | 36px | 0 16px | 4px |
| Text | transparent | Primary-500 | 36px | 0 8px | 4px |
| Danger | Error | #fff | 36px | 0 16px | 4px |

状态样式：
- Hover: 背景色变深（Primary-600）
- Active: 背景色更深（Primary-700）
- Disabled: 背景色 Gray-200，文字 Gray-400
- Loading: 显示加载动画，禁用点击

#### 输入框（Input）

| 状态 | 边框色 | 背景色 | 阴影 |
|------|--------|--------|------|
| Default | Gray-200 | #fff | none |
| Hover | Gray-400 | #fff | none |
| Focus | Primary-500 | #fff | 0 0 0 3px Primary-100 |
| Error | Error | #fff | 0 0 0 3px Error-50 |
| Disabled | Gray-200 | Gray-50 | none |

#### 卡片（Card）

```
背景: #fff
边框: 1px solid Gray-200
圆角: 8px
阴影: 0 1px 3px rgba(0,0,0,0.1)
内边距: 16px
```

悬停状态（可点击卡片）：
```
阴影: 0 4px 12px rgba(0,0,0,0.15)
变换: translateY(-2px)
过渡: all 0.2s ease
```

---

#### 加载状态组件（Loading）

**1. 转圈加载器（Spinner）**

| 尺寸 | 直径 | 使用场景 |
|------|------|----------|
| Small | 16px | 按钮内、小图标 |
| Medium | 24px | 卡片、表单区域 |
| Large | 40px | 全屏加载、大区域 |

```css
.spinner {
  display: inline-block;
  width: 24px;
  height: 24px;
  border: 2px solid var(--primary-100);
  border-top-color: var(--primary-500);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

**2. 骨架屏（Skeleton）**

```
背景: linear-gradient(90deg, var(--gray-100) 25%, var(--gray-50) 50%, var(--gray-100) 75%)
背景尺寸: 200% 100%
动画: shimmer 1.5s infinite
圆角: 4px
```

```css
@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton {
  background: linear-gradient(90deg, var(--gray-100) 25%, var(--gray-50) 50%, var(--gray-100) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 4px;
}

/* 骨架屏变体 */
.skeleton-text { height: 16px; margin-bottom: 8px; }
.skeleton-title { height: 24px; width: 60%; margin-bottom: 16px; }
.skeleton-avatar { width: 40px; height: 40px; border-radius: 50%; }
.skeleton-card { height: 120px; border-radius: 8px; }
```

**3. 进度条（Progress Bar）**

```css
.progress-container {
  width: 100%;
  height: 4px;
  background-color: var(--gray-100);
  border-radius: 2px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background-color: var(--primary-500);
  border-radius: 2px;
  transition: width 0.3s ease;
}

/* 不确定进度 */
.progress-indeterminate {
  width: 30%;
  animation: progress-indeterminate 1s infinite linear;
}

@keyframes progress-indeterminate {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(350%); }
}
```

---

#### 空状态组件（Empty State）

**结构：**
```
容器: 居中布局，最大宽度 400px
插图: 120px × 120px，SVG 格式
标题: 18px, font-weight 500, color Gray-900
描述: 14px, color Gray-600, margin-top 8px
操作按钮: margin-top 24px
```

**变体：**

| 类型 | 标题 | 描述 | 操作 |
|------|------|------|------|
| 空数据 | 暂无数据 | 当前列表为空，点击下方按钮创建 | 新建按钮 |
| 搜索结果空 | 未找到结果 | 请尝试调整搜索关键词或筛选条件 | 清空筛选 |
| 无权限 | 暂无访问权限 | 请联系管理员申请权限 | 联系管理员 |
| 网络错误 | 加载失败 | 网络连接异常，请检查网络后重试 | 刷新按钮 |
| 404 | 页面不存在 | 您访问的页面已删除或不存在 | 返回首页 |

**示例：**
```html
<div class="empty-state">
  <img src="empty-data.svg" alt="空数据" class="empty-illustration">
  <h3 class="empty-title">暂无数据</h3>
  <p class="empty-description">当前列表为空，点击下方按钮创建第一个项目</p>
  <button class="btn btn-primary">新建项目</button>
</div>
```

```css
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  text-align: center;
}

.empty-illustration {
  width: 120px;
  height: 120px;
  margin-bottom: 24px;
  opacity: 0.8;
}

.empty-title {
  font-size: 18px;
  font-weight: 500;
  color: var(--gray-900);
  margin: 0;
}

.empty-description {
  font-size: 14px;
  color: var(--gray-600);
  margin-top: 8px;
  max-width: 300px;
}

.empty-state .btn {
  margin-top: 24px;
}
```

---

#### 错误状态组件（Error State）

**1. 行内错误（Inline Error）**

```
使用场景：表单字段验证失败
位置：输入框下方
样式：
  - 图标：16px 错误图标，红色
  - 文字：12px，颜色 Error
  - 间距：margin-top 4px
```

```html
<div class="form-field">
  <input type="email" class="input input-error" value="invalid-email">
  <div class="field-error">
    <svg class="error-icon"><!-- 错误图标 --></svg>
    <span>请输入有效的邮箱地址</span>
  </div>
</div>
```

**2. 错误提示条（Error Alert）**

```
容器：
  - 背景：Error-50 (#FFEBEE)
  - 边框：1px solid Error-200
  - 圆角：8px
  - 内边距：12px 16px
  - 图标：20px 错误图标
  - 文字：14px，Error-700
  - 关闭按钮：右上角
```

```html
<div class="alert alert-error">
  <svg class="alert-icon"><!-- 错误图标 --></svg>
  <div class="alert-content">
    <div class="alert-title">操作失败</div>
    <div class="alert-description">服务器响应超时，请稍后重试</div>
  </div>
  <button class="alert-close">&times;</button>
</div>
```

```css
.alert {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid;
}

.alert-error {
  background-color: #FFEBEE;
  border-color: #EF9A9A;
  color: #C62828;
}

.alert-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.alert-content {
  flex: 1;
}

.alert-title {
  font-weight: 500;
  font-size: 14px;
}

.alert-description {
  font-size: 13px;
  margin-top: 2px;
  opacity: 0.9;
}

.alert-close {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  opacity: 0.5;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.alert-close:hover {
  opacity: 1;
}
```

**3. 全屏错误页（Full Page Error）**

```
结构：
  - 居中容器，最大宽度 480px
  - 插图：200px SVG
  - 标题：24px，Gray-900
  - 描述：14px，Gray-600
  - 错误码：12px，Gray-400
  - 操作按钮组
```

```html
<div class="error-page">
  <div class="error-content">
    <img src="error-500.svg" alt="服务器错误" class="error-illustration">
    <h1 class="error-title">页面加载失败</h1>
    <p class="error-description">服务器暂时不可用，请稍后重试</p>
    <code class="error-code">错误码：500 | 请求ID：req_abc123</code>
    <div class="error-actions">
      <button class="btn btn-primary">刷新页面</button>
      <button class="btn btn-secondary">返回首页</button>
      <button class="btn btn-text">联系客服</button>
    </div>
    <details class="error-details">
      <summary>查看详情</summary>
      <pre>详细错误信息...</pre>
    </details>
  </div>
</div>
```

---

#### Toast 轻提示组件

**⚠️ 用于替代浏览器原生 `alert()`**

**位置与层级：**
```
桌面端：右上角，距离边缘 24px，z-index: 9999
移动端：顶部居中，距离边缘 16px，z-index: 9999
最大数量：3 个，超出时移除最早的
```

**类型样式：**

| 类型 | 背景色 | 图标 | 文字色 |
|------|--------|------|--------|
| Success | #4CAF50 | 勾选圆圈 | #fff |
| Warning | #FF9800 | 感叹号三角 | #fff |
| Error | #F44336 | 叉号圆圈 | #fff |
| Info | #2196F3 | 信息圆圈 | #fff |

**结构：**
```html
<div class="toast toast-success">
  <svg class="toast-icon"><!-- 图标 --></svg>
  <span class="toast-message">操作成功</span>
  <button class="toast-close">&times;</button>
</div>
```

```css
.toast-container {
  position: fixed;
  top: 24px;
  right: 24px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 280px;
  max-width: 400px;
  padding: 12px 16px;
  border-radius: 8px;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  animation: toast-in 0.3s ease;
}

.toast-success { background-color: var(--success); }
.toast-warning { background-color: var(--warning); }
.toast-error { background-color: var(--error); }
.toast-info { background-color: var(--info); }

.toast-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.toast-message {
  flex: 1;
  font-size: 14px;
}

.toast-close {
  background: none;
  border: none;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
  font-size: 18px;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-close:hover {
  opacity: 1;
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateX(100%);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes toast-out {
  from {
    opacity: 1;
    transform: translateX(0);
  }
  to {
    opacity: 0;
    transform: translateX(100%);
  }
}
```

**使用规范：**
```javascript
// 成功提示 - 3 秒后自动消失
toast.success('保存成功');

// 错误提示 - 需手动关闭或 5 秒后消失
toast.error('保存失败，请重试', { duration: 5000 });

// 警告提示
toast.warning('网络连接不稳定');

// 信息提示
toast.info('新消息已到达');
```

---

#### Modal 弹窗组件

**⚠️ 用于替代 `alert()` / `confirm()` / `prompt()`**

**类型定义：**

| 类型 | 使用场景 | 形状 | 按钮 |
|------|----------|------|------|
| Alert | 提醒/通知（替代 `alert()`） | **长方形** | 知道了 |
| Info | 信息确认 | 长方形 | 知道了 |
| Confirm | 操作确认 | 长方形 | 取消 / 确认 |
| Warning | 警告提示 | 长方形 | 取消 / 仍要执行 |
| Error | 错误详情 | 长方形 | 关闭 / 重试 |
| Form | 表单弹窗 | 长方形 | 取消 / 提交 |
| **Permission** | **权限不足引导** | **长方形** | **申请权限 / 返回** |

**Alert 提醒类模态框规范（替代 `alert()`）：**

```html
<!-- Alert 提醒模态框 - 长方形设计，支持多行提示语 -->
<div class="modal-overlay">
  <div class="modal modal-alert">
    <!-- 左侧色条标识 -->
    <div class="modal-accent-bar"></div>

    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title-wrapper">
          <!-- 图标 + 标题 -->
          <div class="modal-icon modal-icon-info">
            <svg><!-- 信息图标 --></svg>
          </div>
          <h3 class="modal-title">提示</h3>
        </div>
        <button class="modal-close">&times;</button>
      </div>

      <div class="modal-body">
        <!-- 支持多行提示语，可包含链接和格式化文本 -->
        <div class="modal-message">
          <p class="message-primary">操作已成功完成</p>
          <p class="message-secondary">您可以继续其他操作或查看详情</p>
        </div>

        <!-- 可选：详细信息区域（可折叠） -->
        <details class="message-details">
          <summary>查看详情</summary>
          <div class="details-content">
            请求ID: req_xxx<br>
            处理时间: 320ms
          </div>
        </details>
      </div>

      <div class="modal-footer">
        <button class="btn btn-primary">知道了</button>
      </div>
    </div>
  </div>
</div>
```

```css
/* Alert 模态框 - 长方形设计 */
.modal-alert {
  display: flex;
  background: #fff;
  border-radius: 8px;
  width: 90%;
  max-width: 480px;  /* 长方形比例 */
  min-height: 180px; /* 确保有足够空间展示提示语 */
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
  overflow: hidden;
}

/* 左侧色条 - 类型标识 */
.modal-accent-bar {
  width: 4px;
  flex-shrink: 0;
}

.modal-alert.info .modal-accent-bar { background: var(--info); }
.modal-alert.success .modal-accent-bar { background: var(--success); }
.modal-alert.warning .modal-accent-bar { background: var(--warning); }
.modal-alert.error .modal-accent-bar { background: var(--error); }

.modal-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
}

.modal-title-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
}

.modal-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-icon svg {
  width: 100%;
  height: 100%;
}

.modal-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
  color: var(--gray-900);
}

.modal-close {
  background: none;
  border: none;
  font-size: 20px;
  color: var(--gray-400);
  cursor: pointer;
  padding: 0;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.modal-close:hover {
  background-color: var(--gray-100);
  color: var(--gray-600);
}

.modal-body {
  flex: 1;
  padding: 0 20px 16px;
  overflow-y: auto;
}

/* 提示语样式 */
.modal-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.message-primary {
  font-size: 14px;
  color: var(--gray-900);
  line-height: 1.6;
  margin: 0;
}

.message-secondary {
  font-size: 13px;
  color: var(--gray-600);
  line-height: 1.5;
  margin: 0;
}

/* 详细信息折叠区 */
.message-details {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--gray-100);
}

.message-details summary {
  font-size: 13px;
  color: var(--primary-500);
  cursor: pointer;
  user-select: none;
}

.message-details .details-content {
  margin-top: 8px;
  padding: 12px;
  background: var(--gray-50);
  border-radius: 4px;
  font-size: 12px;
  color: var(--gray-600);
  font-family: monospace;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--gray-100);
}
```

**标准 Confirm/Warning/Error 模态框结构：**
```html
<div class="modal-overlay">
  <div class="modal">
    <div class="modal-header">
      <h3 class="modal-title">确认删除？</h3>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="modal-icon modal-icon-warning">
        <svg><!-- 警告图标 --></svg>
      </div>
      <p class="modal-message">删除后将无法恢复，是否继续？</p>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary">取消</button>
      <button class="btn btn-danger">删除</button>
    </div>
  </div>
</div>
```

```css
.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fade-in 0.2s ease;
}

.modal {
  background: #fff;
  border-radius: 12px;
  width: 90%;
  max-width: 420px;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
  animation: modal-in 0.3s ease;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--gray-100);
}

.modal-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.modal-close {
  background: none;
  border: none;
  font-size: 24px;
  color: var(--gray-400);
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.modal-close:hover {
  background-color: var(--gray-100);
  color: var(--gray-600);
}

.modal-body {
  padding: 24px 20px;
  text-align: center;
}

.modal-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.modal-icon-warning {
  background-color: #FFF3E0;
  color: var(--warning);
}

.modal-icon-error {
  background-color: #FFEBEE;
  color: var(--error);
}

.modal-icon-success {
  background-color: #E8F5E9;
  color: var(--success);
}

.modal-icon svg {
  width: 24px;
  height: 24px;
}

.modal-message {
  font-size: 14px;
  color: var(--gray-600);
  margin: 0;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--gray-100);
}

@keyframes modal-in {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(-10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
```

**权限不足引导模态框（Permission）：**

```html
<!-- 权限不足引导模态框 -->
<div class="modal-overlay">
  <div class="modal modal-permission">
    <div class="modal-accent-bar"></div>

    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title-wrapper">
          <div class="modal-icon modal-icon-lock">
            <svg><!-- 锁图标 --></svg>
          </div>
          <h3 class="modal-title">暂无访问权限</h3>
        </div>
        <button class="modal-close">&times;</button>
      </div>

      <div class="modal-body">
        <div class="modal-message">
          <p class="message-primary">您当前没有权限访问此功能</p>
          <p class="message-secondary">
            如需访问，请申请「<strong>用户管理</strong>」权限。
            审批通过后您将收到通知。
          </p>
        </div>

        <!-- 权限申请流程预览 -->
        <div class="permission-flow">
          <div class="flow-step active">
            <div class="step-dot">1</div>
            <div class="step-label">提交申请</div>
          </div>
          <div class="flow-arrow">→</div>
          <div class="flow-step">
            <div class="step-dot">2</div>
            <div class="step-label">主管审批</div>
          </div>
          <div class="flow-arrow">→</div>
          <div class="flow-step">
            <div class="step-dot">3</div>
            <div class="step-label">权限生效</div>
          </div>
        </div>

        <!-- 审批人信息 -->
        <div class="approver-info">
          <span class="info-label">审批人：</span>
          <span class="info-value">张经理 (zhang@company.com)</span>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary">返回</button>
        <button class="btn btn-primary">
          <svg class="btn-icon"><!-- 申请图标 --></svg>
          申请权限
        </button>
      </div>
    </div>
  </div>
</div>
```

```css
/* 权限模态框样式 */
.modal-permission .modal-accent-bar {
  background: linear-gradient(180deg, #FF9800, #F57C00);
}

.modal-icon-lock {
  color: #FF9800;
}

/* 权限申请流程图示 */
.permission-flow {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 20px 0;
  padding: 16px;
  background: var(--gray-50);
  border-radius: 8px;
}

.flow-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.flow-step.active .step-dot {
  background: var(--primary-500);
  color: #fff;
}

.step-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--gray-200);
  color: var(--gray-600);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
}

.step-label {
  font-size: 12px;
  color: var(--gray-600);
}

.flow-arrow {
  color: var(--gray-400);
  font-size: 14px;
}

/* 审批人信息 */
.approver-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: #E3F2FD;
  border-radius: 6px;
  font-size: 13px;
}

.info-label {
  color: var(--gray-600);
}

.info-value {
  color: var(--gray-900);
  font-weight: 500;
}

/* 按钮图标 */
.btn-icon {
  width: 16px;
  height: 16px;
  margin-right: 6px;
}
```

**登录跳转处理规范：**

```javascript
// 登录状态检查与跳转
class AuthGuard {
  // 检查登录状态
  static checkAuth() {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      this.redirectToLogin();
      return false;
    }
    return true;
  }

  // 跳转至登录页
  static redirectToLogin() {
    const currentUrl = encodeURIComponent(window.location.href);
    window.location.href = `/login?redirect=${currentUrl}`;
  }

  // API 响应拦截处理
  static handleApiError(error) {
    if (error.code === 401) {
      // 未认证 - 清除 token 并跳转登录
      localStorage.removeItem('auth_token');
      this.redirectToLogin();
    } else if (error.code === 403) {
      // 无权限 - 显示权限申请模态框
      modal.permission({
        title: '暂无访问权限',
        message: '您当前没有权限访问此功能',
        permissionCode: error.permissionCode,
        permissionName: error.permissionName,
        approver: error.approver,
        onApply: () => this.applyPermission(error.permissionCode),
      });
    }
  }

  // 申请权限
  static async applyPermission(permissionCode) {
    try {
      await api.post('/api/permissions/apply', {
        permissionCode,
        reason: '业务需要',
      });
      toast.success('权限申请已提交，请等待审批');
    } catch (error) {
      toast.error('申请失败，请稍后重试');
    }
  }
}
```

---

## Phase 5: HTML 原型生成

### 动态部分/前后端联动展示规范

针对 UI 设计中的**动态交互部分**或**前后端联动部分**，采用以下两种方式进行描述和展示：

#### 方式一：iframe 内嵌 HTML（模拟动态交互）

适用于需要展示完整交互流程、动态效果、前后端数据联动的场景。

**展示结构：**

```markdown
### {模块名称} - 动态交互演示

<iframe
  src="./html/{page}-interaction.html"
  width="100%"
  height="600"
  frameborder="0"
  style="border: 1px solid #e0e0e0; border-radius: 8px;"
></iframe>

#### 核心要点

| 维度 | 说明 |
|------|------|
| **约束** | 1. 浏览器兼容性要求（Chrome 90+, Safari 14+）<br>2. 移动端/桌面端适配规则<br>3. 性能约束（动画帧率 ≥ 60fps）<br>4. 无障碍支持要求（键盘导航、屏幕阅读器）<br>5. **登录认证**：未登录用户访问需登录页面时，自动跳转至登录页（携带当前 URL 作为 redirect 参数）<br>6. **权限控制**：无权限访问时显示权限不足提示，提供「申请权限」按钮，引导至权限申请流程（可配置审批人或自动跳转到权限系统） |
| **动态交互** | 1. 触发条件（点击/悬停/滚动/键盘/定时）<br>2. 动画效果（过渡时长、缓动函数、变换属性）<br>3. 状态反馈（加载中/成功/失败/空态）<br>4. 防抖节流策略（输入防抖 300ms，按钮节流 500ms）<br>5. **弹框规范**：禁止使用 `alert()`，统一使用模态框组件（长方形设计，支持自定义提示语） |
| **前后端交互** | 1. 请求时机（页面加载/用户操作/定时刷新）<br>2. 请求参数（必填/选填、校验规则）<br>3. 响应处理（成功回调、错误处理、超时重试）<br>4. 数据缓存策略（内存缓存、本地存储）<br>5. **认证相关**：401 未认证时跳转登录页，403 无权限时显示权限申请引导模态框 |
| **后端接口要求** | 1. 接口路径、方法、Content-Type<br>2. 请求/响应数据结构（含字段类型、是否必填、示例值）<br>3. 错误码定义（业务错误码、HTTP 状态码映射）<br>4. 限流策略（QPS 限制、并发控制）<br>5. **权限校验**：接口需明确标注所需权限码（permission code），无权限返回 403 并附带权限申请链接 |
```

**iframe HTML 文件要求：**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{模块名称} - 交互演示</title>
    <link rel="stylesheet" href="../assets/css/design-system.css">
    <style>
        /* 演示容器样式 */
        .demo-container {
            padding: 24px;
            background: #f5f5f5;
            min-height: 100vh;
        }

        /* 场景切换标签 */
        .scenario-tabs {
            display: flex;
            gap: 8px;
            margin-bottom: 16px;
            padding: 8px;
            background: #fff;
            border-radius: 8px;
            border: 1px solid #e0e0e0;
        }

        .scenario-tab {
            padding: 8px 16px;
            border: none;
            background: transparent;
            cursor: pointer;
            border-radius: 4px;
            font-size: 14px;
        }

        .scenario-tab.active {
            background: var(--primary-500);
            color: #fff;
        }

        /* 场景内容区 */
        .scenario-content {
            display: none;
            background: #fff;
            border-radius: 8px;
            padding: 24px;
            border: 1px solid #e0e0e0;
        }

        .scenario-content.active {
            display: block;
        }

        /* 操作日志面板 */
        .action-log {
            margin-top: 16px;
            padding: 12px;
            background: #1a1a2e;
            color: #00ff88;
            border-radius: 8px;
            font-family: monospace;
            font-size: 12px;
            max-height: 150px;
            overflow-y: auto;
        }

        .action-log .log-entry {
            margin: 4px 0;
            padding: 2px 0;
            border-bottom: 1px solid #333;
        }

        .action-log .log-time {
            color: #888;
        }

        .action-log .log-type {
            color: #ffaa00;
        }

        .action-log .log-type.api {
            color: #00aaff;
        }
    </style>
</head>
<body>
    <div class="demo-container">
        <h3>{模块名称} - 交互演示</h3>

        <!-- 场景切换标签 -->
        <div class="scenario-tabs">
            <button class="scenario-tab active" data-scenario="normal">正常流程</button>
            <button class="scenario-tab" data-scenario="loading">加载状态</button>
            <button class="scenario-tab" data-scenario="error">错误处理</button>
            <button class="scenario-tab" data-scenario="empty">空数据态</button>
        </div>

        <!-- 正常流程场景 -->
        <div class="scenario-content active" id="scenario-normal">
            <!-- 完整的交互组件 -->
            <div class="component-demo">
                <!-- 实际 UI 组件 -->
            </div>
            <div class="action-log" id="log-normal">
                <div class="log-entry">
                    <span class="log-time">[10:23:45]</span>
                    <span class="log-type">[UI]</span>
                    用户点击提交按钮
                </div>
                <div class="log-entry">
                    <span class="log-time">[10:23:45]</span>
                    <span class="log-type api">[API]</span>
                    POST /api/submit 请求发送
                </div>
                <div class="log-entry">
                    <span class="log-time">[10:23:46]</span>
                    <span class="log-type api">[API]</span>
                    响应 200 OK，耗时 320ms
                </div>
                <div class="log-entry">
                    <span class="log-time">[10:23:46]</span>
                    <span class="log-type">[UI]</span>
                    Toast 提示"提交成功"，列表自动刷新
                </div>
            </div>
        </div>

        <!-- 加载状态场景 -->
        <div class="scenario-content" id="scenario-loading">
            <div class="component-demo">
                <!-- 加载状态展示 -->
            </div>
        </div>

        <!-- 错误处理场景 -->
        <div class="scenario-content" id="scenario-error">
            <div class="component-demo">
                <!-- 错误状态展示 -->
            </div>
        </div>

        <!-- 空数据态场景 -->
        <div class="scenario-content" id="scenario-empty">
            <div class="component-demo">
                <!-- 空状态展示 -->
            </div>
        </div>
    </div>

    <script>
        // 场景切换逻辑
        document.querySelectorAll('.scenario-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const scenario = tab.dataset.scenario;

                // 切换标签激活状态
                document.querySelectorAll('.scenario-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // 切换内容显示
                document.querySelectorAll('.scenario-content').forEach(c => c.classList.remove('active'));
                document.getElementById(`scenario-${scenario}`).classList.add('active');
            });
        });

        // 模拟交互日志输出
        function log(containerId, type, message) {
            const container = document.getElementById(containerId);
            const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
            const typeClass = type === 'API' ? 'api' : '';
            container.innerHTML += `
                <div class="log-entry">
                    <span class="log-time">[${time}]</span>
                    <span class="log-type ${typeClass}">[${type}]</span>
                    ${message}
                </div>
            `;
            container.scrollTop = container.scrollHeight;
        }
    </script>
</body>
</html>
```

---

#### 方式二：静态 HTML 状态展示（按顺序展示各状态）

适用于需要清晰展示各状态视觉差异、无需复杂交互的场景。

**展示结构：**

```markdown
### {模块名称} - 各状态展示

<iframe
  src="./html/{page}-states.html"
  width="100%"
  height="800"
  frameborder="0"
  style="border: 1px solid #e0e0e0; border-radius: 8px;"
></iframe>

#### 核心要点

| 维度 | 说明 |
|------|------|
| **约束** | 1. 状态切换的触发条件与顺序<br>2. 各状态的视觉一致性要求<br>3. 状态间过渡动画时长（建议 200-300ms）<br>4. 状态持久化规则（URL 参数、本地存储）<br>5. **登录认证**：需登录页面在 iframe 中展示时，需模拟登录状态或提供登录入口说明<br>6. **权限控制**：涉及权限的状态（如无权限态）需展示权限申请引导流程 |
| **动态交互** | 1. 状态 A → 状态 B 的转换条件<br>2. 用户在各状态下的可操作范围<br>3. 状态重置/回退机制<br>4. 批量操作时的状态批量更新策略<br>5. **弹框规范**：禁止使用 `alert()`，各状态的错误提示统一使用模态框（长方形设计，支持提示语） |
| **前后端交互** | 1. 各状态对应的 API 调用图谱<br>2. 轮询/长连接/WebSocket 状态同步机制<br>3. 离线状态下的状态暂存与恢复<br>4. 多设备登录时的状态冲突处理<br>5. **认证相关**：401/403 状态需展示对应的登录/权限申请引导态 |
| **后端接口要求** | 1. 状态查询接口（支持批量查询）<br>2. 状态变更推送机制（SSE/WebSocket/轮询）<br>3. 状态变更的幂等性保证<br>4. 状态历史记录查询接口（可选）<br>5. **权限校验**：状态变更接口需标注所需权限，无权限时返回明确的错误码和申请指引 |
```

**静态 HTML 文件要求（按顺序展示状态）：**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{模块名称} - 状态展示</title>
    <link rel="stylesheet" href="../assets/css/design-system.css">
    <style>
        .states-container {
            padding: 24px;
            background: #f5f5f5;
            min-height: 100vh;
        }

        /* 状态卡片 */
        .state-card {
            background: #fff;
            border-radius: 12px;
            border: 1px solid #e0e0e0;
            margin-bottom: 24px;
            overflow: hidden;
        }

        .state-header {
            display: flex;
            align-items: center;
            padding: 16px 20px;
            background: #fafafa;
            border-bottom: 1px solid #e0e0e0;
        }

        .state-number {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            background: var(--primary-500);
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            font-weight: 600;
            margin-right: 12px;
        }

        .state-title {
            flex: 1;
            font-size: 16px;
            font-weight: 600;
            color: #212121;
        }

        .state-tag {
            padding: 4px 12px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: 500;
        }

        .state-tag.initial { background: #E3F2FD; color: #1976D2; }
        .state-tag.loading { background: #FFF3E0; color: #F57C00; }
        .state-tag.success { background: #E8F5E9; color: #388E3C; }
        .state-tag.empty { background: #F5F5F5; color: #616161; }
        .state-tag.error { background: #FFEBEE; color: #D32F2F; }

        .state-content {
            padding: 24px;
        }

        /* 状态说明 */
        .state-description {
            padding: 16px 20px;
            background: #f8f9fa;
            border-top: 1px solid #e0e0e0;
        }

        .state-description h4 {
            font-size: 14px;
            font-weight: 600;
            margin: 0 0 12px 0;
            color: #424242;
        }

        .state-meta {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
        }

        .meta-item {
            display: flex;
            flex-direction: column;
        }

        .meta-label {
            font-size: 12px;
            color: #757575;
            margin-bottom: 4px;
        }

        .meta-value {
            font-size: 13px;
            color: #212121;
            font-family: monospace;
        }

        /* 状态流转箭头 */
        .state-flow {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 12px;
            color: #9e9e9e;
        }

        .state-flow svg {
            width: 24px;
            height: 24px;
        }

        /* 状态对比表格 */
        .states-comparison {
            margin-top: 32px;
            background: #fff;
            border-radius: 12px;
            border: 1px solid #e0e0e0;
            overflow: hidden;
        }

        .comparison-header {
            padding: 16px 20px;
            background: #fafafa;
            border-bottom: 1px solid #e0e0e0;
            font-weight: 600;
        }

        .comparison-table {
            width: 100%;
            border-collapse: collapse;
        }

        .comparison-table th,
        .comparison-table td {
            padding: 12px 16px;
            text-align: left;
            border-bottom: 1px solid #e0e0e0;
        }

        .comparison-table th {
            background: #fafafa;
            font-weight: 600;
            font-size: 13px;
            color: #616161;
        }

        .comparison-table td {
            font-size: 13px;
            color: #424242;
        }

        .comparison-table tr:last-child td {
            border-bottom: none;
        }
    </style>
</head>
<body>
    <div class="states-container">
        <h3>{模块名称} - 各状态顺序展示</h3>
        <p style="color: #757575; margin-bottom: 24px;">按业务流转顺序展示所有可能的状态</p>

        <!-- 状态 1: 初始状态 -->
        <div class="state-card">
            <div class="state-header">
                <div class="state-number">1</div>
                <div class="state-title">初始状态 (Idle)</div>
                <span class="state-tag initial">初始</span>
            </div>
            <div class="state-content">
                <!-- 该状态的 UI 截图/实现 -->
                <div class="ui-state-demo">
                    <!-- 初始状态 UI -->
                </div>
            </div>
            <div class="state-description">
                <h4>状态详情</h4>
                <div class="state-meta">
                    <div class="meta-item">
                        <span class="meta-label">触发条件</span>
                        <span class="meta-value">页面首次加载，无用户操作</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">用户操作</span>
                        <span class="meta-value">可输入、可点击提交</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">API 调用</span>
                        <span class="meta-value">无</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">下一状态</span>
                        <span class="meta-value">Loading（点击提交后）</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="state-flow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 5v14M19 12l-7 7-7-7"/>
            </svg>
        </div>

        <!-- 状态 2: 加载中 -->
        <div class="state-card">
            <div class="state-header">
                <div class="state-number">2</div>
                <div class="state-title">加载中 (Loading)</div>
                <span class="state-tag loading">加载</span>
            </div>
            <div class="state-content">
                <!-- 加载状态 UI -->
                <div class="ui-state-demo">
                    <!-- 骨架屏/转圈动画 -->
                </div>
            </div>
            <div class="state-description">
                <h4>状态详情</h4>
                <div class="state-meta">
                    <div class="meta-item">
                        <span class="meta-label">触发条件</span>
                        <span class="meta-value">用户提交表单、分页、筛选</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">用户操作</span>
                        <span class="meta-value">提交按钮禁用、显示加载动画</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">API 调用</span>
                        <span class="meta-value">POST /api/submit</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">下一状态</span>
                        <span class="meta-value">Success / Error（根据响应）</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="state-flow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 5v14M19 12l-7 7-7-7"/>
            </svg>
        </div>

        <!-- 状态 3: 成功 -->
        <div class="state-card">
            <div class="state-header">
                <div class="state-number">3</div>
                <div class="state-title">成功状态 (Success)</div>
                <span class="state-tag success">成功</span>
            </div>
            <div class="state-content">
                <!-- 成功状态 UI -->
                <div class="ui-state-demo">
                    <!-- 数据展示/成功提示 -->
                </div>
            </div>
            <div class="state-description">
                <h4>状态详情</h4>
                <div class="state-meta">
                    <div class="meta-item">
                        <span class="meta-label">触发条件</span>
                        <span class="meta-value">API 返回 200 且有有效数据</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">用户操作</span>
                        <span class="meta-value">可继续操作、Toast 提示成功</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">API 响应</span>
                        <span class="meta-value">{ code: 0, data: {...} }</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">下一状态</span>
                        <span class="meta-value">Idle（自动返回或用户确认）</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- 状态对比汇总表 -->
        <div class="states-comparison">
            <div class="comparison-header">状态对比汇总</div>
            <table class="comparison-table">
                <thead>
                    <tr>
                        <th>状态</th>
                        <th>UI 表现</th>
                        <th>API 调用</th>
                        <th>用户操作</th>
                        <th>异常处理</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>初始</td>
                        <td>表单为空，按钮可点</td>
                        <td>无</td>
                        <td>输入、提交</td>
                        <td>表单校验失败保持当前状态</td>
                    </tr>
                    <tr>
                        <td>加载中</td>
                        <td>骨架屏/转圈，按钮禁用</td>
                        <td>POST /api/submit</td>
                        <td>等待，可取消</td>
                        <td>超时→Error，取消→Idle</td>
                    </tr>
                    <tr>
                        <td>成功</td>
                        <td>数据展示，Toast 提示</td>
                        <td>可选刷新 GET /api/list</td>
                        <td>继续操作</td>
                        <td>渲染失败→Error</td>
                    </tr>
                    <tr>
                        <td>错误</td>
                        <td>错误提示，重试按钮</td>
                        <td>失败记录</td>
                        <td>重试、返回</td>
                        <td>重试超限→全屏错误页</td>
                    </tr>
                    <tr>
                        <td>空数据</td>
                        <td>空状态插图+文字</td>
                        <td>无</td>
                        <td>新建、返回</td>
                        <td>无</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</body>
</html>
```

---

#### 选择建议

| 场景 | 推荐方式 | 原因 |
|------|----------|------|
| 复杂交互流程（多步骤表单、拖拽排序）| iframe 动态演示 | 可展示完整的交互流程和动画效果 |
| 状态差异对比（加载/空态/错误）| 静态状态展示 | 便于对比各状态的视觉差异 |
| 前后端数据联动（实时更新、轮询）| iframe 动态演示 | 可模拟 API 调用和数据变化 |
| 简单组件状态（按钮/输入框）| 静态状态展示 | 轻量清晰，加载速度快 |
| 需要研发重点关注的交互 | 两种方式同时提供 | 既看流程又看细节 |

---

### HTML 文件结构

每个 HTML 文件必须包含：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{页面名称} - {项目名}</title>
    
    <!-- 设计系统 CSS -->
    <link rel="stylesheet" href="../assets/css/design-system.css">
    
    <!-- 页面特定样式 -->
    <link rel="stylesheet" href="../assets/css/pages/{page-id}.css">
</head>
<body>
    <!-- 布局容器 -->
    <div class="app-layout">
        <!-- 侧边栏 -->
        <aside class="sidebar">...</aside>
        
        <!-- 主内容区 -->
        <main class="main-content">
            <!-- 顶部栏 -->
            <header class="header">...</header>
            
            <!-- 页面内容 -->
            <div class="page-content">
                <!-- 具体页面内容 -->
            </div>
        </main>
    </div>
    
    <!-- 全局脚本 -->
    <script src="../assets/js/design-system.js"></script>
    
    <!-- 页面特定脚本 -->
    <script src="../assets/js/pages/{page-id}.js"></script>
</body>
</html>
```

### CSS 架构

```
assets/css/
├── design-system.css      # 设计系统核心（变量、工具类）
├── components/            # 组件样式
│   ├── button.css
│   ├── input.css
│   ├── card.css
│   ├── table.css
│   ├── modal.css
│   └── navigation.css
├── layouts/               # 布局样式
│   ├── landing.css
│   ├── dashboard.css
│   ├── list.css
│   └── detail.css
└── pages/                 # 页面特定样式
    ├── login.css
    ├── index.css
    └── users.css
```

### design-system.css 模板

```css
/* ========================================
   Design System: {项目名称}
   Version: {版本号}
   Generated by: ui-designer
   ======================================== */

/* CSS 变量定义 */
:root {
  /* 主色调 */
  --primary-50: #E3F2FD;
  --primary-100: #BBDEFB;
  --primary-500: #2196F3;
  --primary-600: #1E88E5;
  --primary-700: #1976D2;
  --primary-900: #0D47A1;
  
  /* 中性色 */
  --gray-50: #FAFAFA;
  --gray-100: #F5F5F5;
  --gray-200: #EEEEEE;
  --gray-400: #BDBDBD;
  --gray-600: #757575;
  --gray-900: #212121;
  
  /* 功能色 */
  --success: #4CAF50;
  --warning: #FF9800;
  --error: #F44336;
  --info: #2196F3;
  
  /* 字体 */
  --font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-size-display: 32px;
  --font-size-heading: 24px;
  --font-size-title: 18px;
  --font-size-body: 14px;
  --font-size-caption: 12px;
  
  /* 间距 */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  
  /* 圆角 */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  
  /* 阴影 */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
  --shadow-md: 0 4px 6px rgba(0,0,0,0.1);
  --shadow-lg: 0 10px 15px rgba(0,0,0,0.1);
  
  /* 布局 */
  --sidebar-width: 240px;
  --header-height: 64px;
}

/* 重置样式 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: var(--font-family);
  font-size: var(--font-size-body);
  color: var(--gray-900);
  background-color: var(--gray-50);
  line-height: 1.5;
}

/* 工具类 */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--space-4);
}

.flex { display: flex; }
.flex-col { flex-direction: column; }
.items-center { align-items: center; }
.justify-between { justify-content: space-between; }
.gap-2 { gap: var(--space-2); }
.gap-4 { gap: var(--space-4); }

/* 文字工具类 */
.text-display { font-size: var(--font-size-display); font-weight: 600; }
.text-heading { font-size: var(--font-size-heading); font-weight: 600; }
.text-title { font-size: var(--font-size-title); font-weight: 500; }
.text-caption { font-size: var(--font-size-caption); color: var(--gray-600); }
.text-center { text-align: center; }

/* 间距工具类 */
.p-4 { padding: var(--space-4); }
.m-4 { margin: var(--space-4); }
.mt-4 { margin-top: var(--space-4); }
.mb-4 { margin-bottom: var(--space-4); }
```

### JavaScript 交互规范

```javascript
// ========================================
// Page: {页面名称}
// Version: {版本号}
// ========================================

class {PageName}Page {
  constructor() {
    this.state = {
      loading: false,
      data: null,
      selectedItems: [],
      filters: {}
    };
    
    this.init();
  }
  
  init() {
    this.bindEvents();
    this.loadData();
  }
  
  // 事件绑定
  bindEvents() {
    // 点击事件
    document.querySelectorAll('[data-action]').forEach(el => {
      el.addEventListener('click', (e) => this.handleAction(e));
    });
    
    // 表单提交
    document.querySelectorAll('form[data-ajax]').forEach(form => {
      form.addEventListener('submit', (e) => this.handleSubmit(e));
    });
    
    // 键盘事件
    document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    
    // 搜索防抖
    const searchInput = document.querySelector('[data-search]');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((e) => {
        this.handleSearch(e.target.value);
      }, 300));
    }
  }
  
  // 键盘快捷键
  handleKeyboard(e) {
    switch(e.key) {
      case 'Escape':
        this.closeModal();
        break;
      case 'Enter':
        if (e.ctrlKey || e.metaKey) {
          this.handleSave();
        }
        break;
      case 'n':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          this.openCreateModal();
        }
        break;
    }
  }
  
  // 状态管理
  setState(newState) {
    this.state = { ...this.state, ...newState };
    this.render();
  }
  
  // 渲染更新
  render() {
    // 根据状态更新 UI
  }
}

// 工具函数
function debounce(fn, delay) {
  let timer = null;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  new {PageName}Page();
});
```

---

### 前后端交互 JavaScript 规范

#### API 请求封装

```javascript
// ========================================
// API 客户端封装
// ========================================

class ApiClient {
  constructor(config = {}) {
    this.baseURL = config.baseURL || '';
    this.timeout = config.timeout || 10000;
    this.retries = config.retries || 2;
  }

  // 通用请求方法
  async request(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(`${this.baseURL}${url}`, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      // 处理 HTTP 错误
      if (!response.ok) {
        throw new ApiError(response.status, response.statusText, await response.json().catch(() => null));
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new ApiError(408, '请求超时，请稍后重试');
      }

      if (error.name === 'TypeError' && !navigator.onLine) {
        throw new ApiError(0, '网络连接已断开，请检查网络');
      }

      throw error;
    }
  }

  // GET 请求
  get(url, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const fullUrl = queryString ? `${url}?${queryString}` : url;
    return this.request(fullUrl, { method: 'GET' });
  }

  // POST 请求
  post(url, data = {}) {
    return this.request(url, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // PUT 请求
  put(url, data = {}) {
    return this.request(url, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // DELETE 请求
  delete(url) {
    return this.request(url, { method: 'DELETE' });
  }
}

// 自定义 API 错误类
class ApiError extends Error {
  constructor(code, message, data = null) {
    super(message);
    this.code = code;
    this.data = data;
    this.name = 'ApiError';
  }
}

// 全局 API 实例
const api = new ApiClient({
  baseURL: '/api',
  timeout: 10000,
});
```

#### Toast 提示组件

```javascript
// ========================================
// Toast 提示组件 - 替代 alert()
// ========================================

class Toast {
  constructor() {
    this.container = this.createContainer();
    this.toasts = [];
    this.maxToasts = 3;
  }

  createContainer() {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  show(message, type = 'info', options = {}) {
    const { duration = 3000, closable = true } = options;

    // 移除最早的 toast 如果超过最大数量
    if (this.toasts.length >= this.maxToasts) {
      this.remove(this.toasts[0]);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        ${this.getIcon(type)}
      </svg>
      <span class="toast-message">${message}</span>
      ${closable ? '<button class="toast-close">&times;</button>' : ''}
    `;

    // 关闭按钮事件
    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.remove(toast));
    }

    this.container.appendChild(toast);
    this.toasts.push(toast);

    // 自动移除
    if (duration > 0) {
      setTimeout(() => this.remove(toast), duration);
    }

    return toast;
  }

  remove(toast) {
    if (!toast || !toast.parentNode) return;

    toast.style.animation = 'toast-out 0.3s ease forwards';
    setTimeout(() => {
      toast.remove();
      this.toasts = this.toasts.filter(t => t !== toast);
    }, 300);
  }

  getIcon(type) {
    const icons = {
      success: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
      error: '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>',
      warning: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
      info: '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>',
    };
    return icons[type] || icons.info;
  }

  // 快捷方法
  success(message, options) { return this.show(message, 'success', { duration: 3000, ...options }); }
  error(message, options) { return this.show(message, 'error', { duration: 5000, ...options }); }
  warning(message, options) { return this.show(message, 'warning', { duration: 4000, ...options }); }
  info(message, options) { return this.show(message, 'info', { duration: 3000, ...options }); }
}

// 全局 Toast 实例
const toast = new Toast();
```

#### Modal 弹窗组件

```javascript
// ========================================
// Modal 弹窗组件 - 替代 alert()/confirm()
// ========================================

class Modal {
  static instance = null;

  constructor() {
    if (Modal.instance) return Modal.instance;
    Modal.instance = this;
    this.overlay = null;
  }

  // 确认弹窗 - 替代 confirm()
  confirm(options = {}) {
    const {
      title = '确认操作',
      message = '确定要执行此操作吗？',
      confirmText = '确认',
      cancelText = '取消',
      type = 'warning', // warning, danger, info
      onConfirm,
      onCancel,
    } = options;

    return new Promise((resolve) => {
      this.close();

      this.overlay = document.createElement('div');
      this.overlay.className = 'modal-overlay';
      this.overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">${title}</h3>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <div class="modal-icon modal-icon-${type}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                ${this.getIcon(type)}
              </svg>
            </div>
            <p class="modal-message">${message}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" data-action="cancel">${cancelText}</button>
            <button class="btn ${type === 'danger' ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${confirmText}</button>
          </div>
        </div>
      `;

      // 事件绑定
      this.overlay.addEventListener('click', (e) => {
        if (e.target === this.overlay) this.handleCancel(onCancel, resolve);
      });

      this.overlay.querySelector('[data-action="cancel"]').addEventListener('click', () => {
        this.handleCancel(onCancel, resolve);
      });

      this.overlay.querySelector('[data-action="confirm"]').addEventListener('click', () => {
        this.handleConfirm(onConfirm, resolve);
      });

      this.overlay.querySelector('.modal-close').addEventListener('click', () => {
        this.handleCancel(onCancel, resolve);
      });

      document.body.appendChild(this.overlay);
      document.body.style.overflow = 'hidden';
    });
  }

  // 信息弹窗 - 替代 alert()
  alert(options = {}) {
    const {
      title = '提示',
      message = '',
      type = 'info',
      buttonText = '知道了',
      onClose,
    } = typeof options === 'string' ? { message: options } : options;

    return new Promise((resolve) => {
      this.close();

      this.overlay = document.createElement('div');
      this.overlay.className = 'modal-overlay';
      this.overlay.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h3 class="modal-title">${title}</h3>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <div class="modal-icon modal-icon-${type}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                ${this.getIcon(type)}
              </svg>
            </div>
            <p class="modal-message">${message}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" data-action="close">${buttonText}</button>
          </div>
        </div>
      `;

      const close = () => {
        this.close();
        if (onClose) onClose();
        resolve();
      };

      this.overlay.addEventListener('click', (e) => {
        if (e.target === this.overlay) close();
      });

      this.overlay.querySelector('[data-action="close"]').addEventListener('click', close);
      this.overlay.querySelector('.modal-close').addEventListener('click', close);

      document.body.appendChild(this.overlay);
      document.body.style.overflow = 'hidden';
    });
  }

  // 错误弹窗
  error(options = {}) {
    const opts = typeof options === 'string' ? { message: options } : options;
    return this.alert({
      title: '出错了',
      type: 'error',
      buttonText: '关闭',
      ...opts,
    });
  }

  handleConfirm(callback, resolve) {
    this.close();
    if (callback) callback();
    resolve(true);
  }

  handleCancel(callback, resolve) {
    this.close();
    if (callback) callback();
    resolve(false);
  }

  close() {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
      document.body.style.overflow = '';
    }
  }

  getIcon(type) {
    const icons = {
      warning: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
      danger: '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>',
      info: '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>',
      success: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
    };
    return icons[type] || icons.info;
  }
}

// 全局 Modal 实例
const modal = new Modal();
```

#### 页面数据管理示例

```javascript
// ========================================
// 页面数据管理 - 完整示例
// ========================================

class DataTablePage {
  constructor() {
    this.state = {
      data: [],
      loading: false,
      error: null,
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0,
      },
      filters: {},
    };

    this.apiEndpoints = {
      list: '/users',
      create: '/users',
      update: (id) => `/users/${id}`,
      delete: (id) => `/users/${id}`,
    };

    this.init();
  }

  init() {
    this.cacheElements();
    this.bindEvents();
    this.loadData();
  }

  cacheElements() {
    this.tableEl = document.querySelector('[data-table]');
    this.loadingEl = document.querySelector('[data-loading]');
    this.emptyEl = document.querySelector('[data-empty]');
    this.errorEl = document.querySelector('[data-error]');
    this.paginationEl = document.querySelector('[data-pagination]');
  }

  bindEvents() {
    // 搜索防抖
    const searchInput = document.querySelector('[data-search]');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((e) => {
        this.setFilters({ keyword: e.target.value });
      }, 300));
    }

    // 刷新按钮
    const refreshBtn = document.querySelector('[data-action="refresh"]');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.loadData());
    }

    // 新建按钮
    const createBtn = document.querySelector('[data-action="create"]');
    if (createBtn) {
      createBtn.addEventListener('click', () => this.openCreateModal());
    }

    // 表格行操作
    this.tableEl?.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-row-action]');
      if (!actionBtn) return;

      const action = actionBtn.dataset.rowAction;
      const id = actionBtn.dataset.id;

      switch (action) {
        case 'edit':
          this.openEditModal(id);
          break;
        case 'delete':
          this.handleDelete(id);
          break;
        case 'view':
          this.openDetail(id);
          break;
      }
    });
  }

  // 加载数据
  async loadData() {
    this.setState({ loading: true, error: null });
    this.renderLoading();

    try {
      const { page, pageSize } = this.state.pagination;
      const params = {
        page,
        pageSize,
        ...this.state.filters,
      };

      // API 调用
      const response = await api.get(this.apiEndpoints.list, params);

      this.setState({
        data: response.list || [],
        pagination: {
          ...this.state.pagination,
          total: response.total || 0,
        },
        loading: false,
      });

      this.render();
    } catch (error) {
      console.error('加载数据失败:', error);
      this.setState({
        loading: false,
        error: error.message || '加载失败',
      });
      this.renderError();

      // 显示错误提示
      toast.error(error.message || '数据加载失败，请重试');
    }
  }

  // 删除操作
  async handleDelete(id) {
    // 使用 Modal 替代 confirm()
    const confirmed = await modal.confirm({
      title: '确认删除',
      message: '删除后将无法恢复，是否继续？',
      type: 'danger',
      confirmText: '删除',
    });

    if (!confirmed) return;

    // 乐观更新：先从 UI 移除
    const item = this.state.data.find(d => d.id === id);
    const originalData = [...this.state.data];
    this.setState({
      data: this.state.data.filter(d => d.id !== id),
    });
    this.render();

    try {
      await api.delete(this.apiEndpoints.delete(id));
      toast.success('删除成功');

      // 如果当前页没有数据了，回到上一页
      if (this.state.data.length === 0 && this.state.pagination.page > 1) {
        this.setPagination({ page: this.state.pagination.page - 1 });
      }
    } catch (error) {
      // 回滚
      this.setState({ data: originalData });
      this.render();
      toast.error(error.message || '删除失败');
    }
  }

  // 保存操作
  async handleSave(data, id = null) {
    const isEdit = !!id;

    try {
      if (isEdit) {
        await api.put(this.apiEndpoints.update(id), data);
        toast.success('保存成功');
      } else {
        await api.post(this.apiEndpoints.create, data);
        toast.success('创建成功');
      }

      this.closeModal();
      this.loadData();
    } catch (error) {
      toast.error(error.message || '保存失败');
      throw error;
    }
  }

  // 状态管理
  setState(newState) {
    this.state = { ...this.state, ...newState };
  }

  setFilters(filters) {
    this.setState({
      filters: { ...this.state.filters, ...filters },
      pagination: { ...this.state.pagination, page: 1 },
    });
    this.loadData();
  }

  setPagination(pagination) {
    this.setState({
      pagination: { ...this.state.pagination, ...pagination },
    });
    this.loadData();
  }

  // 渲染方法
  render() {
    if (this.state.loading) {
      this.renderLoading();
    } else if (this.state.error) {
      this.renderError();
    } else if (this.state.data.length === 0) {
      this.renderEmpty();
    } else {
      this.renderTable();
      this.renderPagination();
    }
  }

  renderLoading() {
    this.tableEl.style.display = 'none';
    this.emptyEl.style.display = 'none';
    this.errorEl.style.display = 'none';
    this.loadingEl.style.display = 'block';
  }

  renderError() {
    this.tableEl.style.display = 'none';
    this.emptyEl.style.display = 'none';
    this.loadingEl.style.display = 'none';
    this.errorEl.style.display = 'block';
    this.errorEl.querySelector('.error-message').textContent = this.state.error;
  }

  renderEmpty() {
    this.tableEl.style.display = 'none';
    this.loadingEl.style.display = 'none';
    this.errorEl.style.display = 'none';
    this.emptyEl.style.display = 'block';
  }

  renderTable() {
    this.loadingEl.style.display = 'none';
    this.emptyEl.style.display = 'none';
    this.errorEl.style.display = 'none';
    this.tableEl.style.display = 'table';

    // 渲染表格行...
    const tbody = this.tableEl.querySelector('tbody');
    tbody.innerHTML = this.state.data.map(item => `
      <tr>
        <td>${item.name}</td>
        <td>${item.email}</td>
        <td>
          <button data-row-action="edit" data-id="${item.id}">编辑</button>
          <button data-row-action="delete" data-id="${item.id}">删除</button>
        </td>
      </tr>
    `).join('');
  }

  renderPagination() {
    // 渲染分页器...
  }
}
```
```

---

## Phase 6: 质量门禁

### 设计完整性检查清单

```markdown
## UI 设计质量检查清单

### 结构完整性
- [ ] 所有 PRD 中的页面都有对应设计
- [ ] 页面层级关系清晰
- [ ] 每个页面有明确的布局类型

### 视觉规范性
- [ ] 使用了统一的设计系统
- [ ] 颜色使用符合色彩系统规范
- [ ] 字体层级清晰
- [ ] 间距遵循 8px 网格

### 交互完整性
- [ ] 所有可交互元素都有事件定义
- [ ] 页面间跳转流程清晰
- [ ] 状态流转完整（正常/加载/空态/错误）
- [ ] 键盘快捷键定义（如有需要）

### 前后端交互完整性
- [ ] 所有数据操作页面定义了 API 接口
- [ ] 接口包含：名称、方法、路径、输入、输出、影响模块
- [ ] 定义了完整的数据状态：idle/loading/success/empty/error
- [ ] 加载状态有明确的 UI 展示（转圈动画/骨架屏/进度条）
- [ ] 数据渲染方案明确（首次加载/刷新/分页/筛选）
- [ ] 空状态有完整的 UI 设计（插图+文字+操作）
- [ ] **错误处理不使用 `alert()`，统一使用 Modal 模态框替代（长方形设计，支持提示语）**
- [ ] **Alert 提醒使用 `modal.alert()`，Confirm 确认使用 `modal.confirm()`**
- [ ] 网络异常有处理方案（超时/断网/服务器错误）
- [ ] 乐观更新场景已识别并定义回滚策略
- [ ] **登录认证：需登录页面定义未登录时的跳转逻辑（携带 redirect 参数）**
- [ ] **权限控制：涉及权限的功能定义权限码和权限不足时的引导流程**
- [ ] **403 无权限场景设计了权限申请引导模态框（含审批人信息、申请流程）**

### HTML 质量
- [ ] 所有页面都有对应的 HTML 文件
- [ ] HTML 结构语义化
- [ ] 包含响应式 meta 标签
- [ ] CSS 和 JS 文件正确引入
- [ ] 移动端适配正常
- [ ] 包含 loading/error/empty 状态对应的 HTML 结构

### 图表完整性
- [ ] 每个页面有线框图/布局图
- [ ] 有页面层级结构图
- [ ] 有交互流程图
- [ ] 有状态流转图（复杂页面）
- [ ] 有前后端交互数据流图（数据驱动页面）
```

### 评分标准

| 维度 | 权重 | 评分标准 |
|------|------|----------|
| 结构完整性 | 20% | 页面覆盖度、层级清晰度 |
| 视觉规范性 | 25% | 设计系统一致性、美观度 |
| 交互完整性 | 25% | 事件定义完整度、流程清晰度 |
| HTML 质量 | 20% | 代码规范、响应式适配 |
| 图表质量 | 10% | 图表清晰度、表达准确度 |

通过标准：总分 ≥ 8.0 且无单项低于 6.0

---

## 输出文档模板

### ui_design.md 结构

```markdown
---
version: "v1.0.0"
prd_ref: "prd_final.lock.md"
generated_at: "2024-01-15T10:30:00Z"
---

# UI 设计文档

## 1. 设计概述

### 1.1 设计目标
{设计目标描述}

### 1.2 设计原则
- 原则1
- 原则2
- 原则3

## 2. 设计系统

### 2.1 色彩系统
{色彩表格}

### 2.2 字体系统
{字体表格}

### 2.3 间距系统
{间距表格}

## 3. 页面清单

| 页面 ID | 页面名称 | 文件 | 布局类型 | 优先级 |
|---------|----------|------|----------|--------|
| ... | ... | ... | ... | ... |

## 4. 页面设计详情

### 4.1 {页面名称} ({page-id})

#### 4.1.1 布局设计
{布局图}

#### 4.1.2 交互设计
{交互矩阵}

#### 4.1.3 状态流转
{状态图}

## 5. 交互流程

### 5.1 页面间跳转
{跳转流程图}

### 5.2 全局交互
{全局交互说明}

### 5.3 前后端交互规范

#### 5.3.1 API 接口清单

| 接口名称 | 方法 | 路径 | 输入参数 | 输出数据 | 影响模块 |
|----------|------|------|----------|----------|----------|
| getUsers | GET | /api/users | page, pageSize, keyword | { total, list } | 用户表格、分页器 |
| createUser | POST | /api/users | name, email, role | { id, ... } | 用户列表、统计 |
| updateUser | PUT | /api/users/:id | id, name, email | { ... } | 用户详情、列表项 |
| deleteUser | DELETE | /api/users/:id | id | { success } | 用户列表、统计 |

#### 5.3.2 数据状态定义

| 状态 | 标识 | UI 展示 |
|------|------|---------|
| idle | 初始 | 占位符或空状态 |
| loading | 加载中 | 骨架屏/转圈动画 |
| success | 成功 | 数据渲染 |
| empty | 空数据 | 空状态提示 |
| error | 失败 | 错误提示 + 重试 |

#### 5.3.3 加载状态设计

| 场景 | 加载方式 | 遮罩 | 超时处理 |
|------|----------|------|----------|
| 页面首次加载 | 中央转圈 + 文字 | 是 | 10秒后提示刷新 |
| 刷新/筛选/分页 | 顶部进度条 | 否 | 可取消 |
| 表单提交 | 按钮内加载 | - | 禁用按钮防重复 |

#### 5.3.4 错误处理方案

| 错误类型 | 严重程度 | UI 组件 | 替代 alert() |
|----------|----------|---------|--------------|
| 操作成功 | 成功 | Toast | ✓ 3秒自动消失 |
| 轻微错误 | 警告 | Toast | ✓ 5秒自动消失 |
| 操作失败 | 错误 | Toast/Modal | ✓ 需确认关闭 |
| 系统错误 | 严重 | 全屏错误页 | ✓ 需刷新 |

#### 5.3.5 网络异常处理

| 场景 | 用户感知 | 自动处理 | 用户操作 |
|------|----------|----------|----------|
| 请求超时 | Toast提示 | 自动重试2次 | 手动重试 |
| 网络断开 | 顶部横幅 | 监听恢复 | 检查网络 |
| 服务器错误 | Modal弹窗 | 记录日志 | 稍后重试 |
| 权限不足 | Modal弹窗 | - | 申请权限 |

## 6. HTML 原型

### 6.1 文件结构
{文件树}

### 6.2 使用说明
{如何查看原型}

## 7. 附录

### 7.1 版本变更记录
### 7.2 参考资源
```

---

## 使用示例

### 命令行调用

```bash
# 基于已锁定的 PRD 生成 UI 设计
ui-designer --prd .aisdd/workspaces/session_xxx/prd_final.lock.md

# 指定输出版本
ui-designer --prd prd_final.lock.md --version v1.1.0

# 增量更新（保留已有页面，新增指定页面）
ui-designer --prd prd_final.lock.md --incremental --pages "settings,profile"
```

### 工作流集成

```yaml
# 在 SDD 流程中的位置
workflow:
  - prd-generate      # 生成 PRD
  - prd-review        # 评审 PRD
  - ui-designer       # ← 生成 UI 设计（本 Skill）
  - tech-generate     # 基于 UI 设计生成技术方案
  - tech-review       # 评审技术方案
  - task-planner      # 任务拆分
```

---

## 注意事项

1. **版本管理**：每次修改 UI 设计必须更新版本号，保留历史版本
2. **HTML 原型**：生成的 HTML 是静态原型，不连接真实后端，使用模拟数据
3. **响应式优先**：默认采用移动优先的响应式设计
4. **无障碍支持**：考虑键盘导航、屏幕阅读器等无障碍需求
5. **性能考虑**：CSS 和 JS 文件需要合理拆分，避免单个文件过大
6. **前后端交互**：
   - 所有数据操作必须定义完整的 API 接口规范
   - 必须包含 loading、error、empty 三种状态的 UI 设计
   - **禁止使用 `alert()` / `confirm()` / `prompt()`，统一使用 Modal 模态框替代**
   - **Alert 提醒使用长方形模态框，支持多行提示语和详情折叠**
   - 考虑网络异常场景（超时、断网、服务器错误）
   - 表单提交需要防止重复提交
7. **错误处理**：
   - 用户操作反馈使用 Toast 轻提示（3秒自动消失）
   - 提醒通知使用 Alert 模态框（长方形设计，支持自定义提示语）
   - 严重错误使用 Modal 弹窗（需用户确认）
   - 页面级错误使用全屏错误页（带刷新按钮）
8. **登录认证**：
   - 需登录页面必须定义未登录时的跳转逻辑
   - 跳转登录页时携带当前 URL 作为 redirect 参数
   - 登录成功后自动返回原页面
9. **权限控制**：
   - 涉及权限的功能必须标注所需权限码（permission code）
   - 403 无权限时显示权限申请引导模态框
   - 权限模态框需包含：权限名称、申请流程图示、审批人信息、申请按钮
   - 提供权限申请链接或调用权限申请接口
