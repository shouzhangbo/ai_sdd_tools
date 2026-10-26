# Spring WebFlux（Reactive）开发规范 — 研究笔记 / 规则候选集

> **用途**：为 AI 编码助手生成机器可消费的 Spring WebFlux 反应式开发规范提供研究底稿。每条规则含：严重级别、规则、失败模式（why）、❌ 反例、✅ 正例、来源 URL。
> **基线**：Spring Framework 6.x / Spring Boot 3.x / Project Reactor 3.6+ / Java 17+。
> **调研时间**：2026-10。一手来源：docs.spring.io（6.1.x 文档源文件逐条核对）、projectreactor.io Reactor Reference（reactor-core 仓库 docs 源文件核对）、r2dbc.io、r2dbc-pool / BlockHound / reactor-netty / spring.io 官方博客（curl 全文提取）。
> **注**：docs.spring.io "latest" 已指向 Spring 7.x，本文引用内容均以 6.1.x 分支文档源（framework-docs adoc）核对过，6.x 与 3.x Boot 文档锚点一致。

---

## 0. 调研要点摘要（写给规则作者的上下文）

1. Spring 官方对"是否选 WebFlux"的态度非常保守（原文）：
   - "If you have a Spring MVC application that works fine, there is no need to change. Imperative programming is the easiest way to write, understand, and debug code."（Framework 参考文档 §Applicability）
   - "If you have blocking persistence APIs (JPA, JDBC) or networking APIs to use, Spring MVC is the best choice for common architectures at least."
   - "If you have a large team, keep in mind the steep learning curve… we expect that, for a wide range of applications, the shift is unnecessary."
   - "Reactive and non-blocking generally do not make applications run faster… The key expected benefit is the ability to scale with a small, fixed number of threads and less memory."
   来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html
2. 线程模型原文：WebFlux/Netty "use a small, fixed-size thread pool (event loop workers) to handle requests"；vanilla WebFlux 服务器 = 1 个 accept 线程 + 约 CPU 核数个 event-loop 线程。Reactor Netty 默认 worker 数 `max(availableProcessors, 4)`，用系统属性 `reactor.netty.ioWorkerCount` 覆盖（常量 `ReactorNetty.IO_WORKER_COUNT = "reactor.netty.ioWorkerCount"`，`LoopResources.DEFAULT_IO_WORKER_COUNT`）。
   来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html#webflux-concurrency-model ；https://github.com/reactor/reactor-netty/blob/main/reactor-netty-core/src/main/java/reactor/netty/resources/LoopResources.java
3. "Blocking is the enemy" 的失败案例：event loop 线程被阻塞 → 吞吐坍塌（jdriven 实测文章 "Spring WebFlux: reactor meltdown"，https://jdriven.com/blog/2020/10/Spring-WebFlux-reactor-meltdown-slow-responses ）。
4. 阻塞的官方逃生门：`Mono.fromCallable(...).subscribeOn(Schedulers.boundedElastic())`（Reactor FAQ "How Do I Wrap a Synchronous, Blocking Call?"）。boundedElastic 默认上限 = CPU×10 线程、100 000 排队任务、空闲 60s 回收；Reactor 3.6+ 可设 `-Dreactor.schedulers.defaultBoundedElasticOnVirtualThreads=true`（Java 21+）切换为 virtual-thread-per-task 实现。
   来源：https://projectreactor.io/docs/core/release/reference/#schedulers 、https://projectreactor.io/docs/core/release/reference/#faq.wrap-blocking
5. 在 `Schedulers.parallel()/single()`（线程实现 `NonBlocking` 标记接口）上调用 `block()` 会直接抛 `IllegalStateException`——这是框架自带的"卫兵"；更深层检测用 BlockHound（"Java agent to detect blocking calls from non-blocking threads"）。
6. 虚拟线程之争（两边都有官方出处）：
   - Spring 官方博客（2023-10，Andy Wilkinson/团队《Runtime efficiency with Spring》）："For typical web scenarios, we expect Virtual Threads to become a common choice with Spring MVC as a lean web server stack… WebFlux server on the other hand provides an optimized reactive stack as an ideal fit with a Netty I/O setup, delivering equivalent runtime benefits through a different programming model." 同时指出：应用级并发编排（scatter-gather、streaming、backpressure、RSocket）"WebFlux and reactive APIs like Reactor have an unmatched added value for the time being"。原文还提醒 JDBC 驱动 synchronized pinning 风险。
     来源：https://spring.io/blog/2023/10/16/runtime-efficiency-with-spring
   - Mark Paluch《Embracing Virtual Threads》（2022-10）："I/O-intensive applications are the primary ones that benefit from Virtual Threads if they were built to use blocking I/O"；"ReactiveX-style APIs remain a powerful way to compose concurrent logic and a natural way for dealing with streams… processing infinite streams using Virtual Threads purely remains a challenge."；pinning："only when those [synchronized] blocks contain blocking code"。
     来源：https://spring.io/blog/2022/10/11/embracing-virtual-threads
   - Boot 开关：`spring.threads.virtual.enabled=true`（需 Java 21+）。来源：https://docs.spring.io/spring-boot/reference/features/spring-application.html
7. Reactor Kafka 已于 2025-05 停止维护（1.3 为最后 minor，将从 Reactor BOM 移除；Spring for Apache Kafka 的 Reactive template 同样弃用）。规范应改为：Kafka 反应式消费优先使用 Spring for Apache Kafka 的非阻断模板/`reactive` 适配，或将原生 client 包装为 `Flux` 并用 `publishOn(boundedElastic)`。
   来源：https://spring.io/blog/2025/05/20/reactor-kafka-discontinued ；https://github.com/reactor/reactor-kafka （README NOTICE）
8. R2DBC 官方定位："In contrast to the blocking nature of JDBC, R2DBC allows you to work with SQL databases using a reactive API… move from the classic 'one thread per connection' model"（https://r2dbc.io ）。Spring 参考文档：`ConnectionFactoryProvider` "lets a container or a framework hide connection pooling… A popular implementation is R2DBC Pool (r2dbc-pool). Implementations in the Spring distribution are meant only for testing purposes and do not provide pooling."（https://docs.spring.io/spring-framework/reference/data-access/r2dbc.html ）r2dbc-pool 默认 `maxSize=10`（`ConnectionPoolConfiguration.Builder.DEFAULT_SIZE=10`，maxIdleTime 默认 30min）：https://github.com/r2dbc/r2dbc-pool/blob/main/src/main/java/io/r2dbc/pool/ConnectionPoolConfiguration.java
9. 内存/背压官方口径：控制器返回 `Flux` 时 "elements are streamed as they come and are not buffered… If an error happens while an element is encoded to JSON, the response might have been written to and committed already… Controllers can then return a `Flux<List<B>>`; Reactor provides `Flux#collectList()`"（https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/return-types.html ）。codec 缓冲上限 `maxInMemorySize`（默认 256KB，`spring.codec.max-in-memory-size`）：https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html#webflux-codecs
10. SSE 心跳官方建议："When streaming to the HTTP response (text/event-stream, application/x-ndjson), it is important to send data periodically, in order to reliably detect a disconnected client sooner"（同上 #webflux-codecs-streaming）。
11. MDC/日志：WebFlux 参考文档明言 "In WebFlux, a single request can be run over multiple threads and the thread ID is not useful for correlating log messages"（#webflux-logging）。解法 = Reactor `Context` + `io.micrometer:context-propagation`（`Hooks.enableAutomaticContextPropagation()`，Boot 中 `spring.reactor.context-propagation=auto`；`ThreadLocalAccessor`/`ContextSnapshot`/`ContextRegistry`），Boot 侧再配合 tracing 把 traceId 写入关联字段。
    来源：https://projectreactor.io/docs/core/release/reference/#context.mdc 、https://projectreactor.io/docs/core/release/reference/#context-propagation 、https://github.com/micrometer-metrics/context-propagation/blob/main/README.md
