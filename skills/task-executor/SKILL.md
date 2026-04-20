---
skillId: task-executor
name: 任务执行
version: 2.0.0
description: 并行调度子Agent,在独立隔离的Context Window中执行任务清单。支持断点续跑、精准上下文加载、TDD模式。每个任务只加载自己需要的最小文档切片。
trigger:
  - task_manifest.json 生成后自动触发
dependencies:
  - task-planner
output:
  - 修改后的源代码文件(已暂存)
  - 单元测试文件(已暂存)
  - task_state.json (更新后的运行状态)
tags: [execution, tdd, parallel, agent, checkpoint, resume, context-minimization]
---

# 任务执行 Skill

## 概述

任务执行 Skill 是整个 SDD/TDD 流程的核心执行环节。它负责**并行调度子 Agent**,在**独立隔离的 Context Window** 中执行任务清单。

> **v2.0 核心升级**:
> 1. **断点续跑(Checkpoint & Resume)**: 中断后读取 `task_state.json`,跳过已完成任务,从断点恢复
> 2. **精准上下文加载**: 使用 `PreciseContextResolver`,每个子Agent只接收文档切片而非全文
> 3. **心跳与超时检测**: 长时间无响应的任务自动判定为失败并触发重试

## 核心原则

### 1. 上下文隔离 + 最小化 ⭐ v2.0 强化

每个子 Agent 运行在独立的 Context Window 中:

```mermaid
flowchart LR
    subgraph "v1.0: 粗粒度上下文"
        A1["完整技术设计文档<br/>~1000行 / ~15K tokens"]
        A2["完整PRD或无<br/>~800行 / ~12K tokens"]
        A3["完整参考代码文件<br/>~500行 / ~8K tokens"]
        A4["全部编码规范<br/>~2000行 / ~5K tokens"]
        A1 --> B1["子Agent收到:<br/>~40K tokens<br/>大量噪声"]
    end
    
    subgraph "v2.0: 精准切片上下文"
        C1["技术设计切片(EP-001章节)<br/>~150行 / ~2K tokens"]
        C2["PRD切片(FR-001/002/007)<br/>~80行 / ~1K tokens"]
        C3["参考代码(仅目标函数)<br/>~50行 / ~0.8K tokens"]
        C4["相关编码规范(3条)<br/>~300行 / ~1K tokens"]
        C1 --> D1["子Agent收到:<br/>~5K tokens<br/>全都是强相关"]
    end
```

### 2. TDD 驱动

采用测试驱动开发模式:
- 先生成单测骨架(红灯)
- 再生成实现代码(绿灯)
- 最后检查测试通过

### 3. 并行执行 + 断点安全

基于任务依赖拓扑排序:
- 无依赖的任务并发执行
- 每个任务完成后立即写 checkpoint
- 中断后可从最近 checkpoint 恢复

## 执行流程

### Phase 0: 启动与状态恢复 ⭐ v2.0 新增

#### 0.1 加载输入

```yaml
必须加载:
  - .aisdd/workspaces/session_xxx/task_manifest.json (任务定义)
  - .aisdd/workspaces/session_xxx/task_state.json (运行状态,如存在)
```

#### 0.2 判断执行模式

```mermaid
flowchart TD
    A["启动 task-executor"] --> B["加载 manifest + state"]
    B --> C{state.json 存在?}
    
    C -- 否 --> MODE_A["🟢 全新执行模式<br/>从 Level 0 开始所有任务"]
    
    C -- 是 --> D{检查 state 完整性}
    D -- 不完整/损坏 --> MODE_B["🟡 部分恢复模式<br/>校验成功的任务跳过,<br/>其余从头执行"}
    
    D -- 完整 --> E{统计各状态数量}
    E --> F{有 in_progress 任务?}
    
    F -- 有 --> G{"心跳检查:<br/>last_heartbeat 距今多久?"}
    G -- "< 5分钟" --> MODE_C["🔵 断点恢复模式<br/>从中断位置继续"]
    G -- "> 5分钟" --> MODE_D["🟠 超时重跑模式<br/>标记failed,重新执行"]
    
    F -- 无 --> MODE_E["✅ 续跑模式<br/>跳过completed,<br/>从第一个pending层级开始"]
```

#### 0.3 快速校验已完成的任务

对于状态为 `success` 的任务,执行轻量级验证:

```python
def quick_verify_tasks(task_state: dict) -> tuple[list, list]:
    """
    对已完成的任务做快速校验
    返回: (verified_task_ids, need_rerun_task_ids)
    """
    verified = []
    rerun = []
    
    for task_id, state in task_state['task_states'].items():
        if state['status'] != 'success':
            continue
        
        # 执行checkpoint中定义的检查项
        checkpoint_ok = True
        for check in get_checkpoint_items(task_id):
            if check['type'] == 'file_exists':
                if not os.path.exists(check['path']):
                    checkpoint_ok = False
                    break
            elif check['type'] == 'function_exists':
                if not symbol_exists(check['path'], check['signature']):
                    checkpoint_ok = False
                    break
        
        if checkpoint_ok:
            verified.append(task_id)
            log(f"✅ {task_id}: 校验通过,跳过")
        else:
            rerun.append(task_id)
            log(f"⚠️ {task_id}: checkpoint失效,需要重跑")
            # 将状态重置为 pending
            reset_task_status(task_id, 'pending')
    
    return verified, rerun
```

### Phase 1: 逐层执行

#### 1.1 层级遍历

```python
async def execute_plan(manifest, state):
    """主执行循环"""
    resolver = PreciseContextResolver()  # v2.0 精准上下文解析器
    state_persister = StatePersister()   # 状态持久化器
    
    for level_idx, level_task_ids in enumerate(manifest['execution_order']):
        level_status = state.get('level_progress', {}).get(f'level_{level_idx}')
        
        # 检查该层级是否已完成
        if level_status and level_status['status'] == 'completed':
            log(f"Level {level_idx}: 已完成,跳过")
            continue
        
        # 过滤出本层需要执行的任务 (排除已成功/跳过的)
        tasks_to_execute = []
        for tid in level_task_ids:
            t_state = state['task_states'].get(tid, {})
            if t_state.get('status') in ('pending', 'failed', 'retry_pending'):
                tasks_to_execute.append(get_task_by_id(manifest, tid))
            elif t_state.get('status') == 'success':
                log(f"  {tid}: 已完成,跳过")
        
        if not tasks_to_execute:
            mark_level_completed(level_idx)
            continue
        
        # 并发执行本层任务
        log(f"Level {level_idx}: 执行 {len(tasks_to_execute)} 个任务...")
        results = await execute_level_parallel(tasks_to_execute, resolver, state_persister)
        
        # 更新状态
        for result in results:
            update_task_state(result, state)
        
        # 持久化状态 (每层完成后立即写入!)
        state_persister.persist(state)
        
        # 检查是否有失败
        failed = [r for r in results if r['status'] == 'failed']
        if failed and should_stop_on_failure():
            log("存在失败任务且达到停止条件,暂停执行")
            break
    
    return state
```

#### 1.2 单个任务的完整执行生命周期

```mermaid
sequenceDiagram
    participant M as 主调度器
    participant S as StatePersist
    participant R as ContextResolver
    participant A as 子Agent
    participant V as Validator
    participant F as 文件系统
    
    M->>S: 标记任务为 in_progress<br/>+ 写入 heartbeat
    M->>R: resolve(precise_context)
    R->>F: 读取文档切片 (仅指定章节)
    R->>F: 读取代码片段 (仅指定函数)
    R-->>M: 返回最小上下文 (~5K tokens)
    
    M->>A: 派发任务 + 精准上下文
    
    loop 心跳循环 (每30s)
        A->>S: 更新 heartbeat 时间戳
        A->>A: 执行任务...
    end
    
    alt TDD模式
        A->>A: Step1: 写测试骨架 (红灯)
        A->>A: Step2: 写实现代码 (绿灯)
        A->>A: Step3: 运行测试
    else 非TDD模式
        A->>A: 直接实现
    end
    
    A-->>M: 返回执行结果
    
    M->>V: validate(result, checkpoint_items)
    V->>F: 检查文件是否存在
    V->>F: 检查函数签名是否存在
    V-->>M: 校验结果
    
    alt 校验通过
        M->>S: 标记 success + 写入 checkpoint
    else 校验失败
        M->>S: 标记 failed + 记录错误信息
        M->>M: 判断是否重试?
    end
```

### Phase 2: 子Agent调用 — 精准上下文版 ⭐ v2.0 核心

#### 2.1 子Agent Prompt 模板 (v2.0)

