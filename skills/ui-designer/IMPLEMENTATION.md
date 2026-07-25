# UI Designer Skill 实现指南

## 文件结构

```
skills/ui-designer/
├── SKILL.md                     # Skill 定义文档
├── IMPLEMENTATION.md            # 本文件 - 实现指南
└── templates/                   # 模板文件目录
    ├── page-template.html       # HTML 页面模板
    ├── design-system.css        # CSS 设计系统模板
    ├── page.js                  # JavaScript 页面控制器模板
    └── ui-design-document.md    # UI 设计文档模板
```

## 如何集成到 AI-SDD 系统

### 1. 添加到 CLI 配置

在 `AI-SKILL-CLI.md` 中添加本 skill 的说明：

```markdown
## UI 设计生成 (ui-designer)

基于 PRD 生成完整的 UI 设计文档和可交互的 HTML 原型。

### 命令

```bash
# 基于已锁定的 PRD 生成 UI 设计
ai-sdd ui-designer --prd <prd_lock_file>

# 指定版本号
ai-sdd ui-designer --prd <prd_lock_file> --version v1.1.0

# 增量更新
ai-sdd ui-designer --prd <prd_lock_file> --incremental --pages "settings,profile"
```

### 输出

- `.aisdd/workspaces/{session}/ui_design/v{N}/ui_design.md` - 设计文档
- `.aisdd/workspaces/{session}/ui_design/v{N}/html/` - HTML 原型
- `.aisdd/workspaces/{session}/ui_design/v{N}/assets/` - 静态资源
```

### 2. 添加到安装脚本

在 `sdd-install.js` 中添加本 skill 的安装逻辑：

```javascript
const skills = [
  // ... 其他 skills
  {
    id: 'ui-designer',
    name: 'UI 设计生成',
    description: '基于 PRD 生成完整的 UI 设计文档和 HTML 原型',
    files: [
      '.claude/skills/ui-designer/SKILL.md',
      '.claude/skills/ui-designer/templates/'
    ]
  }
];
```

## 工作流程

### 标准流程

```
MRD 生成 → MRD 评审 → PRD 生成 → PRD 评审 → UI 设计 → 技术设计 → 开发
                              ↑
                        ui-designer 在此处执行
```

### 详细流程

1. **Phase 0: 需求解析**
   - 读取 PRD 文档
   - 提取功能点、页面需求、用户流程

2. **Phase 1: 页面结构定义**
   - 识别所有需要的页面
   - 定义页面层级关系
   - 输出页面清单

3. **Phase 2: 布局设计**
   - 为每个页面选择布局类型
   - 生成布局图（ASCII/SVG）
   - 定义响应式规则

4. **Phase 3: 交互设计**
   - 定义事件矩阵
   - 绘制状态流转图
   - 绘制页面跳转流程图

5. **Phase 4: 视觉规范**
   - 定义设计系统（色彩、字体、间距）
   - 定义组件规范
   - 生成主题配置

6. **Phase 5: HTML 原型生成**
   - 使用模板生成 HTML 文件
   - 生成 CSS 设计系统
   - 生成 JavaScript 交互代码

7. **Phase 6: 质量门禁**
   - 检查设计完整性
   - 检查代码规范性
   - 评分并输出报告

8. **版本锁定**
   - 生成版本目录
   - 创建锁定文件
   - 更新 CHANGELOG

## 模板变量说明

### HTML 模板变量

| 变量 | 说明 | 示例 |
|------|------|------|
| `{{PAGE_NAME}}` | 页面名称 | "用户管理" |
| `{{PAGE_ID}}` | 页面 ID | "users" |
| `{{PROJECT_NAME}}` | 项目名称 | "管理系统" |
| `{{LAYOUT_TYPE}}` | 布局类型 | "dashboard" |
| `{{NAV_ITEMS}}` | 导航项 HTML | `<li>...</li>` |

### CSS 模板变量

| 变量 | 说明 | 示例 |
|------|------|------|
| `{{PRIMARY_500}}` | 主色调 | "#2196F3" |
| `{{PROJECT_NAME}}` | 项目名称 | "管理系统" |
| `{{VERSION}}` | 版本号 | "v1.0.0" |

### JS 模板变量

| 变量 | 说明 | 示例 |
|------|------|------|
| `{{PageName}}` | 页面类名 | "UserManagement" |
| `{{PAGE_ID}}` | 页面 ID | "users" |
| `{{API_ENDPOINT}}` | API 端点 | "users" |

### 文档模板变量

| 变量 | 说明 |
|------|------|
| `{{VERSION}}` | 版本号 |
| `{{PRD_REF}}` | PRD 引用 |
| `{{GENERATED_AT}}` | 生成时间 |
| `{{PROJECT_NAME}}` | 项目名称 |
| `{{PAGE_TABLE}}` | 页面清单表格 |
| `{{PAGE_DETAILS}}` | 页面详情 |

## 扩展建议

### 1. 添加更多布局模板

可以添加以下布局类型：
- `gallery` - 画廊布局（图片展示）
- `kanban` - 看板布局（任务管理）
- `timeline` - 时间线布局
- `wizard` - 向导/步骤布局

### 2. 添加主题切换

支持生成多套主题：
- 浅色主题（默认）
- 深色主题
- 高对比度主题

### 3. 添加组件库集成

支持集成第三方组件库：
- Ant Design
- Element Plus
- Material UI

### 4. 添加动画规范

定义过渡动画：
- 页面切换动画
- 元素出现/消失动画
- 加载动画
- 微交互反馈

## 示例输出

### 文件结构示例

```
.aisdd/workspaces/session_xxx/ui_design/
├── ui_design.lock.md
├── CHANGELOG.md
└── v1.0.0/
    ├── ui_design.md
    ├── html/
    │   ├── index.html
    │   ├── login.html
    │   └── users.html
    └── assets/
        ├── css/
        │   ├── design-system.css
        │   ├── components/
        │   └── pages/
        ├── js/
        │   ├── design-system.js
        │   └── pages/
        └── icons/
```

### ui_design.lock.md 示例

```markdown
---
version: "v1.0.0"
locked_at: "2024-01-15T10:30:00Z"
locked_by: "ui-designer"
prd_ref: "prd_final.lock.md"
---

# UI 设计版本锁定

## 当前版本: v1.0.0

### 包含页面
- [x] 登录页 (login.html)
- [x] 首页/仪表盘 (index.html)
- [x] 用户管理 (users.html)

### 变更摘要
- v1.0.0: 初始版本，包含核心页面
```

## 注意事项

1. **版本管理**: 每次修改必须更新版本号，保留历史版本
2. **HTML 原型**: 使用模拟数据，不连接真实后端
3. **响应式优先**: 默认移动优先设计
4. **无障碍支持**: 考虑键盘导航和屏幕阅读器
5. **性能考虑**: 合理拆分 CSS/JS 文件