12. 错误处理总纲（Reactor Reference §Handling Errors）："errors are terminal events"；"any error in a reactive sequence is a terminal event… converts onError into the start of a new sequence"；未定义 `onError` 的 `subscribe()` 会抛 `UnsupportedOperationException`；`retry` 通过 re-subscribe 实现；`retryWhen(Retry.backoff(...))` 是标准退避姿势；"Simply completing the companion [in retryWhen] would effectively swallow an error"。
    来源：https://projectreactor.io/docs/core/release/reference/#error.handling 、#faq.exponentialBackoff
13. zip 空完成的坑（FAQ）："`Mono<Void>` is empty for all intents and purposes" ⇒ `zipWith/zipWhen` 可能永不触发；需 `defaultIfEmpty/switchIfEmpty/singleOptional`。来源：https://projectreactor.io/docs/core/release/reference/#faq.monoThen
14. Hot/Cold 与 share/replay：Reactor Reference §Hot Versus Cold、§ConnectableFlux（`publish()` 会转发各订阅者需求、任一订阅者 demand=0 时暂停；`refCount` 断开重订阅；`replay` 缓冲有界可配）。来源：https://projectreactor.io/docs/core/release/reference/#reactive.hotCold 、#advanced-broadcast-multiple-subscribers-connectableflux
15. 测试：StepVerifier（`expectNext/verifyComplete/thenAwait`；`withVirtualTime(() -> ...)` 必须惰性创建流，"avoid instantiating the Flux or Mono outside the Supplier"）。来源：https://projectreactor.io/docs/core/release/reference/#reactive-test
16. `WebTestClient`（无需真实端口）与 `@WebFluxTest` 切片：https://docs.spring.io/spring-framework/reference/web/webflux-test.html 、https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html

---

## 1. 架构选型与线程模型（WF-01 ~ WF-07）

### WF-01【强制】选型评审：只有"高并发 I/O + 端到端非阻塞依赖"同时成立时才允许引入 WebFlux
- **规则**：新增服务选择 WebFlux 前必须声明：①预期并发连接数/延迟构成（慢 I/O、扇出）；②全链路依赖均为非阻塞（R2DBC、WebClient、反应式 MQ）；③团队具备 Reactor 能力。三者缺一，默认选 Spring MVC。
- **Why**：官方原文 "If you have blocking persistence APIs (JPA, JDBC) or networking APIs… Spring MVC is the best choice… you would not be making the most of a non-blocking web stack"；且 "the shift is unnecessary" 对多数应用成立。错误选型=全站背上最贵的编程模型却拿不到收益。
- ❌ 新项目脚手架直接 `spring-boot-starter-webflux`，仓库里继续用 `spring-boot-starter-data-jpa` + `JdbcTemplate`。
- ✅ 决策文档写明：`WebFlux` 仅当 IO-bound 高并发；CRUD/JPA/后台管理 → `spring-boot-starter-web`；Java 21+ 可用 MVC+虚拟线程（见 WF-02）。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html （§Applicability、§Performance）

### WF-02【参考】把 MVC + 虚拟线程作为 WebFlux 的显式替代项，按场景二分
- **规则**：Java 21+ 时：目的只是"消除等待线程占用、提高吞吐"（阻塞式远程调用、JDBC）→ `spring.threads.virtual.enabled=true` + MVC；需要流式/背压/scatter-gather 组合编排/长连接多路复用 → WebFlux。两者可混用（MVC 控制器可返回 Reactor 类型，走 Servlet async）。
- **Why**：Spring 官方 2023 定性："We, on purpose, chose to have distinct blocking and reactive stacks… Spring MVC on a Servlet container is ideally positioned for Virtual Threads as an appealing solution… For such a use case, WebFlux and reactive APIs like Reactor have an unmatched added value for the time being." 这是规范里必须保留的"争议点"，两边出处都要给。
- ❌ 为"性能提升"把稳定 MVC 应用整体重写为 WebFlux（官方："Reactive and non-blocking generally do not make applications run faster"）。
- ✅ 网关/推送/SSE/大扇出聚合 → WebFlux；典型业务 CRUD → MVC + `spring.threads.virtual.enabled=true`（并检查 JDBC 驱动无 `synchronized` 内阻塞导致的 pinning）。
- 来源：https://spring.io/blog/2023/10/16/runtime-efficiency-with-spring 、https://spring.io/blog/2022/10/11/embracing-virtual-threads 、https://docs.spring.io/spring-boot/reference/features/spring-application.html

### WF-03【强制】禁止在请求处理路径上执行任何阻塞调用
- **规则**：Controller/Service/Repository 的响应式链中禁止：JDBC/JPA、`Thread.sleep`、`InputStream.read`、同步 `RestTemplate/HttpClient`、`BlockingQueue.take`、`CountDownLatch.await`、`CompletableFuture.join`、`Mono.block()` 及任何 synchronized IO。
- **Why**：WebFlux 假设 "applications do not block"，event loop 线程仅 ~CPU 核数个；一次阻塞把整条线程上所有连接停摆，实测即 "reactor meltdown" 吞吐雪崩。
- ❌
  ```java
  @GetMapping("/order/{id}")
  public Mono<Order> get(@PathVariable String id) {
      Order o = jdbcTemplate.queryForObject(SQL, ..., Order.class); // 阻塞 event loop
      return Mono.just(o);
  }
  ```
- ✅ 要么换 R2DBC（`databaseClient.sql(...).fetch().one()`），要么按 WF-04 逃生门包装。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html#webflux-concurrency-model 、https://jdriven.com/blog/2020/10/Spring-WebFlux-reactor-meltdown-slow-responses

### WF-04【强制】不可避免的阻塞调用必须整体切到 `Schedulers.boundedElastic()`
- **规则**：唯一许可姿势：`Mono.fromCallable(blockingCall).subscribeOn(Schedulers.boundedElastic())`；`subscribeOn` 必须紧跟源，其后不得再叠加多个 `subscribeOn`。禁止 `elastic()`（无上限）与 `parallel()/single()` 上跑阻塞。
- **Why**：Reactor FAQ 官方模式；boundedElastic 专门 "give a blocking process its own thread… while also ensuring that there is a limit"（默认 CPU×10 线程、100k 排队任务、空闲 60s 回收）。在 parallel/single（`NonBlocking` 线程）上 `block()` 直接抛 `IllegalStateException`。
- ❌ `return legacySdk.call().block();`（在 Netty 线程上 block，自锁或抛错）。
- ✅
  ```java
  return Mono.fromCallable(() -> legacySdk.call())
             .subscribeOn(Schedulers.boundedElastic());
  ```
