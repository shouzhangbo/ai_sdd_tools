# Java 并发开发规约研究笔记（线程池 / 队列 / 异步编排 / 虚拟线程）

> **整理时间**：2026-10-31
> **用途**：为 `specification/` 中「Java 并发开发规约」（AI 编码助手可机读规范）提供证据基础
> **读者**：编写 SKILL.md 的 Agent —— 每条规则均给出严重级别、失效模式、❌/✅ Java 示例与来源 URL
> **来源域**：JDK 21 Javadoc、OpenJDK JEP（444/491/453/505）、Oracle Java SE 21 官方指南、阿里巴巴 Java 开发手册（并发处理章节）、Spring Boot/Framework 官方文档、Kubernetes 官方文档、LMAX Disruptor、Micrometer

---

## 目录

1. [规则候选索引](#0-规则候选索引)
2. [A. 线程池创建与参数](#a-线程池创建与参数tp)
3. [B. 命名与池隔离](#b-命名与池隔离nm)
4. [C. 拒绝策略](#c-拒绝策略rj)
5. [D. 任务提交与结果获取](#d-任务提交与结果获取fu)
6. [E. 优雅关闭](#e-优雅关闭sd)
7. [F. 阻塞队列选型](#f-阻塞队列选型q)
8. [G. CompletableFuture 与异步编排](#g-completablefuture-与异步编排cf)
9. [H. 锁、原子类与并发容器](#h-锁原子类与并发容器lk)
10. [I. ThreadLocal / MDC](#i-threadlocal--mdctl)
11. [J. 虚拟线程](#j-虚拟线程vt)
12. [K. 可观测性与诊断](#k-可观测性与诊断mon)
13. [L. Java 21+ 时代失效/存疑规则清单（版本适用性）](#l-java-21-时代失效存疑的常见规则)
14. [M. 研究问题 → 证据对照](#m-研究问题--证据对照)

---

## 0. 规则候选索引

| ID 段 | 主题 | 条数 |
|-------|------|------|
| TP-01…08 | 线程池创建、参数、大小、队列上限 | 8 |
| NM-01…04 | 命名、池隔离、common pool 滥用 | 4 |
| RJ-01…04 | 拒绝策略选择与失败传播 | 4 |
| FU-01…04 | execute/submit/Future.get/异常吞噬 | 4 |
| SD-01…05 | 优雅关闭、Spring/K8s 协同 | 5 |
| Q-01…06 | 阻塞队列选型 | 6 |
| CF-01…07 | CompletableFuture 编排 | 7 |
| LK-01…10 | 锁 / 原子类 / 并发容器 | 10 |
| TL-01…06 | ThreadLocal / MDC / TTL | 6 |
| VT-01…07 | 虚拟线程 | 7 |
| MON-01…03 | 监控与诊断 | 3 |
| **合计** | | **64**（正文含 46 条独立规则 + 合并说明）|

严重级别沿用阿里手册三档：**【强制】**（MUST，静态可检/评审一票否决）、**【推荐】**（SHOULD，默认遵循，偏离需注释）、**【参考】**（MAY，知识性提示）。

---

## A. 线程池创建与参数（TP）

### TP-01 【强制】禁止用 `Executors` 工厂方法创建线程池，必须显式 `new ThreadPoolExecutor(...)` 并传全部 7 个参数

- **失效模式**：`newFixedThreadPool`/`newSingleThreadExecutor` 使用无界 `LinkedBlockingQueue`（默认容量 `Integer.MAX_VALUE`），任务堆积 → OOM；`newCachedThreadPool`/`newScheduledThreadPool` 允许 `Integer.MAX_VALUE` 线程数 → 线程耗尽 / OOM。这是阿里手册并发篇第 4 条原文。
- **JDK 依据**：`Executors` Javadoc："Creates a thread pool that reuses a fixed number of threads operating off a **shared unbounded queue**"；`ThreadPoolExecutor` Javadoc 关于无界队列："it admits the possibility of **unbounded work queue growth** when commands continue to arrive on average faster than they can be processed."
- ❌
  ```java
  ExecutorService pool = Executors.newFixedThreadPool(10);   // 无界队列 → OOM
  ExecutorService pool2 = Executors.newCachedThreadPool();    // 线程数无上限
  ```
- ✅
  ```java
  ThreadPoolExecutor pool = new ThreadPoolExecutor(
      8, 16, 60L, TimeUnit.SECONDS,
      new ArrayBlockingQueue<>(1000),                 // 有界，容量显式决策
      new NamedThreadFactory("order-notify"),         // 见 NM-01
      new ThreadPoolExecutor.AbortPolicy());          // 显式拒绝策略，见 RJ 段
  ```
- 来源：<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>、<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/Executors.html>、阿里手册（并发处理·强制）<https://juejin.cn/post/7347669914192789515>

### TP-02 【强制】必须理解提交流程的真实顺序：core → queue → max → reject

- **规则**：`execute()` 时：线程数 < corePoolSize 就新建核心线程（即使有空闲线程）；否则**先入队**；队列满才扩到 maxPoolSize；仍无法容纳则拒绝。因此**队列满之前 maxPoolSize 永远不会生效**——`core=8, max=100, queue=10000` 的组合实际上最多只有 8 个线程在跑。
- **JDK 原文**："if fewer than corePoolSize threads are running, a new thread is created... Else if fewer than maximumPoolSize threads are running, a new thread will be created to handle the request **only if the queue is full**."
- **推论（写进规约的参数自检）**：若希望 max 生效，队列容量必须小（甚至为 0 用 SynchronousQueue）；若希望排队削峰，max≈core。两者目标互斥，参数必须成对设计。
- 来源：同 TP-01 Javadoc "Core and maximum pool sizes" 节。

### TP-03 【强制】workQueue 必须有界，并在代码注释中写明容量依据

- **容量推理方法（写入规约供 Agent 生成注释）**：
  - 排队时间 ≈ queueSize / 处理速率（tasks/s）。令 `queueSize = 可接受的最大排队延迟 × 吞吐`，且 `queueSize × 单任务驻留内存 << 堆余量`。
  - Javadoc 权衡原文："Queue sizes and maximum pool sizes may be traded off for each other: Using large queues and small pools minimizes CPU usage... but can lead to artificially low throughput. ... Use of small queues generally requires larger pool sizes."
- ❌ `new LinkedBlockingQueue<>()`（默认 `Integer.MAX_VALUE`；Javadoc："The capacity, if unspecified, is equal to Integer.MAX_VALUE"）
- ✅ `new ArrayBlockingQueue<>(2000) // 2000 = 峰值300TPS × 最大可容忍排队6.7s`
- 来源：ThreadPoolExecutor / LinkedBlockingQueue Javadoc。

### TP-04 【推荐】CPU 密集 vs IO 密集的初始大小启发式，并压测校准

- **CPU 密集**：`N ≈ N_cpu × 目标利用率(0.8~1.0) + 1`（经典 `1 + N_cpu` 出自 JDK 并发教程与《Java Concurrency in Practice》§8.2）。
- **IO/混合**：经典公式 `N = N_cpu × (1 + W/C)`（W/C = 等待时间/计算时间，JCiP §8.2）；Netflix/Tomcat 实践常用 `核数 × (1~2)` 起步。多租户/容器环境以 **cgroup 限额**（`Runtime.availableProcessors()`）为准，而非宿主机核数。
- **虚拟线程改写答案**：IO 密集任务在 Java 21+ 应优先考虑 thread-per-task 虚拟线程（见 VT 段），"pool size" 问题退化为下游资源（连接池）容量问题，用 `Semaphore` 显式限流而不是调池。
- **JDK 原文**（权衡提示）：池与队列互相权衡、"context-switching overhead"。
- 来源：JCiP §8.1.7/§8.2（Brian Goetz）；ThreadPoolExecutor Javadoc "Pool size" 讨论。

### TP-05 【强制】定时任务用 `ScheduledThreadPoolExecutor`，禁止 `java.util.Timer`

- **失效模式**：阿里手册原文（强制）："Timer 运行多个 TimeTask 时，只要其中之一没有捕获抛出的异常，**其它任务便会自动终止运行**"。
- ❌ `new Timer().schedule(task1, ...); new Timer().schedule(task2, ...);`
- ✅ `ScheduledExecutorService ses = new ScheduledThreadPoolExecutor(2, new NamedThreadFactory("cron"));`（每个 task 内部再 try-catch，见 FU-02）
- 来源：阿里手册并发篇；`ScheduledThreadPoolExecutor` Javadoc。

### TP-06 【推荐】`allowCoreThreadTimeOut(true)` 用于流量潮汐明显的池，避免常驻空闲线程

- 来源：ThreadPoolExecutor Javadoc（corePoolSize 定义："unless allowCoreThreadTimeOut is set"）。
- ✅ `pool.allowCoreThreadTimeOut(true);`（keepAliveTime 同时作用于核心线程）

### TP-07 【强制】`ThreadPoolExecutor` 参数禁止运行期随意靠 setter 漂移；动态调参（若需在线调整）必须校验 `core<=queueCapacity 语义、core<=max`

- 规则：`setMaximumPoolSize` 会抛 IllegalArgumentException 于非法值；规约要求任何动态调参入口做不变量校验（core ≤ max，queue 容量只能显式重建），并记录审计日志。（工程惯例 + Javadoc `setMaximumPoolSize` 约束）

### TP-08 【推荐】每个 `ExecutorService` 必须是可发现的命名 Bean / 集中注册，禁止散落 `static` 池

- 失效模式：static 池随类加载器生命周期存活，Web 容器热部署时线程泄漏；无法统一优雅关闭。
- ✅ Spring 中 `@Bean("orderNotifyExecutor") ThreadPoolTaskExecutor ...`；裸 JDK 场景集中 `ExecutorRegistry` 管理并统一 shutdown。

---

## B. 命名与池隔离（NM）

### NM-01 【强制】创建线程/线程池必须指定有意义的名称，且体现业务语义

- 阿里手册原文（强制）："创建线程或线程池时请指定有意义的线程名称，方便出错时回溯。"
- **可检查判据**：线程名匹配 `^[a-z][a-z0-9-]*(-\d+)?$` 且非 `pool-N-thread-M` 默认格式。jstack/告警堆栈中默认名无法定位业务。
- ❌ 默认 `Executors.defaultThreadFactory()` → `pool-3-thread-7`
- ✅
  ```java
  public class NamedThreadFactory implements ThreadFactory {
      private final AtomicInteger seq = new AtomicInteger(1);
      private final String prefix;
      NamedThreadFactory(String prefix) { this.prefix = prefix; }
      @Override public Thread newThread(Runnable r) {
          Thread t = new Thread(r, prefix + "-" + seq.getAndIncrement());
          t.setUncaughtExceptionHandler(ConcurrentErrorLogHandler.INSTANCE); // 见 FU-02
          return t;
      }
  }
  ```
- 来源：阿里手册；JDK ThreadFactory Javadoc（"assign threads to named groups... useful for debugging"）。

### NM-02 【强制】不同业务语义的线程池不允许混用（一业务语义一池）

- **失效模式**：共享池 = 故障域共享。A 业务下游超时打满线程，B 业务全部饿死；队列共享导致 B 的延迟 SLA 被 A 破坏；无法按业务分别设拒绝策略与告警阈值。泰山版手册与《Java Concurrency in Practice》§8.1.2 均明确要求按任务类型分池（"用不同线程池执行延迟特性不同的任务，以免互相拖垮"）。
- ❌ `@Async` 全工程共用一个 `taskExecutor`，通知、报表、RPC 聚合全进去。
- ✅ `order-notify-pool` / `report-export-pool` / `rpc-agg-pool` 各自独立参数与监控。

### NM-03 【强制】任务内部再向"同一个池"提交子任务并阻塞等待——禁止（池内嵌套自等待 = 线程饥饿性死锁）

- **失效模式**：所有线程都在等自己提交的子任务，队列中的子任务永远轮不到执行——吞吐归零的伪死锁（JCiP §8.1.1 "Thread Starvation Deadlock"）。
- ❌
  ```java
  // 危险：父子任务同池
  List<Future<R>> fs = tasks.stream().map(t -> pool.submit(() -> {
      var sub = pool.submit(() -> load(t));      // 等待自己所在池的排队任务
      return combine(sub.get(2, TimeUnit.SECONDS));
  })).toList();
  ```
- ✅ 父任务与子任务分池（NM-02），或用 CompletableFuture 编排不阻塞线程（CF-04），或虚拟线程（子任务不占载体，VT-03）。
- 来源：JCiP §8.1.1；ThreadPoolExecutor Javadoc 队列/池权衡段。

### NM-04 【强制】禁止用 `parallelStream()` / 无 Executor 参数的异步 API 承载阻塞 IO

- **失效模式**：`parallelStream` 与 CompletableFuture 无参异步方法共用 `ForkJoinPool.commonPool()`（大小 = CPU-1）。阻塞 IO 会占死公共池线程，同 JVM 内所有依赖 commonPool 的功能（并行流、其他 CF 链）一起饥饿；commonPool 的 parallelism 是 JVM 全局的，无法按业务隔离。
- **CompletableFuture Javadoc 原文**："All async methods **without an explicit Executor argument** are performed using the `ForkJoinPool.commonPool()`"。
- ❌ `list.parallelStream().map(id -> httpClient.get(url+id)).toList();`
- ✅ `list.stream().map(...)...` 交给专用 IO 池 / 虚拟线程执行器；纯 CPU 计算才用 parallelStream。
- 来源：<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CompletableFuture.html>、ForkJoinPool Javadoc（commonPool 一节，`java.util.concurrent.ForkJoinPool.common.parallelism`）。

---

## C. 拒绝策略（RJ）

### RJ-01 【强制】显式声明拒绝策略，并按语义选择；默认只允许 AbortPolicy

JDK 内置 4 种（ThreadPoolExecutor Javadoc 原文）：

| 策略 | Javadoc 语义 | 适用 | 丢失什么 |
|------|-------------|------|---------|
| `AbortPolicy`（默认） | "the handler throws a runtime RejectedExecutionException upon rejection" | 需要感知失败、上层可补偿/重试的请求型业务 | 不丢任务，但必须处理异常 |
| `CallerRunsPolicy` | "the thread that invokes execute itself runs the task. This provides a simple feedback control mechanism that will **slow down the rate** that new tasks are submitted" | 批处理生产者限速回压；**不可**用于在线请求线程（会把池饱和传导为接口 RT 飙升） | 不丢任务；阻塞调用方 |
| `DiscardPolicy` | "a task that cannot be executed is **simply dropped**. This policy is designed only for those rare cases in which **task completion is never relied upon**" | 仅允许用于可丢弃遥测/心跳类任务 | **静默丢任务，不可审计** —— 业务任务禁用 |
| `DiscardOldestPolicy` | "the task at the head of the work queue is dropped, and then execution is retried (which can fail again...)" | 只关心最新数据的场景（行情快照、位置上报） | 丢**最老**任务且重试仍可能失败 |

- ❌ `new ThreadPoolExecutor.CachedThreadPool`（即 `newCachedThreadPool`）式的"永远不拒绝"。
- ✅ 请求型：AbortPolicy + RJ-02；快照型：DiscardOldestPolicy + 丢弃计数。
- 来源：ThreadPoolExecutor Javadoc "Rejected tasks" 节。

### RJ-02 【强制】拒绝必须可观测、可传播：禁止让 RejectedExecutionException 或静默丢弃无痕迹

- 规约：(a) 计数指标 `executor.rejected`（Micrometer 不自动产出拒绝计数，需自定义 handler 打点，见 MON-01）；(b) 对 `submit()` 系任务，被拒绝时必须让关联的 `CompletableFuture` 异常完成，否则调用方永远等待；(c) 关键任务落入重试表/DLQ。
- ❌ 默认 `DiscardPolicy`（无日志无指标地丢）；或 `future = pool.submit(task)` 抛 REE 后 future 为 null，调用方 NPE/悬挂。
- ✅
  ```java
  pool.setRejectedExecutionHandler((r, ex) -> {
      Metrics.counter("executor.rejected", "pool", name).increment();
      if (r instanceof TaskWrapper tw) tw.future().completeExceptionally(
              new RejectedExecutionException("pool " + name + " saturated", r));
      else log.warn("task dropped: {}", r);
  });
  ```
- 来源：ThreadPoolExecutor `RejectedExecutionHandler` Javadoc；Micrometer issue #1665（默认无 rejected 指标）<https://github.com/micrometer-metrics/micrometer/issues/1665>

### RJ-03 【推荐】CallerRunsPolicy 在 Spring MVC/WebFlux 内慎用；同时注意关闭期间的静默执行

- 失效模式：饱和时任务在 **Tomcat/Netty event 线程**上执行，接口 RT 由下游劣化放大为整机不可用；且 Javadoc 指出 executor 已 shutdown 时 CallerRunsPolicy "silently discards the task"（不会执行）——回压语义与丢弃语义在关闭期切换，需在规约标注。
- ✅ Web 请求线程派生任务用 Abort + 异步降级；批处理生产者线程可用 CallerRuns。

### RJ-04 【参考】池饱和告警应以"队列使用率 + active 比率"为准，而不是等拒绝发生

- 阈值建议（写入规约默认值）：queue 使用率 > 70% warning，> 90% critical；拒绝发生即 P0。详见 MON 段。

---

## D. 任务提交与结果获取（FU）

### FU-01 【强制】`Future.get()` 必须带超时（`get(timeout, unit)`）；禁止无参 `get()`/`join()` 裸调用

- 阿里手册（并发篇规约族）与 JDK 语义：无参 `get()` 无限阻塞，下游 hang → 调用线程（甚至 Web 线程）被扣住。
- ❌ `R r = pool.submit(task).get();`
- ✅ `R r = pool.submit(task).get(2, TimeUnit.SECONDS);` 并对 `TimeoutException` 决定 `cancel(true)` 与降级。
- 补充：`Future` 超时**不会自动取消**任务，规约要求 timeout 后显式 `cancel(true)` 释放池容量。
- 来源：`Future` Javadoc（"get()… throws InterruptedException, ExecutionException"；`cancel` 语义）；阿里手册。

### FU-02 【强制】提交进池的任务体必须自行捕获异常；`execute()` 路径依赖 UncaughtExceptionHandler，`submit()` 路径异常藏在 Future 里

- **失效模式**：`submit()` 提交后不 `get()` → 异常被吞（包在 `ExecutionException` 里，永远无人取）；`execute()` 抛出未捕获异常 → **工作线程死亡并可能被替换**（Javadoc：线程池"replace the thread if necessary"，某些容器/JDK 版本行为不一致），故障无声。
- **JDK 依据**：ThreadPoolExecutor Javadoc `afterExecute` 示例专门演示了 "`t == null && r instanceof Future && ((Future)r).isDone()` → `((Future)r).get()`" 来打捞被吞的异常。
- ❌ `pool.execute(() -> riskyCall());`（异常只进默认 UEH）；`pool.submit(() -> riskyCall());`（异常彻底静默）
- ✅ 任务体内 try-catch + 上报；或统一经 `TaskDecorator`/包装器打日志；或覆写 `afterExecute`（按 Javadoc 示例）。Spring `ThreadPoolTaskExecutor` 场景配 `AsyncUncaughtExceptionHandler`（见 CF/Spring 段）。
- 来源：ThreadPoolExecutor Javadoc（afterExecute 代码段）。

### FU-03 【强制】Callable 任务超时后必须 `cancel(true)`，且任务对中断响应正确（阻塞调用可中断，或轮询 `Thread.interrupted()`）

- 依据：`FutureTask.cancel(mayInterruptIfRunning=true)` 仅发出 interrupt；不响应中断的任务（`synchronized` 内阻塞、native 调用）不会退出，池容量实际未回收。
- 来源：`Future`/`FutureTask` Javadoc；ExecutorService Javadoc（"tasks that fail to respond to interruption may never terminate"）。

### FU-04 【推荐】对外 API 返回 `CompletableFuture` 而非 `Future`；等待多个任务优先 `allOf + 组合` 而非逐个 `get`

- 逐个 `get()` 会串行累加超时（N 个 2s 超时最坏 2N 秒）；见 CF-03 的正确编排写法。

---

## E. 优雅关闭（SD）

### SD-01 【强制】标准关闭序列：`shutdown()` → `awaitTermination(t)` → 超时则 `shutdownNow()` → 再等待 → 仍未终止记录告警；中断当前线程时也要 `shutdownNow()` 并恢复中断位

- **JDK 官方惯用法（ExecutorService Javadoc 原文代码）**：
  ```java
  void shutdownAndAwaitTermination(ExecutorService pool) {
      pool.shutdown();
      try {
          if (!pool.awaitTermination(60, TimeUnit.SECONDS)) {
              pool.shutdownNow();
              if (!pool.awaitTermination(60, TimeUnit.SECONDS))
                  System.err.println("Pool did not terminate");
          }
      } catch (InterruptedException ex) {
          pool.shutdownNow();
          Thread.currentThread().interrupt();
      }
  }
  ```
- 语义依据：`shutdown()`="previously submitted tasks are executed, but no new tasks will be accepted"；`shutdownNow()`="Attempts to stop all actively executing tasks... returns a list of the tasks that were awaiting execution"（且是 best-effort，靠 interrupt）。
- **规约补充**：等待时长必须小于外层部署超时（见 SD-04）；`shutdownNow()` 返回的未执行任务列表必须处理（落盘/重投/告警），不得丢弃。
- 来源：<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ExecutorService.html>

### SD-02 【强制】JVM 退出路径必须触发线程池关闭：ShutdownHook 或容器生命周期托管

- ❌ 静态池 + `System.exit`/main 结束（非守护线程导致 JVM 挂住不退出，或守护线程导致任务被腰斩）。
- ✅ 非 Spring：`Runtime.getRuntime().addShutdownHook(...)` 调 SD-01。
- ✅ Spring：`ThreadPoolTaskExecutor.setWaitForTasksToCompleteOnShutdown(true)` + `setAwaitTerminationSeconds(n)`（destroy 阶段执行）；裸 `ThreadPoolExecutor` 用 `@Bean(destroyMethod="shutdown")` + 自定义 SmartLifecycle 完成 awaitTermination。
- 来源：Spring `ThreadPoolTaskExecutor` Javadoc；Spring Boot shutdown hook 描述 <https://docs.spring.io/spring-boot/reference/features/spring-application.html>

### SD-03 【强制】关闭顺序：先停入口（流量/消费者），再停处理池，最后释放资源；用 `SmartLifecycle` phase 表达

- Spring Boot 优雅停机 "performed in the **earliest phase** of stopping SmartLifecycle beans"（web server 先拒新请求）；规约要求 MQ 消费者容器、`@Scheduled`、任务池按 phase 递进关闭，防止"入口关了、队列还在消费到已销毁的下游"。
- 来源：<https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html>

### SD-04 【强制】K8s 场景：`terminationGracePeriodSeconds` 必须 ≥ 优雅停机窗口 + 缓冲；用 `preStop` 消解 SIGTERM 与 Endpoint 摘除的竞态

- **证据链**：
  - K8s：SIGTERM 发给 PID 1，默认宽限 30s，超时 SIGKILL；且 "**There is a race between sending SIGTERM to the container's main process and removing it from the Service endpoints**"——信号到达时流量可能仍进不来/还在进。<https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
  - Spring Boot：web 优雅停机已默认开启（"Graceful shutdown is enabled by default with all three embedded web servers"），窗口 = `spring.lifecycle.timeout-per-shutdown-phase`（文档示例 20s，默认 30s）。<https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html>
- **规约推导公式**：`gracePeriod ≥ preStop sleep(2~5s) + timeout-per-shutdown-phase + awaitTermination(池) + 5s 缓冲`。SIGKILL 腰斩在途任务 = 数据不一致。
- ✅
  ```yaml
  lifecycle: { preStop: { exec: { command: ["/bin/sh","-c","sleep 5"] } } }
  terminationGracePeriodSeconds: 75   # 5 + 30(web) + 30(pool) + 10 缓冲
  ```
  ```properties
  spring.lifecycle.timeout-per-shutdown-phase=30s
  ```

### SD-05 【推荐】消息/任务系统关闭时必须"消费完再退"：先 stopFire、等待 active 归零、再关闭连接

- 通用要求（Kafka `close(Duration)`、Rabbit `setMissingQueuesFatalWhenNull`/listener stop 同理）：消费者容器关闭超时取"最慢任务耗时"，超时后未 ack 消息必须重投而非静默。规约给判据：关闭日志需打印未完成任务数与队列残留数。（Spring for Kafka/Rabbit 文档 graceful shutdown 支持节）

---

## F. 阻塞队列选型（Q）

### Q-01 【强制】线程池 workQueue 与生产/消费管道一律使用有界队列（SynchronousQueue 除外，其容量为 0）

- 证据：ThreadPoolExecutor Javadoc 对无界队列的警示（见 TP-01/03）；`ArrayBlockingQueue` Javadoc："A bounded blocking queue backed by an array... **Once created, the capacity cannot be changed.**"
- 内存特征写入规约：Array = 固定数组（预分配，无节点对象）；Linked = 每元素一个节点对象（有 GC/缓存开销）；Synchronous = 零存储；DelayQueue = 无界堆。

### Q-02 【推荐】ArrayBlockingQueue vs LinkedBlockingQueue：默认 Array；要求吞吐且可容忍抖动再选 Linked（必须显式 capacity）

- Javadoc 原文："Linked queues **typically have higher throughput** than array-based queues but **less predictable performance** in most concurrent applications."；Array："Attempts to put an element into a full queue will result in the operation blocking"，并有公平模式选项——"Fairness generally decreases throughput but reduces variability and avoids starvation."
- ✅ `new ArrayBlockingQueue<>(cap)`（默认可预测）；`new LinkedBlockingQueue<>(cap)`（禁止无参构造）。

### Q-03 【推荐】SynchronousQueue 仅用于"直接交接"：必须搭配可增长到足够大的 maxPool（或虚拟线程执行器），并接受拒绝风险

- Javadoc 原文："Synchronous queue does not have any internal capacity, not even a capacity of one"；ThreadPoolExecutor Javadoc 警告："Direct handoffs **generally require unbounded maximumPoolSizes** to avoid rejection... This in turn admits the possibility of **unbounded thread growth**." → 规约：用 SynchronousQueue 时 maxPool 必须有界 + Abort，形成快速拒绝而非无限建线程。
- 适用：任务重、不希望排队（来了就得有线程干，否则拒绝降级）；`newCachedThreadPool` 即用它，所以禁配（TP-01）。

### Q-04 【参考】LinkedTransferQueue：需要 transfer/tryTransfer 语义或最高并发吞吐的无锁场景

- Javadoc 原文："An **unbounded** TransferQueue based on linked nodes... orders elements FIFO"；注意 "the size method is **NOT** a constant-time operation"（遍历计数，监控采样昂贵）。默认无界 → 纳入 Q-01 例外审查。

### Q-05 【推荐】延迟/超时调度语义用 `DelayQueue` 或 `ScheduledThreadPoolExecutor`，不要轮询时间戳

- `DelayQueue` 只暴露到期元素（"only elements whose delay has expired can be taken"），无界，元素须实现 `Delayed`。适用：订单超时关闭、缓存过期扫描。注意与虚拟线程结合时每队列一个消费任务即可。

### Q-06 【参考】极限低延迟高吞吐管道选 LMAX Disruptor（环形缓冲区），而非更长的 BlockingQueue 链

- Disruptor 论文："a high performance alternative to bounded queues for exchanging data between concurrent threads"；环 = 预分配有界数组（天然的有界背压），序号屏障代替锁竞争。规约定位：仅在性能剖析证明 JDK 队列是瓶颈时引入；否则 BlockingQueue 优先（避免自研调度轮子）。
- 来源：<https://lmax-exchange.github.io/disruptor/disruptor.html>

---

## G. CompletableFuture 与异步编排（CF）

### CF-01 【强制】所有异步方法必须传显式 Executor 参数（`supplyAsync(supplier, executor)`），禁止依赖默认 commonPool

- Javadoc 原文（见 NM-04）："All async methods without an explicit Executor argument are performed using the ForkJoinPool.commonPool()..."。
- ❌ `CompletableFuture.supplyAsync(() -> callDownstream())`
- ✅ `CompletableFuture.supplyAsync(() -> callDownstream(), ioExecutor)`
- 例外：纯 CPU 短计算。规约同时要求传入的 executor 满足 TP/NM 全部规则。

### CF-02 【强制】每个对外暴露的 CF 链必须声明超时：`orTimeout`（失败传播）或 `completeOnTimeout`（降级值）二选一，禁止裸链等待上游

- Javadoc 语义："orTimeout: **Exceptionally completes** this CompletableFuture with a TimeoutException if not otherwise completed before the given timeout"；"completeOnTimeout: Completes... with the **given value** if not otherwise completed"。
- ✅
  ```java
  CompletableFuture<Item> f = CompletableFuture
      .supplyAsync(this::loadRemote, ioPool)
      .orTimeout(300, TimeUnit.MILLISECONDS);           // 注意: orTimeout 只完成 Future,不中断底层任务
  ```
- **规约补充（易错点）**：超时不会中断已在执行的线程任务；若需释放线程，组合 `whenComplete` 触发 cancel 或使用可中断任务（FU-03）。JDK 9 起 `CompletableFuture.cancel(true)` **不会中断**执行线程（与 FutureTask 不同），需要中断必须持有底层 `Future` 引用。
- 来源：CompletableFuture Javadoc。

### CF-03 【强制】禁止 `allOf(...).join()` 后逐个 `get()` 的"伪并行真串行"与阻塞链；等待要在非业务线程完成

- 失效模式：在 Web/池线程上 `join()` = 该线程整段等待被扣住；`allOf` 本身不聚合结果，常见错法是 `allOf(...).thenApply(v -> futures.stream().map(CompletableFuture::join))` 在 commonPool 上执行 join（占公共池线程）。
- ✅
  ```java
  List<CompletableFuture<A>> fs = ids.stream()
      .map(id -> CompletableFuture.supplyAsync(() -> load(id), ioPool)
                                  .orTimeout(300, TimeUnit.MILLISECONDS))
      .toList();
  CompletableFuture<List<A>> all = CompletableFuture.allOf(fs.toArray(CompletableFuture[]::new))
      .thenApply(v -> fs.stream().map(CompletableFuture::join).toList()) // 已全部完成,join 不阻塞
      .asyncCancelOnTimeout?  → 用 .orTimeout(400, MS) 包一层总超时
      ;
  ```
  并把 `all` 交给调用方异步消费（Controller 返回 CF，Spring MVC 异步支持），而不是中间 `join()`。
- 来源：CompletableFuture Javadoc（join："if a computation involved... threw an exception, this method throws an (unchecked) CompletionException with the underlying exception as its cause"）。

### CF-04 【强制】组合用 `thenCompose`（扁平化），禁止 `thenApply(supplyAsync...)` 造成嵌套 CF 再 `join`

- 失效模式：`thenApply` 返回 `CF<CF<T>>`，忘 join 时内层结果丢失/悬挂；链复杂不可读。
- ❌ `a.thenApply(x -> CompletableFuture.supplyAsync(() -> b(x), pool)).join()`
- ✅ `a.thenCompose(x -> CompletableFuture.supplyAsync(() -> b(x), pool)).thenApply(this::map)`

### CF-05 【强制】异常路径显式收尾：`exceptionally`/`handle` 必须转译降级值或重新抛出，禁止 `exceptionally(t -> null)` 静默吞错

- 语义依据：未消费的异常完成会沿链传播，若终点无人 `whenComplete/join/exceptionally`，异常**完全丢失**（没有 UEH 兜底——与 execute 路径不同）。规约：每个链终端必须有一个"日志+指标"型 `whenComplete`。
- ✅ `.exceptionally(ex -> { log.warn("...", ex); return fallbackValue; })`

### CF-06 【推荐】`thenApplyAsync/thenComposeAsync` 需要换线程时必须带 executor；无 Executor 的 Async 变体同样落 commonPool（见 CF-01）。纯 CPU 转换用同步 `thenApply`，避免无谓线程跳跃。

### CF-07 【参考】结构化并发（JDK 19–24 preview, JEP 453；JDK 25 以 JEP 505 重做后仍为 preview）是"一组子任务当一个单元"的官方方向

- JEP 453："treat groups of related tasks running in different threads as a **single unit of work**"，失败级联、线程不逃逸（"This is a thread leak which, at best, wastes resources"）。JEP 505（JDK 25）："StructuredTaskScope is now opened via **static factory methods**"、"fork method changed to return a **Subtask** rather than a Future"、接口 `extends AutoCloseable`。
- **规约标注版本适用性**：Java 21 用 `ShutdownOnSuccess/ShutdownOnFailure` + `join()`；Java 25+ API 改为 `openAny()`/`openTimeout()` 等工厂 + try-with-resources `close()`；跨版本库慎依赖 preview。写 SDD 规约时给出"优先 CompletableFuture 编排；仅在团队锁定 JDK 版本且启用 preview 时允许 StructuredTaskScope"。
- 来源：<https://openjdk.org/jeps/453>、<https://openjdk.org/jeps/505>

---

## H. 锁、原子类与并发容器（LK）

### LK-01 【强制】`ReentrantLock` 两种正确模板：阻塞式 lock 必须"lock 在 try 外、unlock 在 finally"；tryLock 必须带超时且**先判持有再决定 unlock**

- 阿里手册原文（强制）："在使用阻塞等待获取锁的方式中，必须在 try 代码块**之外**、并且在加锁方法与 try 代码块之间没有任何可能抛出异常的方法调用"（若 lock() 前抛异常，finally unlock 会解别人的锁）。
- 阿里手册原文（强制）："在使用尝试机制来获取锁的方式中，进入业务代码块之前，必须**先判断当前线程是否持有锁**"。
- Javadoc 原文：`tryLock()`="Acquires the lock only if it is not held by another thread at the time of invocation"；`tryLock(timeout)`：dormant until "the lock is acquired... or interrupted... or the **given waiting time elapses**"（超时/中断响应可避免死锁无限等待）。
- ✅
  ```java
  lock.lock();                       // try 之外
  try { doWork(); } finally { lock.unlock(); }

  if (lock.tryLock(200, TimeUnit.MILLISECONDS)) {
      try { doWork(); } finally { lock.unlock(); }
  } else { metrics.mark("lock.timeout"); return degrade(); }
  ```
- ❌ `try { lock.lock(); ... } finally { lock.unlock(); }`（lock 进 try）；`tryLock()` 失败分支仍 unlock（IllegalMonitorStateException）。

### LK-02 【强制】多资源加锁必须全局固定顺序（防死锁）；能缩小到单锁的不用嵌套

- 阿里手册原文（强制）："对多个资源、数据库表、对象同时加锁时，需要保持一致的加锁顺序，否则可能会造成死锁。"
- 工程手段：按对象 id 排序加锁 / 用 tryLock 超时兜底 / `lock(order) -> lock(item)` 单向。

### LK-03 【强制】锁粒度最小化：能锁区块不锁方法体；锁内禁止 IO/RPC/日志刷盘等慢操作

- 阿里手册原文（强制）："高并发时，同步调用应该去考量锁的性能损耗。能用无锁数据结构，就不要用锁；能锁区块，就不要锁整个方法体；能用对象锁，就不要用类锁。避免在锁代码块中调用 RPC 方法。"
- 来源：阿里手册并发篇（同步调用性能损耗条 + 附录说明）。

### LK-04 【强制】volatile / Atomic / 锁 决策表（写入规约附录）

| 场景 | 选择 | 依据 |
|------|------|------|
| 一写多读可见性（状态开关） | `volatile` | 阿里手册（参考）："volatile 解决多线程内存不可见问题。对于一写多读，是可以解决变量同步问题，但是如果多写，同样无法解决线程安全问题" |
| 单变量 CAS（count++、发布计数低） | `AtomicLong/AtomicInteger` | JCP §11.4 |
| 高频并发累加、偶尔读 | `LongAdder` | Javadoc："usually preferable to AtomicLong when multiple threads update a common sum... Under high contention, expected throughput of this class is significantly higher, **at the expense of higher space consumption**"；"not for fine-grained synchronization control"（不能当同步原语） |
| 复合不变量（check-then-act、多字段原子变更） | 锁 / 并发容器复合方法 | CHM Javadoc：聚合方法结果 "typically useful only when a map is **not undergoing concurrent updates**" |
| 对象不变式保护 | `synchronized`（优于显式锁，除非需超时/可中断/公平） | JEP 491/Java 24 后 synchronized 对虚拟线程不再有 pinning 劣势 |

### LK-05 【强制】双重检查锁（DCL）延迟初始化必须 `volatile` 目标字段

- 阿里手册原文（推荐，规约升级为强制）："通过双重检查锁（double-checked locking）... 存在隐患，推荐将目标属性声明为 volatile 型"。
- ❌ 非 volatile 的 `private static Instance instance;`（指令重排导致半初始化对象逃逸）
- ✅ `private static volatile Instance instance;`；或直接静态 holder 惰性类（无锁无坑，推荐首选）。

### LK-06 【强制】禁止在 `ConcurrentHashMap` 上写 check-then-act；复合动作用 `computeIfAbsent/compute/merge`

- ❌ `if (!map.containsKey(k)) map.put(k, v);`（竞态）
- ✅ `map.computeIfAbsent(k, key -> build(key))`
- **但 mapping function 有硬约束**（Javadoc 原文）："Some attempted update operations on this map by other threads may be **blocked while computation is in progress**, so the computation should be **short and simple**"；"must **not** attempt to update any other mappings of this Map"（禁止递归修改本 map / 在里面做 IO——会锁 bin 拖垮全表）。
- 来源：ConcurrentHashMap Javadoc。

### LK-07 【强制】禁止对 `ConcurrentHashMap`/并发容器的 `size()/isEmpty()` 结果做业务控制（弱一致）

- Javadoc 原文（见 LK-04 表）：聚合结果只适合 monitoring/estimation，不适合 program control；迭代器 "weakly consistent"。
- 业务示例：`if (map.size() >= LIMIT)` 限流——竞态超限。✅ 用 `AtomicInteger` 配 `incrementAndGet` 判断，或 `LongAdder` 仅做观测。

### LK-08 【强制】并发场景禁止使用非线程安全容器（HashMap/ArrayList/SimpleDateFormat 等）；HashMap 高并发 resize 有死链/数据损坏风险

- 阿里手册原文（参考）："HashMap在容量不够进行resize时由于高并发可能出现死链，导致CPU飙升"（JDK7 头插法是死链根因；JDK8 仍会丢数据）。规约级别定为【强制】（对共享可变状态）。
- ✅ `ConcurrentHashMap` / `Collections.synchronizedMap`（低并发）/ 不可变 `Map.copyOf`（读多写少初始化一次）。
- ✅ 日期：`DateTimeFormatter`（线程安全）替代 SimpleDateFormat（阿里手册强制条原文）。

### LK-09 【强制】`CountDownLatch`/等待-通知必须有超时兜底；`countDown()` 放 finally

- 阿里手册原文（推荐）："使用CountDownLatch进行异步转同步操作，每个线程退出前必须调用countDown方法，线程执行代码注意catch异常，确保countDown方法被执行到"。
- ❌ `latch.await();`（某任务漏 countDown → 永久挂起）
- ✅ `if (!latch.await(3, TimeUnit.SECONDS)) log/degrade;`；工作线程内 `try { ... } finally { latch.countDown(); }`

### LK-10 【推荐】乐观锁/悲观锁按冲突率选择；资金类强制悲观锁

- 阿里手册原文（强制）："并发修改同一记录时，避免更新丢失，需要加锁... 如果每次访问冲突概率小于20%，推荐使用乐观锁，否则使用悲观锁。乐观锁重试次数不得小于3次"；（推荐）："资金相关的金融敏感信息，使用悲观锁策略"。

---

## I. ThreadLocal / MDC（TL）

### TL-01 【强制】线程池场景使用 ThreadLocal 必须 `try-finally` 中 `remove()`

- 阿里手册原文（强制）："必须回收自定义的 ThreadLocal 变量，尤其在线程池场景下，线程经常会被复用，如果不清理自定义的 ThreadLocal 变量，可能会影响后续业务逻辑和造成内存泄露等问题。尽量使用 try-finally 块进行回收。"
- **失效模式**：key 被 GC 后 value 挂在复用线程的 ThreadLocalMap 上（stale entry 只靠探测式清理）→ 内存泄漏 + **串数据**（上一个请求的租户上下文被下一个请求读到——安全事故级）。
- ❌ `USER_CTX.set(u); handle();`（无 remove）
- ✅ `try { USER_CTX.set(u); handle(); } finally { USER_CTX.remove(); }`
- 来源：阿里手册；`ThreadLocal` Javadoc（"weak references" 实现注记）。

### TL-02 【参考】ThreadLocal 对象使用 static 修饰；ThreadLocal 不是共享变量同步方案

- 阿里手册原文（参考）："ThreadLocal对象建议使用static修饰，他无法解决共享对象的更新问题"。

### TL-03 【强制】MDC/用户上下文/租户上下文必须显式传播进池线程；禁止假设子线程自动可见

- 事实：MDC 基于 ThreadLocal（log4j/logback `MDC` Javadoc），`InheritableThreadLocal` 只对**新建**子线程有效，池内复用线程不继承——阿里 TTL 项目原话："InheritableThreadLocal 在池化线程（线程池）方式下**不符合**线程之间上下文传递需求"。
- ✅ 方案一（Spring）：`ThreadPoolTaskExecutor.setTaskDecorator(runnable -> { Map<String,String> ctx = MDC.getCopyOfContextMap(); return () -> { try { if (ctx!=null) MDC.setContextMap(ctx); runnable.run(); } finally { MDC.clear(); } }; });`
- ✅ 方案二（阿里 TTL）：`TtlExecutors.getTtlExecutorService(pool)` 或 `TtlRunnable.get(task)` 包裹。
- 来源：<https://github.com/alibaba/transmittable-thread-local>；Spring `TaskDecorator` Javadoc（"decorates the Runnable... useful for transferring execution context"）。

### TL-04 【强制】共享可变 `SimpleDateFormat` 禁止 static 化；改用 `java.time.format.DateTimeFormatter`（不可变、线程安全）

- 阿里手册原文（强制）："SimpleDateFormat是线程不安全的类，一般不要定义为static变量，如果定义为static，必须加锁，或者使用DateUtils工具类"。Java 8+ 直接 DateTimeFormatter（JDK Javadoc："Immutable and thread-safe"）。

### TL-05 【强制】`Random` 多线程共享改用 `ThreadLocalRandom`（或 `RandomGenerator` JDK17+）

- 阿里手册原文（推荐，规约升为推荐并给实现判据）："避免Random实例被多线程使用，虽然共享该实例是线程安全的，但会因竞争同一seed导致的性能下降"。
- ❌ `static final Random R = new Random();` 多线程 `nextInt`（CAS 自旋竞争种子）
- ✅ `ThreadLocalRandom.current().nextInt(100)`；JDK 17+ `RandomGenerator.of(...)` 可配 SplittableGenerator。

### TL-06 【推荐】虚拟线程时代慎用 ThreadLocal 缓存对象（数量巨大）

- Oracle 官方指南原文："caching reusable objects is fundamentally at odds with virtual threads"；"because there may be a great many virtual threads running concurrently, the expensive object may consume quite a lot of memory."（详见 VT-05）
- ✅ 上下文传递优先方法参数/结构化作用域；确需 ThreadLocal 时控制 value 体积并确保 remove。
- 来源：<https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html>

---

## J. 虚拟线程（VT）

### VT-01 【强制】版本适用性声明：虚拟线程自 JDK 21（JEP 444）正式；JDK 24 修复 synchronized pinning（JEP 491）；生产建议 JDK 21+，高 synchronized 负载建议 24+

- JEP 444（21）交付 `Thread.ofVirtual()`、`Executors.newVirtualThreadPerTaskExecutor()`。
- JEP 491（24）："Blocking to acquire a monitor will unmount a virtual thread and release its carrier"，但 "virtual thread **pins the carrier due to a native frame** on the stack"（native 调用仍钉住）。
- Spring 侧：Spring Boot 3.2+ / Framework 6.1+ 支持 `spring.threads.virtual.enabled=true`。
- 规约写法要求：所有 VT 相关条款必须标注"适用于 JDK≥21"，并禁止对 JDK 8/11 项目输出虚拟线程方案。

### VT-02 【强制】禁止池化虚拟线程；使用 thread-per-task

- JEP 444 原文："Virtual threads are cheap and plentiful, and thus **should never be pooled**." Oracle 指南："Pools are designed to share scarce resources, and virtual threads aren't scarce"。
- ✅ `try (var executor = Executors.newVirtualThreadPerTaskExecutor()) { ... }`（JDK 19+ 的 ExecutorService 支持 try-with-resources，close 会等待全部任务——与 SD-01 语义天然一致）
- ❌ `Executors.newFixedThreadPool(200, Thread.ofVirtual().factory())`（自造 200 并丢掉了扩展性）。

### VT-03 【强制】限流用 `Semaphore`/下游连接池本身，不用"固定大小虚拟线程池"

- JEP 444 原文："Instead use constructs specifically designed for that purpose, such as semaphores"；Oracle 指南："Database connection pools themselves serve as a semaphore... There is no need to add an additional semaphore on top of the connection pool."
- ✅ `try (var s = new Semaphore(50)) { s.acquire(); ... }` 保护受限下游。
- **规约例外条款（写死）**：与虚拟线程"同构的池化禁令"——任何把 VT 数量重新限制回池大小的技巧都视为违规，除非有明确性能论证。

### VT-04 【强制】以下场景不得迁移到虚拟线程：CPU 密集型计算、对线程数敏感的旧 API、依赖 ThreadLocal 缓存重对象的热点、持有 OS 稀缺资源需要串行化的临界区

- Oracle 指南原文："Virtual threads are suitable for running tasks that spend most of the time blocked... However, they **aren't intended for long-running CPU-intensive operations**"（CPU 并行仍用平台线程池/parallelStream/ForkJoinPool）。
- JEP 444 兼容性注记：期望"池=低线程数"的 API/原生库（如部分 JNI 驱动）在百万线程下行为异常。
- 经验阈值（Oracle 指南原文）："if your application never has 10,000 virtual threads or more, it is unlikely to benefit from virtual threads."

### VT-05 【强制】JDK 21–23 运行虚拟线程代码必须持续监测 pinning；synchronized 块内避免阻塞 IO，优先 `ReentrantLock`

- 事实链：JDK 21–23 中 "performing a blocking operation while inside a synchronized block or method causes the JDK's virtual thread scheduler to block a precious OS thread... We call that situation 'pinning'"（Oracle 指南）。
- 监测：JFR 事件 `jdk.VirtualThreadPinned` 默认开启、阈值 20ms（"This event is enabled by default with a threshold of 20 ms"）；诊断开关 `-Djdk.tracePinnedThreads=full|short`。
- ✅ Java 24+（JEP 491）后 synchronized 不再是首要优化对象，但 native 帧仍会 pin（JDBC/加密库 native 方法是真实风险）。
- 规约：JDK 21–23 项目把"新增 synchronized 块内含阻塞调用"列为【强制】禁止项；24+ 降为【推荐】。

### VT-06 【强制】Spring Boot 开启虚拟线程的配置写法与副作用认知

- Spring Boot 文档原文："When virtual threads are enabled (using Java 21+ and `spring.threads.virtual.enabled` set to true) this will be a `SimpleAsyncTaskExecutor` that uses **virtual threads**"（applicationTaskExecutor 与调度器同步切换）；否则默认 "a `ThreadPoolTaskExecutor` with sensible defaults... uses **8 core threads** that can grow and shrink according to the load"。
- **Boot 3.2+ 注意**：`SimpleAsyncTaskExecutor` 默认**不复用线程**且并发默认无上限（Spring 7.0.9 Javadoc：concurrencyLimit default "-1 indicates **no concurrency limit** at all"）；虚拟线程模式=每任务一线程。若下游连接池有限，用 `Semaphore`/池上限保护（VT-03），而不是回头配 ThreadPoolTaskExecutor 又忘掉队列。
- **JVM 保活坑**（Boot 官方原文）："To keep the JVM running in all cases, it is recommended to set the property `spring.main.keep-alive` to true. This ensures that the JVM is kept alive, even if all threads are virtual threads."
- 来源：<https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html>、<https://docs.spring.io/spring-boot/reference/features/spring-application.html>、`SimpleAsyncTaskExecutor` Javadoc <https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/core/task/SimpleAsyncTaskExecutor.html>

### VT-07 【推荐】Spring 生态构建器 API 演进：旧的 `TaskExecutorBuilder` 无参构造已废弃，虚拟线程开关在 Framework 6.1 用 `setVirtualThreads(true)`

- 证据：Spring Boot 3.2.1 Javadoc——`TaskExecutorBuilder()` "**Deprecated, for removal**: This API element is subject to removal in a future version"，"since 3.2.0 for removal in 3.4.0 in favor of `ThreadPoolTaskExecutorBuilder`"（平台线程）与 `SimpleAsyncTaskExecutorBuilder`（虚拟线程/每任务线程）。Spring Framework `SimpleAsyncTaskExecutor.setVirtualThreads(boolean)`（"Since: 6.1... Requires Java 21 or higher"）。
- 规约：生成 Spring 代码时，平台线程池用 `ThreadPoolTaskExecutorBuilder`/显式 `ThreadPoolTaskExecutor`；`new SimpleAsyncTaskExecutor()` 无参（默认线程名难读）应改为带前缀构造 `new SimpleAsyncTaskExecutor("order-notify-")`，与 NM-01 一致。
- 来源：<https://docs.spring.io/spring-boot/docs/3.2.1/api/org/springframework/boot/task/TaskExecutorBuilder.html>

---

## K. 可观测性与诊断（MON）

### MON-01 【强制】每个业务线程池必须暴露：poolSize / core / max / active / queueSize / queueRemaining / completed / **rejected**

- Micrometer `ExecutorServiceMetrics` 绑定 gauge：`executor.active`、`executor.idle`、`executor.pool.size`、`executor.pool.core`、`executor.pool.maximum`、`executor.pool.queue.size`、`executor.pool.queue.remaining`、`executor.completed`（源码 `micrometer-core/.../binder/jdk/ExecutorServiceMetrics.java`，<https://github.com/micrometer-metrics/micrometer/blob/main/micrometer-core/src/main/java/io/micrometer/core/instrument/binder/jdk/ExecutorServiceMetrics.java>）。
- **rejected 计数默认没有**（JDK `ThreadPoolExecutor` 不暴露 rejectedCount）→ 必须由自定义 handler 打点（RJ-02）。这是规约可检查判据：`executor_rejected_total{pool=...}` counter 必须存在。
- Spring Boot：注入 `MetricsSupport`/`ThreadPoolTaskExecutorCustomizer` 里 `ExecutorServiceMetrics.monitor(meterRegistry, executor, "order-notify")`。

### MON-02 【强制】故障排查工具链标准化：线程栈转储与死锁检测

- 平台线程：`jstack <pid>`（自动报告 "Found Java-level deadlock" 环）或 `jcmd <pid> Thread.print`；生产镜像保留 JDK 自带工具。来源：<https://docs.oracle.com/en/java/javase/21/docs/specs/man/jstack.html>
- 虚拟线程（21+）：普通 thread dump **看不到**虚拟线程（`Thread.getAllStackTraces()` 只返回平台线程，JEP 444 原文）；用 `jcmd <pid> Thread.dump_to_file -format=json|text <file>`（Oracle 指南原文列出）+ `jfr print --events jdk.VirtualThreadStart,jdk.VirtualThreadEnd,jdk.VirtualThreadPinned,jdk.VirtualThreadSubmitFailed recording.jfr`。
- OOM/队列堆积取证：`-XX:+HeapDumpOnOutOfMemoryError`；队列持有任务引用是"内存被任务参数撑爆"的直接解释，heap dump 里 `LinkedBlockingQueue$Node` 数组巨大为特征。
- 判据写入规约：诊断文档必须给出容器内 `jcmd 1 Thread.dump_to_file -format=json /tmp/td.json` 示例。

### MON-03 【推荐】饱和前告警 + 资源保护默认值

- 建议默认告警：`executor_queue_usage > 0.7`、`executor_active / executor_pool_max > 0.9` 持续 1min；拒绝发生即时告警。等待队列时间（任务打点 enqueue→start）比 active 数更早暴露"排队延迟"。
- 与 SLO 联动：TP-03 的容量推理公式应在注释/看板引用，实现"容量决策可追溯"。

---

## L. Java 21+ 时代失效/存疑的常见规则

| # | 常见规则 | Java 21+ 状态 | 规约建议写法 |
|---|---------|--------------|-------------|
| 1 | "线程资源必须通过线程池提供，不允许自行显式创建线程"（阿里·强制） | **部分过时**：JEP 444 推荐 thread-per-task，虚拟线程即"直接创建线程"且不应池化 | 拆成两条：平台线程仍走池；IO 密集 + JDK≥21 允许/推荐 `newVirtualThreadPerTaskExecutor`，禁止裸 `new Thread` 循环创建平台线程 |
| 2 | "禁止 Executors 创建线程池"（阿里·强制） | 仍然成立（风险是"无界"而非"工厂本身"）；但 `newVirtualThreadPerTaskExecutor` 是官方提供的安全工厂方法 | 规则改为"禁止产生**无界队列/无界线数量**的构造；虚拟线程工厂例外但必须配限流（VT-03）与关闭（try-with-resources）" |
| 3 | core vs max 的"固定大小=core=max"（经典建议） | **存疑**：有界队列很大时 max 几乎永不生效（TP-02 顺序）；对 IO 型负载，"小队列+可扩容"或"直接交接"各有场景 | 规约要求按 TP-02 顺序注释参数意图，禁止"core≠max 且大队列"的矛盾组合无注释存在 |
| 4 | IO 密集线程池大小 N_cpu×(1+W/C) | **被虚拟线程取代**：IO 密集不再需要估算池大小；CPU 密集公式仍有效 | 分版本：JDK<21 用公式+压测；JDK≥21 IO 型默认虚拟线程 + Semaphore |
| 5 | "synchronized 是原语，优于 ReentrantLock" 与 DCL 用 synchronized | VT 语境变化：21–23 synchronized 内阻塞会 pin 住载体线程（性能级错误），此时显式锁更优；24（JEP 491）修复后回归简单优先 | 按 VT-05 的版本分层写 |
| 6 | CallerRunsPolicy 是安全兜底 | **存疑**：web 请求线程被回压占用可能拖垮整机（RJ-03）；关闭期静默丢弃 | 规约限定适用场景 |
| 7 | ThreadLocal 传递用 InheritableThreadLocal | 池化线程失效（TL-03），虚拟线程下更糟（VT-05/Oracle "fundamentally at odds"） | 强制 TaskDecorator/TTL 或参数显式传递 |
| 8 | `Future.cancel(true)` 一定中断执行体 | CompletableFuture 的 cancel **不会**中断线程（CF-02）；Future 家族的 `FutureTask` 才会 interrupt | 规约区分 `java.util.concurrent.Future` 与 CF |
| 9 | 结构化并发可直接上生产（JEP 453） | **未定型**：21–24 均为 preview，JDK 25 JEP 505 重写 API（Subtask/AutoCloseable）且仍是 preview | 除非锁定版本并开 preview，否则不写进生成代码（CF-07） |

---

## M. 研究问题 → 证据对照

1. **参数语义/顺序/大小启发式/有界队列**：TP-01…04，核心证据 = ThreadPoolExecutor Javadoc（"only if the queue is full"、trade-off 段、unbounded growth 警示）。
2. **拒绝策略全表与失败传播**：RJ-01…04，证据 = Javadoc 四策略原文 + Micrometer issue #1665（rejected 无默认指标）。
3. **卫生规则（命名/分池/commonPool/Future.get/execute 异常/ThreadLocal 传播）**：NM-01…04、FU-01…02、TL-01/03，证据 = 阿里手册强制条原文 + CompletableFuture Javadoc + afterExecute 示例 + TTL README。
4. **CompletableFuture 规则**：CF-01…06，证据 = Javadoc 默认 commonPool 声明、orTimeout/completeOnTimeout 原文、join 的 CompletionException 语义。
5. **队列选型**：Q-01…06，证据 = 各队列 Javadoc 原文（容量/公平性/吞吐特性）+ Disruptor 白皮书定位。
6. **锁/原子/并发容器**：LK-01…10，证据 = ReentrantLock tryLock Javadoc、CHM "short and simple" 原文、LongAdder "preferable to AtomicLong" 原文、阿里手册死锁/锁顺序/锁粒度条款。
7. **虚拟线程**：VT-01…07，证据 = JEP 444/491、Oracle Virtual Threads 指南（10k 阈值、pinning 工具、Semaphore）、Spring Boot 文档（`spring.threads.virtual.enabled`、8 核默认、keep-alive）、Boot 3.2 TaskExecutorBuilder 废弃。
8. **检测与监控**：MON-01…03，证据 = ExecutorServiceMetrics 源码、jstack/jcmd JFR 工具文档、K8s pod-lifecycle 竞态原文。

### 主要引用清单

- JDK 21 Javadoc：<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>（及同包 ExecutorService、Executors、CompletableFuture、ArrayBlockingQueue、LinkedBlockingQueue、SynchronousQueue、LinkedTransferQueue、ConcurrentHashMap、LongAdder、locks/ReentrantLock）
- 阿里巴巴 Java 开发手册（并发处理·全文引文核对版）：<https://juejin.cn/post/7347669914192789515>；PDF（嵩山版）：<https://xiaoxue-images.oss-cn-shenzhen.aliyuncs.com/阿里巴巴Java开发规范（嵩山版）.pdf>；历史版本 PDF：<https://github.com/edisonwd/alibaba-Java-development-document>
- JEP：<https://openjdk.org/jeps/444>、<https://openjdk.org/jeps/491>、<https://openjdk.org/jeps/453>、<https://openjdk.org/jeps/505>
- Oracle Virtual Threads 指南：<https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html>
- Spring Boot：<https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html>、<https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html>、<https://docs.spring.io/spring-boot/reference/features/spring-application.html>、<https://docs.spring.io/spring-boot/docs/3.2.1/api/org/springframework/boot/task/TaskExecutorBuilder.html>
- Spring Framework：<https://docs.spring.io/spring-framework/reference/integration/scheduling.html>（@Async/AsyncUncaughtExceptionHandler/代理自调用）、<https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/core/task/SimpleAsyncTaskExecutor.html>（setVirtualThreads、concurrencyLimit=-1）
- Kubernetes：<https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>（preStop 在 SIGTERM 前、grace 默认 30s、SIGTERM 与 endpoints 摘除竞态）
- Micrometer：<https://github.com/micrometer-metrics/micrometer/blob/main/micrometer-core/src/main/java/io/micrometer/core/instrument/binder/jdk/ExecutorServiceMetrics.java>、<https://github.com/micrometer-metrics/micrometer/issues/1665>
- TransmittableThreadLocal：<https://github.com/alibaba/transmittable-thread-local>
- LMAX Disruptor：<https://lmax-exchange.github.io/disruptor/disruptor.html>
- 工具：<https://docs.oracle.com/en/java/javase/21/docs/specs/man/jstack.html>
- 《Java Concurrency in Practice》（Brian Goetz）§8.1.1 饥饿死锁、§8.1.2 池隔离、§8.2 大小估算（W/C 公式）

---

## 附：生成规约文件时的可检查判据（供 lint/评审用）

1. 源码中禁止出现 `Executors.new(Fixed|Cached|Single|Schedule)`（白名单：`newVirtualThreadPerTaskExecutor` + try-with-resources）。
2. 每个 `new ThreadPoolExecutor(...)` 的队列实参必须携带容量字面量/配置项，禁止 `new LinkedBlockingQueue<>()` 无参。
3. 每个池必须有：非默认 ThreadFactory（线程名含业务前缀）、显式 RejectedExecutionHandler、Micrometer 注册（含 rejected counter）。
4. `\.get\(\)`/`\.join\(\)`（java.util.concurrent.Future 上）→ 违规，要求带超时或用 CF 编排。
5. `parallelStream\(\)` 调用的 lambda 内不得有可检测的阻塞调用（HTTP/JDBC/`Thread.sleep`）。
6. `lock(` 必须紧邻非 try 的语句行；`unlock()` 必须在 finally 且路径上 `tryLock` 成功才可解锁。
7. `ThreadLocal` 的 `set(` 必须有配对 `remove()` 于 finally；池提交任务处必须有 TaskDecorator/TtlRunnable。
8. Spring 配置：出现 `spring.threads.virtual.enabled=true` 时强制检查 `spring.main.keep-alive`、下游连接池上界与 Semaphore 使用；`server.shutdown`（默认 graceful）+ `spring.lifecycle.timeout-per-shutdown-phase` 必须 ≤ K8s `terminationGracePeriodSeconds - preStop - 缓冲`。