```markdown
## 📋 任务执行指令

**任务ID**: {{task_id}}
**任务标题**: {{title}}
**类型**: {{type}} | **层级**: {{layer}}
**关联入口**: {{entry_point_id}}

---

### 📝 你的任务

{{description}}

---

### 📚 只读上下文 (Precise Context)

以下是你需要的**全部上下文**,不要自行搜索或加载其他文件。

#### 📄 技术设计文档切片

{{#each doc_slices}}
--- 来源: {{this.source}} ---
{{this.content}}
*包含章节: {{this.sections}}*
{{/each}}

#### 📋 PRD 需求切片

{{#each prd_slices}}
--- 需求条目: {{this.fr_id}} ---
{{this.content}}
{{/each}}

#### 💻 参考代码

{{#each code_references}}
--- 文件: {{this.path}} (关注: {{this.focus}}) ---
```go
{{this.focused_content}}
```
*引用原因: {{this.reason}}*
{{/each}}

#### 📖 编码规范

{{#each rules}}
--- 规范: {{this.rule_id}} ---
{{this.content}}
{{/each}}

#### 🧠 知识库引用

{{#each knowledge_snippets}}
--- UUID: {{this.uuid}} ---
{{this.content}}
{{/each}}

---

### ✅ 输出约束

**必须产出/修改的文件**:
{{#each output_constraints.files}}
- `{{this}}`
{{/each}}

**必须实现的函数/接口**:
{{#each output_constraints.must_implement}}
- `{{this}}`
{{/each}}

**必须处理的场景**:
{{#each output_constraints.must_handle_scenarios}}
1. {{this}}
{{/each}}

**禁止出现的模式**:
{{#each output_constraints.forbidden_patterns}}
- ❌ {{this}}
{{/each}}

---

### 🔧 执行步骤

{{#if test_required}}
#### TDD 模式

**Step 1 — 红灯**: 创建测试文件
创建 `{{test_file_path}}`,编写以下测试用例:
{{#each test_cases}}
- `Test{{this.name}}`: {{this.description}}
{{/each}}

运行测试确认红灯❌ (预期失败)

**Step 2 — 绿灯**: 创建实现文件
创建 `{{impl_file_path}}`,实现上述函数使测试通过。

**Step 3 — 验证**: 运行测试
执行: `{{test_command}}`
确保全部通过 ✅
{{else}}

#### 直接实现模式

直接创建/修改实现文件,满足输出约束即可。

运行编译/类型检查确认无误。
{{/if}}

---

### ⚠️ 重要规则

1. **只使用上面提供的上下文**,不要读取其他文件
2. **严格按照输出约束产出**,不要多也不要少
3. **保持与参考代码一致的风格**
4. **完成后列出所有修改的文件路径**
```

#### 2.2 ContextResolver 实现