- 来源：https://projectreactor.io/docs/core/release/reference/#faq.wrap-blocking 、#schedulers

### WF-05【强制】CI 必须启用 BlockHound（或 Reactor Debug Agent）作为阻塞守门员
- **规则**：集成测试以 `-javaagent`/`BlockHound.install()` 检测非阻塞线程上的阻塞调用并 fail build；BlockHound 白名单（`BlockHoundIntegration`）新增项需评审。Boot 3.2+ 可开启 reactor debug agent 辅助堆栈定位。
- **Why**：阻塞点常常藏在三方库内部（日志、DNS、缓存），人工 review 发现不了；BlockHound "detects blocking calls from non-blocking threads" 并给出精确栈。
- ❌ 只在 code review 里口头承诺"应该没阻塞"。
- ✅
  ```java
  beforeAll: BlockHound.install();
  @Test void noBlockingOnEventLoop() {
      StepVerifier.create(service.call().publishOn(Schedulers.parallel()))
                  .expectNextCount(1).verifyComplete(); // 若有阻塞调用，BlockHound 抛 BlockingOperationError
  }
  ```
- 来源：https://github.com/reactor/BlockHound 、https://projectreactor.io/docs/core/release/reference/#debug.tools

### WF-06【强制】不得篡改/扩装 Netty event loop 线程数，除非容量测试证明
- **规则**：默认 `reactor.netty.ioWorkerCount = max(CPU核数, 4)`（`LoopResources.DEFAULT_IO_WORKER_COUNT`）。设置该属性须附压测数据；禁止设为极大值"以吸收阻塞"——那是把 WebFlux 用成线程池 MVC。
- **Why**：event loop 模型前提是小固定线程池；调大线程数掩盖阻塞违反 WF-03 且内存/上下文切换优势消失（官方口径：收益来自 "scale with a small, fixed number of threads and less memory"）。
- ❌ JVM 参数 `-Dreactor.netty.ioWorkerCount=200` 用来"缓解 JDBC 卡顿"。
- ✅ 保持默认；阻塞依赖走 boundedElastic；Tomcat 承载 WebFlux 时注意其线程语义不同（Servlet 3.1 非阻塞适配）。
- 来源：https://github.com/reactor/reactor-netty/blob/main/reactor-netty-core/src/main/java/reactor/netty/ReactorNetty.java 、https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html

### WF-07【强制】WebFlux 应用中禁止混入 Servlet Filter / Servlet API 直接操作
- **规则**：跨切面逻辑用 `WebFilter`；不要注册 `javax/jakarta.servlet.Filter`、不要 cast `ServerWebExchange` 到 Servlet 实现。
- **Why**：官方原文："It is strongly advised not to map Servlet filters or directly manipulate the Servlet API in the context of a WebFlux application… mixing blocking I/O and non-blocking I/O in the same context will cause runtime issues."
- ❌ 把老 MVC 的 `OncePerRequestFilter` 直接搬进 WebFlux 应用做鉴权。
- ✅ `@Component class AuthFilter implements WebFilter { public Mono<Void> filter(ServerWebExchange ex, WebFilterChain c){...} }`
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html#webflux-server-choice

---

## 2. 反应式 API 设计（WF-08 ~ WF-16）

### WF-08【强制】Controller 返回类型只允许 Mono/Flux（含 ResponseEntity<Mono/Flux>），禁止返回可阻塞实体
- **规则**：0..1 → `Mono<T>`；0..N → `Flux<T>`；同步 `Mono.block()`、`List` 全量缓冲、`DeferredResult` 混用禁止；void 处理用 `Mono<Void>`。
- **Why**：WebFlux 对返回值统一执行订阅；返回普通值=在 MVC 语义下写 WebFlux，容易诱导调用方/自己插入阻塞。官方返回值表要求响应式类型贯穿。
- ❌ `public List<Item> list() { return repository.findAll().collectList().block(); }`
- ✅ `public Flux<Item> list() { return repository.findAll(); }`（需要总数时用 `ResponseEntity(Flux,...)`+`Content-Range` 或分页端点）
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/return-types.html

### WF-09【强制】Mono/Flux 泛型参数不得为 null，禁止 `Mono.just(null)`
- **Why**：Reactive Streams 规范第 10 条禁止 `onNext(null)`；Reactor "codebase is annotated with JSpecify… possible absence of value" 用 `Mono<Void>`/empty 表达。
- ❌ `Mono.just(maybeNull)`（运行时 NPE）。
- ✅ `Mono.justOrEmpty(maybeNull)`、`.next()`（返回 `Mono<T>` 可 empty）、empty + `switchIfEmpty(fallback)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#null-safety （及 Reactive Streams spec https://www.reactive-streams.org/ ）

### WF-10【强制】需要状态码/头信息用 `ResponseEntity`（外层非响应式、体内 Mono），纯体用 `@ResponseBody` 语义
- **规则**：`ResponseEntity<Mono<T>>` 允许——状态码/头可先于 body 解析发出；但禁止把订阅逻辑延迟成"永远不发 body"的写法。
- ❌ 每个处理器先 `body.block()` 再 `ResponseEntity.ok(body)`（违反 WF-03）。
- ✅
  ```java
  return ResponseEntity.created(URI.create("/items/" + id))
                        .body(repository.save(item)); // body 是 Mono<Item>
  ```
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/responseentity.html

### WF-11【强制】流式响应必须用 `Flux<ServerSentEvent<T>>`（SSE）或 `application/x-ndjson`，且配心跳
- **Why**：官方：SSE/NDJSON "it is important to send data periodically, in order to reliably detect a disconnected client sooner rather than later… a comment-only, empty SSE event… serve as a heartbeat."
- ❌ 长连接只推业务数据，客户端断线后服务端仍无限生成（泄漏 + 无感知）。
- ✅
  ```java
  Flux<ServerSentEvent<String>> data = service.stream().map(d -> ServerSentEvent.create(d));
  Flux<ServerSentEvent<String>> heartbeat = Flux.interval(Duration.ofSeconds(15))
      .map(i -> ServerSentEvent.<String>builder().comment("hb").build());
  return Flux.merge(data, heartbeat.takeUntilOther(data.ignoreElements()));
  ```
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/return-types.html （SSE 行）、https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html#webflux-codecs-streaming

### WF-12【强制】"MVC 大响应缓冲"不许平移到 WebFlux：默认流式写出，不 `collectList` 后再发
- **Why**：官方默认行为 "elements are streamed as they come and are not buffered… keeping a potentially large amount of elements in memory is not efficient"。`collectList()`/`buffer()`/`window()`（无界）破坏 O(1) 内存保证，是响应式链最隐蔽的 OOM 来源。
- ❌ `return repository.findAll().collectList().map(List::size)...` 仅为复用旧工具方法。
- ✅ 计数用 `Flux.count()`（不物化列表）；聚合分页；确需整包 JSON 数组时才 `collectList()` 且数据规模有硬上限评审。
  官方认可的例外及写法（先犯错误无法回退 → 改回缓冲）："controllers can choose to trade memory efficiency… return a `Flux<List<B>>`; Reactor provides `Flux#collectList()`" —— 例外必须显式注释理由。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/return-types.html

