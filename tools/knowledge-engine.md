# Knowledge Engine 本地证据层

`knowledge-init` 负责理解和撰写知识；本工具负责把生成依据、过期判定和影响范围变成可重复验证的本地数据。它只使用 Node.js 标准库，不上传源码，也**不会自动重写知识正文**。

## 使用

```bash
node tools/knowledge-engine.js scan /path/to/project
node tools/knowledge-engine.js diff /path/to/project
node tools/knowledge-engine.js validate /path/to/project
node tools/knowledge-engine.js cards /path/to/project
node tools/knowledge-engine.js search /path/to/project --query "订单 HTTP 入口"
node tools/knowledge-engine.js profile /path/to/project
# 审阅并补全 .aisdd/knowledges/service-map.json 后：
node tools/knowledge-engine.js render /path/to/project
node tools/knowledge-engine.js update /path/to/project --dry-run
```

数据保存在目标项目的 `.aisdd/knowledges/.engine/`：

- `manifest.json`：文件 SHA-256、轻量符号/入口事实、Git HEAD 与知识页来源映射；
- `impact-report.json`：自上一次扫描后变更的文件与受影响知识页；
- `cards.json`：由模块文档 `kb_card` 与 `source_files` 派生的独立知识卡及哈希证据。

`search --query` 是无模型、本地可解释的检索降级通道：按路径关键词、符号、HTTP/RPC/MQ/定时入口、导入依赖和知识卡五路召回，并在结果中返回文件哈希与知识卡的来源证据。语义向量检索仍应作为可选 Provider 接入，不能把外部 embedding 服务作为默认前提。

需要语义召回时，可在明确同意代码摘要离开本机后配置 OpenAI-compatible embedding 服务：

```bash
export KNOWLEDGE_EMBEDDING_URL="https://provider.example/v1/embeddings"
export KNOWLEDGE_EMBEDDING_MODEL="text-embedding-model"
export KNOWLEDGE_EMBEDDING_API_KEY="..."
node .aisdd/bin/knowledge-engine.js embed .
```

它只提交已确认 Knowledge Card 的标题和摘要，不提交完整源码；生成的向量保存为 `.engine/embeddings.json`，可由后续 Agent/检索服务与本地关键字、符号和依赖召回融合。

## 独立服务定位与运行图

`profile` 根据扫描到的 HTTP、RPC、MQ、定时任务入口创建 `.aisdd/knowledges/service-map.json` 草稿；它把发现结果明确标为 `discovered`，不会推断跨服务业务关系。补充并确认服务所属 App、负责/不负责的边界、外部依赖及每个流程步骤后，执行 `render`，生成可直接浏览的 `.aisdd/knowledges/visualizations/service-runtime-map.html`。

最小的已确认流程示例：

```json
{
  "name": "创建订单",
  "status": "confirmed",
  "trigger": { "type": "http", "label": "POST /orders", "evidence": "src/OrderController.java:42" },
  "steps": [
    { "type": "service", "label": "校验订单并持久化", "evidence": ["src/OrderService.java:66"] },
    { "type": "mq-producer", "label": "发布 order.created", "evidence": ["src/OrderEventPublisher.java:18"] }
  ]
}
```

`validate` 对缺失元数据、来源文件、相对链接、未闭合 Mermaid fence 和明显私钥特征给出结果；只有错误会返回非零状态。默认跳过 `.git`、构建目录、依赖目录、`.env` 与疑似密钥文件，单文件读取上限为 1 MiB。

## CI 建议

在 PR 中先运行 `diff` 与 `validate`，把 `impact-report.json` 作为审阅附件；知识页更新后再运行 `scan` 和 `cards` 提交新 manifest。这样不会在 `git commit` 中静默重写 Agent 文档。