```python
class PreciseContextResolver:
    """
    v2.0 精准上下文解析器
    原则: 能不加载的就不加载,能切片就不给全文
    """
    
    def __init__(self, workspace_path: str):
        self.workspace = workspace_path
        self._doc_cache = {}  # 文档缓存,避免重复读取
    
    def resolve(self, precise_context: dict) -> dict:
        """解析精准上下文,返回可直接注入Prompt的内容"""
        
        result = {
            'doc_slices': [],
            'prd_slices': [],
            'code_references': [],
            'rules': [],
            'knowledge_snippets': [],
            'total_tokens_estimate': 0
        }
        
        # 1. 解析文档切片
        for slice_def in precise_context.get('doc_slices', []):
            source = slice_def['source']
            sections = slice_def['sections']
            
            content = self._load_and_slice(source, sections)
            
            result['doc_slices'].append({
                'source': source,
                'sections': sections,
                'content': content,
                'token_count': self._count_tokens(content),
                'reason': slice_def.get('reason', '')
            })
        
        # 2. 解析 PRD 切片 (如果 doc_slices 中有 prd 来源则合并,否则单独处理)
        for slice_def in precise_context.get('prd_slices', []):
            content = self._load_and_slice(slice_def['source'], slice_def['sections'])
            result['prd_slices'].append({
                'fr_id': slice_def.get('fr_id', ''),
                'content': content,
                'token_count': self._count_tokens(content)
            })
        
        # 3. 解析代码引用 (提取关注的区域)
        for ref in precise_context.get('code_references', []):
            focused = self._extract_code_focus(ref['path'], ref['focus'])
            result['code_references'].append({
                'path': ref['path'],
                'focus': ref['focus'],
                'focused_content': focused,
                'reason': ref.get('reason', ''),
                'token_count': self._count_tokens(focused)
            })
        
        # 4. 加载规范
        for rule_id in precise_context.get('rules', []):
            rule_content = self._load_rule(rule_id)
            result['rules'].append({
                'rule_id': rule_id,
                'content': rule_content,
                'token_count': self._count_tokens(rule_content)
            })
        
        # 5. 加载知识库片段
        for snippet in precise_context.get('knowledge_snippets', []):
            kb_content = self._load_knowledge(snippet['uuid'])
            result['knowledge_snippets'].append({
                'uuid': snippet['uuid'],
                'content': kb_content,
                'token_count': self._count_tokens(kb_content)
            })
        
        # 6. 统计总Token数
        result['total_tokens_estimate'] = sum(
            s['token_count'] 
            for s in result['doc_slices'] + result['prd_slices'] 
            + result['code_references'] + result['rules'] 
            + result['knowledge_snippets']
        )
        
        # 7. 安全检查: 如果Token数超过阈值,发出警告
        MAX_SAFE_TOKENS = 8000  # 单任务最大安全Token数
        if result['total_tokens_estimate'] > MAX_SAFE_TOKENS:
            logger.warning(
                f"⚠️ Task 上下文 Token 数 ({result['total_tokens_estimate']}) "
                f"超过安全阈值 ({MAX_SAFE_TOKENS}), 请考虑进一步细化切片"
            )
        
        return result
    
    def _load_and_slice(self, source: str, sections: list) -> str:
        """加载文档并按章节切片"""
        # 缓存检查
        if source not in self._doc_cache:
            full_text = self._read_file(source)
            self._doc_cache[source] = self._parse_sections(full_text)
        
        parsed = self._doc_cache[source]
        
        # 提取指定章节
        slices = []
        for section_pattern in sections:
            matched = self._find_section(parsed, section_pattern)
            if matched:
                slices.append(matched)
            else:
                logger.warning(f"⚠️ 未找到章节: {section_pattern} 在 {source}")
                slices.append(f"[⚠️ 章节 '{section_pattern}' 未找到]")
        
        return '\n\n'.join(slices)
    
    def _extract_code_focus(self, file_path: str, focus: str) -> str:
        """从代码文件中提取关注的函数/结构体"""
        full_text = self._read_file(file_path)
        
        # 方法1: AST 解析 (精确但语言相关)
        extracted = self._try_ast_extraction(full_text, focus)
        if extracted:
            # 自动收集必要的import
            imports = self._extract_imports(full_text, extracted)
            return imports + '\n\n' + extracted
        
        # 方法2: 正则匹配 (通用但可能不够精确)
        extracted = self._regex_extract(full_text, focus)
        if extracted:
            imports = self._extract_imports(full_text, extracted)
            return imports + '\n\n' + extracted
        
        # 兜底: 返回前N行 (至少给点上下文)
        logger.warning(f"无法提取焦点区域 '{focus}' from {file_path}, 返回前100行")
        return full_text[:100] + "\n\n... (文件截断, 仅显示前100行)"
    
    def _parse_sections(self, markdown_text: str) -> dict:
        """将Markdown文档解析为 {section_key: content} 的字典"""
        sections = {}
        current_key = None
        current_lines = []
        
        for line in markdown_text.split('\n'):
            # 匹配Markdown标题
            header_match = re.match(r'^(#{1,6})\s+(.+)', line)
            if header_match:
                # 保存上一个section
                if current_key:
                    sections[current_key] = '\n'.join(current_lines).strip()
                
                level = len(header_match.group(1))
                title = header_match.group(2).strip()
                current_key = f"{title}"  # 可加上编号作为key
                current_lines = [line]
            else:
                if current_key:
                    current_lines.append(line)
        
        # 最后一个section
        if current_key:
            sections[current_key] = '\n'.join(current_lines).strip()
        
        return sections
```

### Phase 3: Checkpoint 与状态持久化 ⭐ v2.0 核心

#### 3.1 任务级 Checkpoint

每个任务完成后立即执行:

```python
class StatePersister:
    """状态持久化管理器"""
    
    def __init__(self, state_file_path: str):
        self.state_path = state_file_path
        self._lock = threading.Lock()
    
    def on_task_start(self, task_id: str, state: dict):
        """任务开始时"""
        with self._lock:
            state['task_states'][task_id] = {
                'status': 'in_progress',
                'started_at': datetime.utcnow().isoformat(),
                'attempts': state['task_states'].get(task_id, {}).get('attempts', 0) + 1,
                'last_heartbeat': datetime.utcnow().isoformat(),
                'resume_info': None
            }
            self._persist(state)
    
    def on_heartbeat(self, task_id: str, step_info: str, state: dict):
        """心跳更新 (子Agent定期调用)"""
        with self._lock:
            if task_id in state['task_states']:
                ts = state['task_states'][task_id]
                ts['last_heartbeat'] = datetime.utcnow().isoformat()
                ts['resume_info'] = {
                    'step': step_info.get('current_step'),
                    'completed_steps': step_info.get('completed_steps', []),
                    'remaining_steps': step_info.get('remaining_steps', []),
                    'context_snapshot': step_info.get('context_snapshot', '')
                }
                # 每10次心跳持久化一次 (避免IO过于频繁)
                if random.random() < 0.1:
                    self._persist(state)
    
    def on_task_complete(self, task_id: str, result: dict, state: dict):
        """任务成功完成"""
        with self._lock:
            task_state = state['task_states'][task_id]
            task_state['status'] = 'success'
            task_state['completed_at'] = datetime.utcnow().isoformat()
            task_state['duration_ms'] = self._calc_duration(task_state)
            task_state['outputs'] = {
                'files_modified': result.get('files_modified', []),
                'functions_added': result.get('functions_added', []),
                'tests_passed': result.get('tests_passed')
            }
            task_state['checkpoint'] = {
                'verified_at': datetime.utcnow().isoformat(),
                'all_checks_passed': True,
                'check_results': result.get('check_results', [])
            }
            task_state['resume_info'] = None  # 清除恢复信息
            
            # 更新全局统计
            state['execution_status']['completed'] += 1
            state['execution_status']['pending'] -= 1
            state['execution_status']['last_updated_at'] = datetime.utcnow().isoformat()
            
            self._persist(state)
    
    def on_task_failed(self, task_id: str, error: str, state: dict, can_retry: bool):
        """任务失败"""
        with self._lock:
            task_state = state['task_states'][task_id]
            max_attempts = get_max_attempts(task_id)
            
            if can_retry and task_state['attempts'] < max_attempts:
                task_state['status'] = 'retry_pending'
                task_state['last_error'] = error
            else:
                task_state['status'] = 'failed'
                task_state['last_error'] = error
                state['failure_log'].append({
                    'task_id': task_id,
                    'error': error,
                    'attempts': task_state['attempts'],
                    'timestamp': datetime.utcnow().isoformat()
                })
            
            self._persist(state)
    
    def _persist(self, state: dict):
        """原子性写入状态文件"""
        # 先写临时文件,再rename (防止写到一半崩溃导致损坏)
        temp_path = self.state_path + '.tmp'
        with open(temp_path, 'w', encoding='utf-8') as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
        os.rename(temp_path, self.state_path)
```

#### 3.2 Checkpoint 校验逻辑

```python
class CheckpointValidator:
    """断点校验器"""
    
    def validate(self, task: dict, result: dict) -> tuple[bool, list]:
        """
        校验任务输出是否符合 checkpoint 定义
        返回: (是否通过, 错误列表)
        """
        errors = []
        checkpoint = task.get('checkpoint', {})
        
        if not checkpoint.get('enabled', True):
            return True, []  # 未启用checkpoint,默认通过
        
        for check_item in checkpoint.get('check_items', []):
            check_type = check_item['type']
            
            try:
                if check_type == 'file_exists':
                    path = check_item['path']
                    if not os.path.exists(path):
                        errors.append(f"文件不存在: {path}")
                    elif os.path.getsize(path) == 0:
                        errors.append(f"文件为空: {path}")
                
                elif check_type == 'function_exists':
                    path = check_item['path']
                    signature = check_item['signature']
                    strict = check_item.get('strict', False)
                    
                    if not os.path.exists(path):
                        errors.append(f"源文件不存在: {path}")
                    elif not self._symbol_exists(path, signature, strict):
                        errors.append(f"函数/接口不存在: {signature} 在 {path}")
                
                elif check_type == 'test_passes':
                    path = check_item['path']
                    # 注意: 这里不做实际测试运行(由子Agent负责)
                    # 只检查测试文件是否存在且非空
                    if not os.path.exists(path):
                        errors.append(f"测试文件不存在: {path}")
                
                elif check_type == 'compilation_success':
                    # 由子Agent在执行过程中保证
                    pass
                    
            except Exception as e:
                errors.append(f"校验异常 [{check_type}]: {str(e)}")
        
        return len(errors) == 0, errors
```