### WF-13【强制】给下游的"可流式"接口不得中途引入无界缓冲
- **规则**：请求 `Flux<Body>`（`@RequestBody Flux<T>`）反向同理；`collectList` 处理请求体前必须确认 codec 上限（`spring.codec.max-in-memory-size`，默认 256KB，超限 `DataBufferLimitException`）。
- ❌ `@RequestBody Mono<byte[]> raw` 承接上传大文件。
- ✅ 上传用 `ServerWebExchange.getMultipartData()`/`Flux<DataBuffer>` 边读边写盘，并设 `maxInMemorySize`/流式 multipart。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html#webflux-codecs 、https://docs.spring.io/spring-boot/reference/web/reactive.html

### WF-14【强制】`onBackpressureX` 只能出现在真正会丢/能缓冲的边界上，并显式声明策略语义
- **规则**（每个策略的 trade-off 必须写注释）：
  - `onBackpressureBuffer()`（无界）→ 默认禁用；必须 `onBackpressureBuffer(maxSize, BufferOverflowStrategy.DROP_OLDEST|ERROR)`。
  - `onBackpressureDrop()` → 允许丢数据（指标、日志流）。
  - `onBackpressureLatest()` → 只需最新值（UI 状态、行情）。
  - `onBackpressureError()` → 快速失败，保护上游。
- **Why**：无界 buffer = 把背压问题换成 OOM；官方 FAQ："elastic has a tendency to hide backpressure problems"，同理无界 buffer 把慢消费者变成宕机服务器。
- ❌ `source.onBackpressureBuffer()` 直接接 HTTP SSE 输出。
- ✅ `source.onBackpressureBuffer(8192, discarded -> metrics.counter("dropped").increment(), BufferOverflowStrategy.DROP_OLDEST)`
- 来源：https://projectreactor.io/docs/core/release/reference/#operators.backpressure-behaviors （operators/backpressure 章）、https://projectreactor.io/docs/core/release/reference/#faq.wrap-blocking

### WF-15【推荐】`Flux.create` / `Sinks` 作为外部生产者入口时必须带溢出策略
- **规则**：`Flux.create(emitter -> ..., OverflowStrategy.BUFFER)` 无界；规范默认 `DROP/ LATEST / ERROR` + 有界 `bufferSize`；`Sinks.many().unicast()/multicast().onBackpressureBuffer()` 需配丢弃处理器 `tryEmitNext` 返回 `FAIL_OVERFLOW` 的降级逻辑。
- ❌ 在 Netty callback 里 `sink.tryEmitNext(...)` 结果不检查，溢出静默吞。
- ✅ `Sinks.Many<T> s = Sinks.many().multicast().onBackpressureBuffer(1024, false);` + `EmitFailureHandler` 重试/告警。
- 来源：https://projectreactor.io/docs/core/release/reference/#sinks 、#processors

### WF-16【推荐】请求体流式处理（`@RequestBody Flux<T>`）只在 json-stream/NDJSON 场景使用
- **Why**：官方支持 reactive `@RequestBody`，但 `application/json` 单文档语义下整包解析；流式媒体类型才逐元素解码。选错=拿不到流式收益还引入复杂错误处理（响应已 commit 后无法渲染错误，见 WF-12 注释）。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-methods/requestbody.html

---

## 3. 组合与信号纪律（WF-17 ~ WF-26）

### WF-17【强制】`flatMap` 与 `concatMap` 按"并发 vs 保序"显式选择，并给 `flatMap` 设置并发度
- **规则**：需要顺序/串行限流 → `concatMap`；纯加速 → `flatMap(fn, concurrency)`，concurrency 显式写值（默认 256 往往过大，对外调用建议 16~64）。
- ❌ `ids.flatMap(id -> webClient.get()... )` —— 瞬时 256 并发打爆下游。
- ✅ `ids.flatMap(id -> webClient.get()..., 32)` / 保序：`ids.concatMap(...)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#operators-flatmap （operators 章 "FlatMap operators" 一节，含 "flatMap concurrency" 说明）

### WF-18【强制】生产代码禁止裸 `subscribe()`；订阅只发生在框架层/入口层
- **Why**：Reactor 是拉模型——"nothing happens until you subscribe"。中间层 `subscribe()` 造成：错误丢失（无 `onError` consumer 时抛 `UnsupportedOperationException`）、背压断裂（无参 subscribe = `request(Long.MAX_VALUE)`，官方 backpressure 章明示）、上下文丢失。Controller 返回值由 WebFlux 订阅。
- ❌
  ```java
  public Mono<Result> process(Req r) {
      auditRepo.save(r).subscribe(); // fire-and-forget：错误被吞、请求可能已开始执行却未被记录
      return core(r);
  }
  ```
- ✅ `return auditRepo.save(r).then(core(r));`（或需要并行：`Mono.when(auditRepo.save(r), core(r))` 中 `when` 会订阅全部源）。业务代码中真正需要独立订阅时用 `publishOn/subscribeOn` 包装 + 显式错误处理，并在架构评审登记。
- 来源：https://projectreactor.io/docs/core/release/reference/#reactive.subscribe 、#subscribe-request 、#error.handling

### WF-19【强制】嵌套订阅禁令：lambda 内返回 publisher 并 subscribe
- **规则**：`flatMap/map` 内不允许出现 `.subscribe(`（checkstyle/ArchUnit 规则可检）。所有异步组合必须通过返回 publisher 表达。
- 来源：同上（#operators 章 "flatmap vs map"）+ https://projectreactor.io/docs/core/release/reference/#faq.chain （"operators are decorators… chain the calls"——分叉引用同样危险）

### WF-20【强制】`Mono<Void>` 参与组合时用 `then`/`when`，禁止期待其产出值
- **Why**：官方 FAQ："a `Mono<Void>` is empty for all intents and purposes" ⇒ `zipWith/zipWhen` 永不触发；`flatMap` 源为空则不产生元素。
- ❌ `stepA().zipWith(stepB(), (a,b) -> ...)` 其中 A 返回 `Mono<Void>`。
- ✅ `stepA().then(stepB())`；需并列副作用 → `Mono.when(a, b)`；确需空值参与 zip → `singleOptional()/defaultIfEmpty()`。
- 来源：https://projectreactor.io/docs/core/release/reference/#faq.monoThen

### WF-21【强制】zip/merge 语义显式化：并行等待用 zip/when，合流用 merge；注意 zip 对空完成源的订阅不确定性
- **规则**：`Mono.zip` 需要每个源各出一个元素；官方 FAQ 明确空完成 publisher 场景下"it is not guaranteed that the resulting publisher will subscribe to all the empty-completed publishers"——要求全部订阅时必须 `singleOptional()`。
- ❌ 用 `zip(saveAudit, saveCore, combiner)` 做"都完成后汇总"（audit 为空流则组合被跳过且行为不可依赖）。
- ✅ `Mono.when(audit, core)` + 结果聚合；或 `Mono.zip(a.singleOptional(), b.singleOptional(), ...)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#faq.monoZipEmptyCompletion

### WF-22【强制】冷源默认；每订阅重新执行副作用时用 `Mono.defer`/`Flux.defer`
- **Why**：官方 hot/cold 章：`just(x)` 在装配期取值（hot）；HTTP 调用应 `defer` 到订阅期，否则重试/多订阅共享一次结果/装配期即触发副作用。
- ❌ 单例字段 `private final Mono<Resp> call = webClient.get()...;` 装配即发起（且 `retry` 语义被破坏）。
- ✅ `Mono.defer(() -> webClient.get()...)`；`share()/replay()` 显式转换需评审（WF-23）。
- 来源：https://projectreactor.io/docs/core/release/reference/#reactive.hotCold （"To transform just into a cold publisher, you can use defer"）

### WF-23【强制】`share()`/`replay()`/ConnectableFlux 使用必须写明多订阅语义
- **规则**：`share()` = `publish().refCount()`：首个订阅者建立上游连接、全部取消则断链、再来订阅者会重新订阅源；`replay(n)` 缓冲有界参数必填。禁止在无共享需求的多订阅路径上随手 `share` 导致错过数据或重复副作用。
- ❌ 两个 `flatMap` 分支消费同一 `flux.share()`，假设都拿到全量数据（竞态：后订阅者只看到"新"元素——官方 "subscriber would see only new elements emitted after it subscribed"）。
- ✅ 需要重放：`flux.replay(256).autoConnect(2)` 或 `cache()`（有界 `cache(maxSize)`）并文档化内存代价。
- 来源：https://projectreactor.io/docs/core/release/reference/#advanced-broadcast-multiple-subscribers-connectableflux 、#reactive.hotCold

### WF-24【强制】`handle` vs `map/filter/doOnNext` 职责清晰；副作用只进 `doOn*`，数据变换走 `map/flatMap`
- **Why**：声明式管线；Spring 并发模型节：操作符代码 "never invoked concurrently" 的前提是同一订阅内顺序执行——不要跨订阅共享可变状态。
- ❌ `.doOnNext(list::add)` 聚合状态；✅ 聚合用 `collect/scan` 算子。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/new-framework.html#webflux-concurrency-model （§Mutable State）、https://projectreactor.io/docs/core/release/reference/#operators （map vs doOnNext 表）

### WF-25【推荐】批量/窗口算子必须带上界参数
- **规则**：`buffer(maxSize)`、`windowTimeout(count, maxAge)`、`window(n)` 禁用无界 `buffer()`/重叠 `window()`（无界聚合 = OOM + 背压失效）；`bufferWhen` 类重叠缓冲与资源清理需评审（官方警告 bufferWhen "can introduce overlapping buffers" 导致重复释放）。
- 来源：https://projectreactor.io/docs/core/release/reference/#operators "Dealing with data buffers" + #advancedFeatures/cleanup

### WF-26【推荐】操作符不要"裸调用"后丢弃返回值（装饰器模式）
- **Why**：官方 FAQ 经典 bug：`flux.map(...)` 不接回变量 → 操作不生效。
- ✅ 链式表达或 `flux = flux.map(...)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#faq.chain

---

## 4. 错误处理（WF-27 ~ WF-33）

### WF-27【强制】错误是终结信号：恢复必须在错误发生处最近的合适边界做，且不得假设原序列继续
- **Why**：官方 "any error in a reactive sequence is a terminal event… it replaces the terminated sequence upstream of it."
- ❌ 在 `interval`/SSE 流中部 `onErrorReturn` 后期待后续 tick 继续。
- ✅ 需要"单条目失败不拖垮整条流"：把恢复放进 `flatMap` 内层（每条目独立子序列）。
  ```java
  keys.flatMap(k -> callExternal(k).onErrorResume(e -> fallback(k)), 8)
  ```
- 来源：https://projectreactor.io/docs/core/release/reference/#error.handling

### WF-28【强制】`doOnError`（旁观日志）与 `onErrorResume/Map`（改写流）顺序敏感，禁止在 doOnError 后不重新抛出
- **规则**：日志用 `doOnError`（仍传播）；转译用 `onErrorMap`；兜底用 `onErrorResume`。`onErrorResume` 内部"未匹配的分支"必须 `return Mono.error(error)`——禁止返回空/默认值掩盖未知错误。
- ❌
  ```java
  .onErrorResume(e -> Mono.empty()) // 吞错：信号既不完成语义明确也不报错，调用方拿到假空结果
  ```
- ✅
  ```java
  .onErrorResume(WebClientResponseException.NotFound.class, e -> Mono.empty())
  .onErrorMap(IntegrationException.class, e -> new UpstreamMappingException(...))
  ```
- 来源：https://projectreactor.io/docs/core/release/reference/#error.handling （§Fallback Method、§Catch and Rethrow、§Log or React on the Side）

### WF-29【强制】`onErrorComplete`/`onErrorReturn` 仅限业务定义"可降级"错误，且必须记日志/打点
- **Why**：`onErrorComplete` = 把 onError 变 onComplete——本质吞错（官方文档列其为"catch and swallow"，用错即静默失败）。
- ❌ 全局 `onErrorComplete()` 兜底。
- ✅ `onErrorComplete(TimeoutException.class)` + `.doOnError` 已在 timeout 分支记录（注意过滤后 onErrorComplete 不吞其他错——见 §Log or React on the side 与过滤变体说明）。
- 来源：https://projectreactor.io/docs/core/release/reference/#error.handling （§Catch and swallow the error）

### WF-30【强制】全局错误处理走框架层：`@ControllerAdvice + @ExceptionHandler`（支持 Mono/ResponseEntity 返回）或 `WebExceptionHandler`，禁止在业务链尾部手写订阅错误处理
- **规则**：REST 错误体遵循 RFC 9457：返回 `ProblemDetail`；继承 `ResponseEntityExceptionHandler`；异常实现 `ErrorResponse`。`ResponseStatusException` 用于快速状态码错误。自定义 `WebExceptionHandler` bean 注册进 WebFlux 配置（Ordered 决定优先级）。
- ❌ 每个 controller 尾巴 `.onErrorReturn(ResponseEntity.status(500).build())` 且吞掉根因。
- ✅
  ```java
  @RestControllerAdvice
  class ApiAdvice extends ResponseEntityExceptionHandler {
      @ExceptionHandler(InsufficientFundsException.class)
      Mono<ResponseEntity<ProblemDetail>> onIfe(InsufficientFundsException e, ServerWebExchange ex) {
          return Mono.just(ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED)
                  .body(ProblemDetail.forStatusAndDetail(HttpStatus.PAYMENT_REQUIRED, e.getMessage())));
      }
  }
  ```
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/controller/ann-exceptions.html 、https://docs.spring.io/spring-framework/reference/web/webflux/ann-rest-exceptions.html 、https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html#webflux-exception-handler

### WF-31【强制】信号完整性：任何 `Mono.create/Flux.create/Sink` 必须保证每订阅恰好一个终态（onComplete 或 onError）
- **Why**：缺终态 → 请求悬挂直到超时；多终态 → 违反 Reactive Streams §2.8（malformed publisher，Reactor 走 `onNextDropped` 兜底丢弃）。
- ❌ `Mono.create(s -> callback.onSuccess(v -> s.success(v)))` 忘挂 error 分支。
- ✅ `s.onCancel(disposable::dispose)`、success/error 全覆盖；用 `Sinks` 的 `emit*` 带 `EmitFailureHandler`。
- 来源：https://projectreactor.io/docs/core/release/reference/#create 、Reactive Streams spec https://github.com/reactive-streams/reactive-streams-jvm （§2 Lifecycle Rules）

### WF-32【强制】checked exception 的正确携带方式：`Exceptions.propagate` 包装而非 catch-print
- **规则**：调用声明 throws 的方法：`try { return convert(i); } catch (IOException e) { throw Exceptions.propagate(e); }`；错误分支消费侧用 `Exceptions.unwrap` 判断。返回 Flux 场景 `return Flux.error(e)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#exceptions-in-operators （§Handling Exceptions in Operators）