### Phase 4: 冲突处理与合并

`Integration Merger` 合并所有通过验证的代码变更:

```python
class IntegrationMerger:
    def merge(self, results: list) -> tuple[bool, list]:
        merged_files = {}
        conflicts = []
        
        for result in results:
            if result['status'] != 'success':
                continue
                
            for file_path, content in result.get('file_contents', {}).items():
                if file_path in merged_files:
                    # 尝试自动合并
                    merge_result = self._try_auto_merge(
                        merged_files[file_path], 
                        content,
                        result['task_id']
                    )
                    if merge_result['conflicted']:
                        conflicts.append({
                            'file': file_path,
                            'tasks': [merge_result['existing_task'], result['task_id']],
                            'type': 'need_manual_resolution'
                        })
                    else:
                        merged_files[file_path] = merge_result['merged_content']
                else:
                    merged_files[file_path] = content
        
        return len(conflicts) == 0, conflicts
```

## 执行状态管理

### 完整状态机

```mermaid
stateDiagram-v2
    [*] --> pending: 任务创建 / 从manifest加载
    pending --> in_progress: 开始执行
    in_progress --> success: 校验通过 → checkpoint写入
    in_progress --> failed: 校验失败 或 执行异常
    failed --> retry_pending: attempts < max_attempts
    retry_pending --> in_progress: 重试执行 (保留上次resume_info)
    failed --> [*]: attempts >= max_attempts → 需人工介入
    success --> skipped: 恢复执行时快速校验通过
    skipped --> [*]
    in_progress --> timed_out: 心跳超时 (>5min无更新)
    timed_out --> retry_pending: 自动转为待重试
```

### 执行报告示例

```json
{
  "plan_id": "refund-20260419",
  "execution_mode": "resumed",
  "resumed_from_level": 4,
  "skipped_completed_tasks": 9,
  
  "execution_summary": {
    "total_tasks": 16,
    "completed": 15,
    "failed": 1,
    "pending": 0,
    "total_duration_sec": 342,
    "avg_task_duration_sec": 21.4,
    "parallelism_utilized": 3.2
  },
  
  "context_efficiency": {
    "avg_tokens_per_task": 4800,
    "max_tokens_per_task": 7200,
    "min_tokens_per_task": 2100,
    "estimated_total_saved_tokens": 152000,
    "savings_vs_full_context": "73%"
  },
  
  "task_results": [
    {
      "task_id": "T07",
      "status": "success",
      "duration_sec": 18,
      "tokens_used": 5200,
      "files_modified": ["internal/refund/service/refund_service.go"],
      "tests_passed": true,
      "coverage": "87%",
      "checkpoint_verified": true
    },
    {
      "task_id": "T13",
      "status": "failed",
      "error": "MQ client mock配置缺失,无法完成Consumer测试",
      "attempts": 2,
      "needs_human_intervention": true
    }
  ],
  
  "conflicts": []
}
```

## 配置项

在 `.aisdd/config.md` 中可配置:

```markdown
## 任务执行配置
- **最大并行数**: 4
- **单个任务最大重试次数**: 2
- **心跳间隔(秒)**: 30
- **心跳超时阈值(秒)**: 300 (5分钟无心跳视为超时)
- **单任务Token上限**: 8000 (超过则警告)
- **断点续跑**: true (默认开启)
- **快速校验**: true (恢复时对已完成任务做轻量验证)
- **状态持久化频率**: every_task (每个任务完成后) / every_level (每层完成后)
```

## 注意事项

1. **上下文最小化是硬约束**: 子Agent收到的上下文不应超过 8K tokens,否则质量会下降
2. **状态持久化是安全的**: 使用 write-to-temp + rename 模式,防止写到一半崩溃
3. **幂等性是前提**: 所有任务必须是幂等的——重复执行不会产生副作用
4. **心跳是必须的**: 子Agent必须定期更新 heartbeat,否则会被判定为超时
5. **恢复优先于重跑**: 中断后优先尝试恢复,只有确定无法恢复时才重跑

## 相关 Skill

- **前置 Skill**: [task-planner](../task-planner/SKILL.md) - 提供任务清单和精准上下文定义
- **后续 Skill**: 
  - [e2e-generator](../e2e-generator/SKILL.md) - 生成 E2E 测试
  - [delivery-and-archive](../delivery-and-archive/SKILL.md) - 交付与归档