### WF-33【推荐】retry 语义必须清楚：re-subscribe + 只重试幂等操作
- **Why**：官方 "retry works by re-subscribing to the upstream Flux"——非幂等 POST 会重复提交；`retryWhen(companion.take(3))` 陷阱是"最终 complete 而非 error"（吞错）。
- ❌ `webClient.post(...).retry(3)`；`retryWhen(Retry.from(c -> c.take(3)))`。
- ✅ 幂等 GET + `retryWhen(Retry.backoff(3, Duration.ofMillis(100)).maxBackoff(...).filter(IsTransient::test).onRetryExhaustedThrow((s,rs)->rs.failure()))`；对"错误爆发"型不稳定源考虑 `.transientErrors(true)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#retrying 、#faq.exponentialBackoff

---

## 5. 线程、Scheduler 与上下文传播（WF-34 ~ WF-39）

### WF-34【强制】`publishOn` 用于"下游昂贵段"，`subscribeOn` 用于"源订阅段"；一条链最多各一次
- **Why**：官方语义：publishOn 切换其后操作符执行线程；subscribeOn 切换整链订阅线程，"using multiple subscribeOn calls will introduce unnecessary Thread switches that have no value"。
- ❌ 链中反复 `publishOn(Schedulers.parallel())` 引发线程抖动。
- ✅ CPU 密集变换段前一次 `publishOn(Schedulers.parallel())`；阻塞源一次 `subscribeOn(boundedElastic)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#schedulers （§publishOn/§subscribeOn + NOTE）

### WF-35【强制】Scheduler 选型矩阵：parallel=纯 CPU（核数固定线程）；boundedElastic=阻塞 I/O；single=有序单任务；禁止 CPU 重活用 boundedElastic、禁止 I/O 阻塞用 parallel
- 来源：https://projectreactor.io/docs/core/release/reference/#schedulers （parallel "tuned for parallel work… as many workers as CPU cores"; boundedElastic "better choice for I/O blocking work"）

### WF-36【强制】不要依赖线程身份/ThreadLocal；上下文一律走 Reactor `Context`
- **Why**：官方："In WebFlux, a single request can be run over multiple threads and the thread ID is not useful"; ThreadLocal/MDC 假设 "one-to-one relationship with a Thread" 在声明式管线中被破坏（§What Is a Good Pattern for Contextual Logging）。
- ❌ `MDC.put("traceId", ...)` 后期望下游 operator 看到。
- ✅ `return chain().contextWrite(Context.of("traceId", id));` 读取用 `deferContextual`；`contextWrite` 必须放在链最外层（下游）——"operators see Context values defined below them"。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html （§Logging）、https://projectreactor.io/docs/core/release/reference/#context 、#context.mdc

### WF-37【强制】MDC/日志关联用 Micrometer context-propagation：Boot 配置 `spring.reactor.context-propagation=auto`（等价 `Hooks.enableAutomaticContextPropagation()`）
- **Why**：自动模式跨 operator/线程恢复 ThreadLocal（默认模式只在 handle/tap 与部分入口生效，易漏）。Boot 3.x + Micrometer tracing 自带 MDC 桥接（traceId/spanId）；自建 ThreadLocal 需注册 `ThreadLocalAccessor` 进 `ContextRegistry`。
- ❌ 手动在 `.map()` 里 `MDC.put/clear` 成对写十处。
- ✅ 依赖 `io.micrometer:context-propagation` + `management.tracing.*`；测试断言日志字段；注意官方提示该模式有性能开销，热点路径可退回手动 `contextCapture`/`doOnEach(logOnNext)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#context-propagation 、https://github.com/micrometer-metrics/context-propagation/blob/main/README.md 、https://docs.spring.io/spring-boot/reference/features/spring-application.html

### WF-38【推荐】`Schedulers.parallel()` 段内对象可见性：publishOn 边界提供 happens-before，但不要跨订阅共享可变状态
- 来源：https://projectreactor.io/docs/core/release/reference/#faq.thread-affinity-publishon （"Each subscription gets its own worker… single-threaded schedulers to ensure thread affinity"）

### WF-39【参考】Java 21 可用 `-Dreactor.schedulers.defaultBoundedElasticOnVirtualThreads=true` 让 boundedElastic 走虚拟线程
- **Why**：3.6+ 官方提供两种 boundedElastic 实现（ExecutorService 复用 vs VirtualThread per task）。用于阻塞 SDK 很重且排队任务量大的服务，消除 100k 任务上限排队。压测后启用。
- 来源：https://projectreactor.io/docs/core/release/reference/#schedulers

---

## 6. 数据访问与消息（WF-40 ~ WF-45）

### WF-40【强制】WebFlux 的 SQL 层只用 R2DBC（或 Hibernate Reactive），禁止 JDBC/JPA
- **Why**：官方 Applicability：blocking persistence ⇒ MVC；R2DBC "In contrast to the blocking nature of JDBC… allows you to work with SQL databases using a reactive API"。
- ❌ `spring.datasource` + JPA 出现在 WebFlux classpath。
- ✅ `spring-boot-starter-data-r2dbc` + `R2dbcEntityTemplate`/Repository。注意 Spring Data R2DBC 非 ORM：无懒加载/无关系映射/无一级缓存——关联数据用显式 join/二次查询建模，聚合保持小。
- 来源：https://r2dbc.io/ 、https://docs.spring.io/spring-framework/reference/data-access/r2dbc.html 、https://docs.spring.io/spring-data/r2dbc/docs/current/reference/html/

### WF-41【强制】连接池必须显式选型并给出容量依据
- **规则**：使用 `r2dbc-pool`（`spring.r2dbc.pool.*`）；默认 `maxSize=10`（`ConnectionPoolConfiguration.Builder.DEFAULT_SIZE`），必须依据下游 DB `max_connections`、实例数、event loop 数重新设定并文档化；禁止用 Spring distribution 内测试用非池化实现（官方："implementations in the Spring distribution are meant only for testing purposes and do not provide pooling"）。
- ❌ 生产配置不含 `spring.r2dbc.pool.enabled/max-size`，沿用默认 10 却在 200 并发下出现 pendingAcquire 超时。
- ✅ `spring.r2dbc.pool.max-size=32, initial-size=8, max-idle-time=15m, max-acquire-time=3s, max-lifetime=30m`。
- 来源：https://github.com/r2dbc/r2dbc-pool/blob/main/src/main/java/io/r2dbc/pool/ConnectionPoolConfiguration.java 、https://docs.spring.io/spring-framework/reference/data-access/r2dbc.html#r2dbc-connections

### WF-42【强制】响应式事务：`@Transactional` 仅在 `R2dbcTransactionManager` 注册后有效；禁止在事务链内 `publishOn/subscribeOn` 换线程导致连接上下文割裂
- **规则**：事务边界方法返回 Mono/Flux 且由声明式代理包裹；事务内不要 `flatMap(...).subscribeOn(...)` 发起并行支路写库（并行支路不会共享连接；官方：与事务绑定的连接在事务上下文内复用，"client code calls close on the assumption of a pooled connection" 会出错）。
- ❌
  ```java
  @Transactional
  public Mono<Void> transfer(...) {
      return Flux.zip(debit(acct1).subscribeOn(Schedulers.parallel()),
                      credit(acct2), (a,b)->Mono.when(a,b)).then();
  }
  ```
- ✅ `debit(acct1).then(credit(acct2))` 串行共享同一事务连接。
- 来源：https://docs.spring.io/spring-framework/reference/data-access/r2dbc.html （§Connections、`ConnectionPoolTransactionManager`/`R2dbcTransactionManager`）

### WF-43【强制】Reactor Kafka 禁用（已停维）；消息集成选择 Spring for Apache Kafka（含 `@KafkaListener`）或显式包装原生 client；Spring Integration 提供反应式通道
- **Why**：官方公告 2025-05：reactor-kafka 移出 Reactor BOM，最后 minor 1.3；Spring Kafka Reactive template 也标记弃用。
- ❌ 新依赖 `io.projectreactor.kafka:reactor-kafka`。
- ✅ 高吞吐消费可用 Spring Kafka 容器化消费 + `KafkaTemplate` 回调桥接成 Mono/Flux（`MonoSink` 桥 `SendCallback`）；或原生 consumer 在 boundedElastic 上 `poll` 包装成 Flux 并显式管理 `commit` 背压。
- 来源：https://spring.io/blog/2025/05/20/reactor-kafka-discontinued 、https://github.com/reactor/reactor-kafka

### WF-44【强制】出站 HTTP 统一 `WebClient`（或 Boot 3 `RestClient`/HTTP Interface 仅同步栈）；共享 Reactor Netty 全局资源
- **规则**：单例 `WebClient` bean + `ExchangeStrategies`（`maxInMemorySize` 显式）；默认参与 `reactor.netty.http.HttpResources`（官方："This is the recommended mode, since fixed, shared resources are preferred for event loop concurrency"）。不要每条请求新建带独立 `HttpClient`（连接池失控）。
- ❌ `WebClient.create()` 出现在每个方法内。
- ✅ 注入 builder 派生：`this.webClient = builder.baseUrl(...).codecs(c -> c.defaultCodecs().maxInMemorySize(1MB)).build();`
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-builder.html#webflux-client-builder-reactor-resources

### WF-45【推荐】同步阻塞式消费 WebClient 只允许在 main/测试/批处理入口，永不在线程名含 `nio`/`parallel` 的线程
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-synchronous.html + #schedulers WARNING（block 于 non-blocking 线程抛 IllegalStateException）

---

## 7. 测试（WF-46 ~ WF-50）

### WF-46【强制】单元测试用 `StepVerifier` 断言完整信号序列（元素+终态）
- ❌ `service.call().block(Duration.ofSeconds(5)).equals(expected)`（丢失错误/完成语义，掩盖 WF-31）。
- ✅ `StepVerifier.create(service.call()).expectNext(expected).verifyComplete();`
- 来源：https://projectreactor.io/docs/core/release/reference/#step-verifier-basics

### WF-47【强制】时间相关流用 `StepVerifier.withVirtualTime(() -> ...)`，源必须在 Supplier 内创建；禁止测试里真 `Thread.sleep` 等待 interval
- **Why**：官方 "important prerequisite is that the operator be instantiated after the virtual time scheduler is set" — "avoid instantiating the Flux or Mono outside the Supplier"。
- ❌ `StepVerifier.create(Flux.interval(Duration.ofDays(1)))`（真实时间，测试挂 1 天）或实例提到 supplier 外。
- ✅
  ```java
  StepVerifier.withVirtualTime(() -> service.dailyDigest())
              .thenAwait(Duration.ofDays(1))
              .expectNext(...)
              .verifyComplete();
  ```
  `thenAwait/expectNoEvent` 推进虚拟时钟。
- 来源：https://projectreactor.io/docs/core/release/reference/#virtual-time

### WF-48【强制】`.block()` 只允许出现在测试与独立 main 批处理中，且不得出现在任何会被生产调用的代码路径
- **Why**：题设要求明示。Reactor API 在 NonBlocking 线程上禁 block（抛错）；Boot/框架栈（WebTestClient）内部使用 block 于客户端等待属安全语义。测试代码不运行于 event loop。
- ✅ `.collectList().block()` 在 `@Test`；WebFlux 端点测试用 `WebTestClient`。
- 来源：https://projectreactor.io/docs/core/release/reference/#schedulers WARNING 、https://docs.spring.io/spring-framework/reference/web/webflux-test.html

### WF-49【强制】切片测试：controller 层 `@WebFluxTest + WebTestClient.bindToController`（不启端口），全链路 `SpringBootTest(webEnvironment=RANDOM_PORT)` 用真实 client
- ✅
  ```java
  @WebFluxTest(ItemController.class)
  class ItemControllerTest {
      @Autowired WebTestClient client;
      @MockBean ItemService service;
      @Test void returns200() {
          when(service.get("1")).thenReturn(Mono.just(new Item("1")));
          client.get().uri("/items/1").exchange()
                .expectStatus().isOk().expectBody(Item.class).isEqualToJson("item1.json");
      }
  }
  ```
- 来源：https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html#testing.spring-boot-applications.autoconfigured-tests 、https://docs.spring.io/spring-framework/reference/web/webflux-test.html

### WF-50【推荐】错误路径必须测试：`expectError(...)`/`expectErrorMatches`；BlockHound 与 StepVerifier 可组合进同一测试（JUnit5 `BlockHound` install once）
- 来源：https://projectreactor.io/docs/core/release/reference/#verify-error 、https://github.com/reactor/BlockHound （JUnit 5 集成说明）

---

## 8. 超时、韧性、可观测与资源安全（WF-51 ~ WF-58）

### WF-51【强制】每个外部调用（HTTP/R2DBC 之外的一切远端 I/O、等待回调）必须显式 `.timeout(Duration)`
- **Why**：默认无超时 = 悬挂订阅占住资源；`timeout` 基于 `Schedulers.parallel()` 的 clock，成本几乎为零但缺失即雪崩源（上游慢时 WebFlux 无背压保护的等待堆积）。
- ❌ `webClient.get().uri(u).retrieve().bodyToMono(A.class)` 无超时。
- ✅ `...bodyToMono(A.class).timeout(Duration.ofSeconds(2))`，错误处理侧 `onErrorMap(TimeoutException.class, ...)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#timeout （operators "Timeouts" 小节）、https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-builder.html#webflux-client-builder-reactor-timeout

### WF-52【强制】超时三层都要配：TCP connect/response timeout（connector 层）+ `ReadTimeoutHandler/WriteTimeoutHandler` + 业务 `.timeout`
- 来源：同上 client-builder §Timeouts（`ChannelOption.CONNECT_TIMEOUT_MILLIS`、`HttpClient.doOnConnection(c -> c.addHandlerLast(new ReadTimeoutHandler(10)))`）

### WF-53【推荐】韧性用 Resilience4j reactor 模块（`Retry/ CircuitBreaker/ Bulkhead/ TimeLimiter`）而非手写 retryWhen 散点
- 来源：https://resilience4j.readme.io/docs/circuitbreaker （Reactor 适配器）、https://projectreactor.io/docs/core/release/reference/#faq.exponentialBackoff

### WF-54【强制】Micrometer Observation/Tracing 在响应式链中按文档使用，metrics 用 reactor instrumentation（`tap(Micrometer.observation(...))` / `Flux#metrics`）
- **Why**：Boot 3 默认对 WebFlux 打点 `http.server.requests`（基于 Observation）；自定义业务链需跨线程上下文正确（`tap(Micrometer)` + context-propagation，官方 Micrometer 集成即建立在 #context-propagation 机制上）。
- ❌ `Time ConcurrencyUtil`/ThreadLocal 手写计时器。
- ✅ `.tap(Micrometer.observation(obsRegistry, Observation.Context))`；或 `.metrics("items.read", tags -> ...)`。
- 来源：https://projectreactor.io/docs/core/release/reference/#metrics-details （micrometer 章）、https://docs.micrometer.io/observation/reference/index.html 、https://docs.spring.io/spring-boot/reference/actuator/metrics.html

### WF-55【强制】优雅停机：`server.shutdown=graceful` + `spring.lifecycle.timeout-per-shutdown-phase`，Netty/Reactor 资源释放
- **Why**：WebFlux 上 Boot graceful shutdown 官方支持；in-flight Mono 未完成时强杀连接导致客户端 502。Reactor Netty 全局资源由 `ReactorResourceFactory(globalResources=true)` 在 context 关闭时释放（官方 Resources 节）。
- 来源：https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html 、https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-builder.html#webflux-client-builder-reactor-resources

### WF-56【强制】从 I/O 资源生成 Flux 必须用 `using`/`usingWhen` 保证关闭（含取消路径）
- ❌ `Flux.fromInputStream(new FileInputStream(f)).subscribe(...)` 泄漏 fd。
- ✅ `Flux.using(() -> Files.newInputStream(p), is -> DataBufferUtils.read(...), in -> closeQuietly(in))`；异步资源 `Mono.usingWhen(monoRes, res -> use(res), res -> cleanup(res))`；错误后 `doFinally` 清理统计。
- 来源：https://projectreactor.io/docs/core/release/reference/#using-resources （using/doFinally 节）、https://docs.spring.io/spring-framework/reference/core/io.html#databuffer-codec-util-converter （DataBufferUtils）

### WF-57【强制】`DataBuffer`/ByteBuf 引用计数纪律：直接操作 buffer 的代码必须 `DataBufferUtils.release`；启用泄漏检测
- **Why**：官方："on some servers like Netty, byte buffers are pooled and reference counted, and must be released when consumed to avoid memory leaks." 应用层默认交给 codec，不自已碰 buffer；必须碰时配 `-Dio.netty.leakDetection.level=PARANOID`（staging）。
- 来源：https://docs.spring.io/spring-framework/reference/web/webflux/reactive-spring.html#webflux-codecs-buffers 、https://netty.io/wiki/reference-counted-objects.html

### WF-58【推荐】被丢弃/过滤元素需要清理时用 `doOnDiscard`（及全局 discard hook），且 hook 必须幂等
- **Why**：官方 cleanup 章：`filter/skip`、带内部队列的 operator 在取消时可能遗留未消费对象；"all these hooks MUST BE IDEMPOTENT"。
- 来源：https://projectreactor.io/docs/core/release/reference/#cleanup

---

## 9. 补充候选（可选入规范）

- WF-59【推荐】`zip/merge/concat` 选择写成注释：merge=时间序交错，concat=顺序订阅拼接，zip=配对；`zip` 预取 `prefetch` 参数默认 32 可调。来源：#zipmergeconcat（operators 章）
- WF-60【推荐】`collectList()` 后接整包写出必须评估最大基数；超 `maxInMemorySize` 时 codec 报 `DataBufferLimitException` 而不是 OOM——保留该"护栏"并在网关侧配置。来源：ann-methods/return-types NOTE（trade memory）+ #webflux-codecs
- WF-61【参考】`ignoreElements()` 用于"只要终态"；`thenMany/then` 链式串行控制流；`ignoreElement()`（Mono 版）慎用 `thenMany` 吞错。来源：#faq.monoThen
- WF-62【参考】并行 fan-out 用 `flatMap`（并发度）/`Flux.merge(...)`/`Mono.when` 表达，禁止 `Flux.range(0,n).flatMap(i -> call(i).subscribe())`。来源：#operators-flatmap
- WF-63【推荐】`Flux.create`/sink 只在 callback→reactive 适配层使用；业务层暴露 Mono/Flux 返回值。来源：#bridging（external publishers 章 "Bridging from and to external reactive libraries"）
- WF-64【参考】文档化每个 endpoint 的取消语义（客户端断开 → cancel 传播上游；`takeUntilOther/doOnCancel` 释放订阅）；官方 codecs §Streaming heartbeat 提供检测断连的标准手段。来源：#webflux-codecs-streaming

---

## 附：待人工二次确认项（诚实标注）

1. projectreactor.io 文档在本环境返回 401（Cloudflare 拦截），引用内容均从 reactor-core 仓库 docs 源（`/tmp/rc/docs/modules/ROOT/pages/*.adoc`，对应 release reference）逐段核对，URL 锚点按官方惯例书写。
2. docs.spring.io latest 已切到 Spring 7.x；文中锚点均对照 spring-framework `v6.1.14` 分支 `framework-docs` adoc 源核对存在性（如 `web/webflux/new-framework.adoc#webflux-concurrency-model`、`invoking-a-blocking-api`）。
3. `spring.reactor.context-propagation=auto`：Boot 3.x 属性名请以 Boot 3.3+ release notes/actuator 文档复核后再写入正式规范（Reactor 侧 API 为 `Hooks.enableAutomaticContextPropagation()`，已核对）。
4. Reactor Kafka 替代方案属规范作者决策项：官方仅声明弃用，未指定唯一替代——需按项目消息栈（Spring Kafka / Spring Integration / RSocket）选择。
5. `@WebFluxTest`/graceful shutdown/virtual threads 三个 Boot 引用页在 docs.spring.io 当前版本均可达，引用时建议固定到 3.3.x 版本文档 URL。
