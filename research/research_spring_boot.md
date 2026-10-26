# Spring Boot Development Specification — Research Notes

Baseline: Spring Boot 3.2+ on Java 17+. Differences from Spring Boot 2.x are marked `(2.x: ...)`.
Severity tags: 【强制】= MUST (machine-checkable hard rule) / 【推荐】= SHOULD / 【参考】= reference info.
Each rule: statement → why (failure mode) → ❌ counter-example → ✅ correct example → source.

---

## A. Project & Dependency Hygiene

### R1.【强制】Use spring-boot-starter-parent or import spring-boot-dependencies BOM; never hand-pin versions of Boot-managed dependencies
All starters/managed libraries (Jackson, Hibernate, Micrometer, Logback, junit-jupiter...) get consistent versions from the BOM. Hand-pinning causes version drift and CVE-incompatible mixes; Boot upgrades won't propagate.
```xml
<!-- ✅ Option A: parent (default Java version, resource filtering, plugin mgmt) -->
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version>3.2.12</version>
  <relativePath/>
</parent>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-web</artifactId><!-- NO <version> -->
</dependency>
```
```xml
<!-- ✅ Option B: own parent POM -> import the BOM -->
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-dependencies</artifactId>
      <version>3.2.12</version>
      <scope>import</scope>
      <type>pom</type>
    </dependency>
  </dependencies>
</dependencyManagement>
```
```xml
<!-- ❌ pinning a managed lib to a random version -->
<dependency>
  <groupId>com.fasterxml.jackson.core</groupId>
  <artifactId>jackson-databind</artifactId>
  <version>2.13.0</version>  <!-- fights the BOM, breaks Boot 3.2 expectations -->
</dependency>
```
Only override a managed version when there is a documented reason (CVE not yet in BOM), and centralize the property (`<jackson-bom.version>` etc.).
Sources: https://docs.spring.io/spring-boot/docs/3.2/reference/htmlsingle/ (Dependency management; "You do not need to provide a version for any of these dependencies... Spring Boot manages that for you"), https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-2.6-Release-Notes

### R2.【强制】Only use official `spring-boot-starter-*` names; third-party starters must follow `<project>-spring-boot-starter`
Starter naming convention signals curated dependency sets and drives docs/IDE completion. Custom auto-config modules that don't follow the convention confuse users. (2.x: same convention.)
Source: https://docs.spring.io/spring-boot/docs/3.2/reference/htmlsingle/ (Using Starters, "naming should not start with spring-boot-starter")

### R3.【强制】Declare spring-boot-devtools with `<optional>true</optional>` (Maven) or `developmentOnly` (Gradle); never `test` scope, never compile/runtime
Devtools must not leak transitively to consumers and is auto-excluded from the repackaged jar; shipping devtools to production is an explicit security risk (remote restart). Devtools is automatically disabled when running `java -jar`.
```xml
<!-- ✅ -->
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-devtools</artifactId>
  <scope>runtime</scope>
  <optional>true</optional>
</dependency>
```
```groovy
developmentOnly("org.springframework.boot:spring-boot-devtools") // Gradle, Boot 2.2+
```
```xml
<!-- ❌ makes hot-reload machinery part of every build/test classpath -->
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-devtools</artifactId>
</dependency>
```
Sources: https://docs.spring.io/spring-boot/reference/using/devtools.html ("running devtools is a security risk"; `excludeDevtools` default true)

### R4.【强制】Target Java 17+ (or 21 for virtual threads) on Boot 3.x; Boot 3 does not run on Java 8/11
Boot 3.x requires Java 17 baseline (javax→jakarta namespace switch). `(2.x: Boot 2.7 supports Java 8-17 and the last 2.x with javax.* packages.)` Virtual threads via `spring.threads.virtual.enabled=true` require Java 21 (Boot 3.2+).
```xml
<properties><java.version>17</java.version></properties>
```
Sources: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.0-Migration-Guide, https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.2-Release-Notes (spring.threads.virtual.enabled)

### R5.【推荐】Keep build-time tool deps out of runtime; use `spring-boot-starter-test` with `test` scope only
`spring-boot-starter-test` brings JUnit Jupiter, AssertJ, Mockito, JSONassert; it must never appear on the production runtime classpath.
```xml
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-test</artifactId>
  <scope>test</scope>
</dependency>
```
Source: https://docs.spring.io/spring-boot/reference/testing/index.html

---

## B. Configuration

### R6.【强制】Use type-safe `@ConfigurationProperties` classes instead of scattered `@Value` for grouped settings
`@Value` has no relaxed binding, no IDE metadata, no validation, and sprawls across beans. `@ConfigurationProperties` binds whole trees atomically, is testable, and metadata-generation gives IDE completion.
```java
// ✅ record + constructor binding (requires -parameters, Boot sets it via starter-parent)
@ConfigurationProperties(prefix = "acme.billing")
@Validated
public record BillingProperties(
        @DefaultValue("30s") Duration timeout,
        @Positive int maxRetries,
        @NotBlank String apiKeyRef) {}

// register once: @ConfigurationPropertiesScan on the application class,
// or @EnableConfigurationProperties(BillingProperties.class)

// ❌ @Value sprawl
@Service
class BillingService {
    @Value("${acme.billing.timeout}") private Duration timeout;
    @Value("${acme.billing.max-retries}") private int maxRetries;
    @Value("${acme.billing.api-key-ref}") private String apiKeyRef; // typo = startup failure far from cause
}
```
Sources: https://docs.spring.io/spring-boot/reference/features/external-config.html ("@Value does not support relaxed binding... @ConfigurationProperties supports validation"), constructor binding needs `@ConstructorBinding` only pre-3.0 (single-constructor auto-detect since Boot 2.2/3.0)

### R7.【强制】Validate configuration properties: annotate with `@Validated` (JSR-303) and fail fast at startup
Misconfiguration discovered at 2am in production instead of at boot. Validation runs during binding; the app refuses to start when constraints are violated.
```java
// ✅
@Validated
@ConfigurationProperties(prefix = "acme.mail")
public class MailProperties {
    @NotBlank private String host;
    @Range(min = 1, max = 65535) private int port = 25;
    @DurationMin(seconds = 1) private Duration connectTimeout = Duration.ofSeconds(5);
}
// ❌ plain class: host=null reaches SMTP client at runtime
```
Sources: https://docs.spring.io/spring-boot/reference/features/external-config.html#feature.external-config.unsafed (Enforcing type-safe configuration / @Validated), https://docs.spring.io/spring-boot/reference/io/validation.html

### R8.【强制】Never put real secrets in `application.yml`/`application.properties` or source control; inject via environment, config trees, or a secret manager
Files in git are read by everyone with repo access. Boot supports mounting Kubernetes Secrets as config trees: `spring.config.import=optional:configtree:/etc/config/` reads each key file into a property. `(2.x: configtree import exists since 2.4 with spring.config.import.)`
```yaml
# ✅
spring:
  config:
    import: "optional:configtree:/etc/config/"
acme:
  billing:
    api-key-ref: ${ACME_BILLING_API_KEY}   # value from env/secret, not committed

# ❌ committed credential
acme:
  billing.api-key: "sk_live_51H8abc..."
```
Sources: https://docs.spring.io/spring-boot/reference/features/external-config.html (Config trees), https://12factor.net/config ("store config in the environment")

### R9.【强制】Keep canonical property names kebab-case; rely on relaxed binding for environment variables
Kebab-case is the canonical form that binds identically from YAML, properties files, env vars (`ACME_BILLING_MAX_RETRIES`) and CLI args. camelCase in files is only "keeps working" via relaxed binding and breaks env-var symmetry.
```yaml
# ✅ application.yml
acme:
  billing:
    max-retries: 3
# ❌ acme.billing.maxRetries: 3   (not canonical)
```
Source: https://docs.spring.io/spring-boot/reference/features/external-config.html (Table "Property conversion", canonical kebab-case)

### R10.【推荐】Use profiles for environment differences only; document and pin the full precedence model
Config data (application.yml) < OS env < Java system properties < command-line args; `application-{profile}` overrides non-profile docs, and with `spring.profiles.active=prod,live` the last profile wins. Multi-document YAML (`---` + `spring.config.activate.on-profile`) keeps one file readable.
```yaml
# ✅ single file, profile-conditional document
spring:
  config:
    activate:
      on-profile: prod
  jpa:
    open-in-view: false
logging:
  level:
    root: info
```
Source: https://docs.spring.io/spring-boot/reference/features/external-config.html (Property Sources Order, Profiles, Multi-document files)

### R11.【推荐】Prefer `optional:` prefix for config imports that must not break boot, and avoid `spring.config.location` replacing defaults unintentionally
`spring.config.location` replaces default locations (app config silently vanishes); use `spring.config.additional-location` to add, and `optional:` to tolerate missing files.
```properties
# ✅
spring.config.import=optional:file:./features.yml
# ❌ breaks startup wherever file absent; also note `env:`/configtree imports
spring.config.import=file:./features.yml
```
Source: https://docs.spring.io/spring-boot/reference/features/external-config.html

### R12.【参考】Use reserved keys namespace discipline: app config under `acme.*`-style company prefixes; never under `spring.*`, `server.*`, `management.*`
Boot/AutoConfiguration reserves those roots; custom properties there collide with future framework properties. Auto-config doc explicitly says "do not use server, management or spring prefixes" for your own.
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html

---

## C. Auto-configuration & Custom Starters

### R13.【强制】Register auto-configurations in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`, one class per line; `spring.factories` for auto-configuration is deprecated in 2.7 and removed in 3.2
If you use the old file on Boot 3.2+, your auto-configuration is silently ignored.
```properties
# ✅ src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
com.acme.autoconfigure.AcmeMetricsAutoConfiguration
com.acme.autoconfigure.AcmeWebAutoConfiguration   # nested classes use $
```
```properties
# ❌ (2.7-and-earlier mechanism, no longer honored for auto-config in 3.2+)
# META-INF/spring.factories
org.springframework.boot.autoconfigure.EnableAutoConfiguration=\
com.acme.autoconfigure.AcmeMetricsAutoConfiguration
```
Use `AutoConfiguration.replacements` file when renaming/deprecating an existing auto-config class.
Sources: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html, https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-2.7-Release-Notes, https://docs.spring.io/spring-boot/docs/3.2/reference/htmlsingle/

### R14.【强制】Use `@AutoConfiguration` (Boot 3.x) with explicit `after`/`before` ordering, not `@Configuration`
`@AutoConfiguration` (meta-annotated `@Configuration(proxyBeanMethods=false)`) carries ordering semantics (`after = WebMvcAutoConfiguration.class`). Auto-configuration classes must never be targeted by component scanning and must live in a separate package space.
```java
// ✅
@AutoConfiguration(after = DataSourceAutoConfiguration.class)
@ConditionalOnClass(MeterRegistry.class)
@EnableConfigurationProperties(AcmeMetricsProperties.class)
public class AcmeMetricsAutoConfiguration { ... }

// ❌ @Configuration auto-config discovered via scan of the app package
```
(2.x: `@AutoConfiguration` doesn't exist in <2.7; use `@Configuration` + `@AutoConfigureOrder/Before/After`.)
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html ("never the target of component scanning")

### R15.【强制】Avoid `@ConditionalOnMissingBean` on `@Bean` methods whose order is uncertain; rely on concrete return types and class-level conditions
Conditions are evaluated against beans defined *so far*; a bean method returning an interface type or an evaluation-order inversion makes the "user override" silently not work (user bean sees the framework default already registered and fails startup, or the default wins).
```java
// ✅ concrete return type in signature; auto-config runs after user config by definition
@Bean
@ConditionalOnMissingBean
public AcmeSender acmeSender() { return new NoopAcmeSender(); }

// ❌ declared type is interface -> @ConditionalOnMissingBean cannot see the intended bean type
@Bean
@ConditionalOnMissingBean
public Object sender() { ... }
```
Also: `@ConditionalOnMissingBean` must not depend on beans produced by the same class; put such logic in regular `@Configuration`.
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html (Conditions and Ordering, "make sure that... concrete class types are known")

### R16.【推荐】Custom starter = `xxx-spring-boot-starter` (empty aggregator) + `xxx-spring-boot-autoconfigure` module; generate metadata with `spring-boot-configuration-processor` and filter with `spring-boot-autoconfigure-processor`
Metadata (`META-INF/spring-configuration-metadata.json`) is what gives IDE completion and spec-checkable property docs; the autoconfigure processor speeds startup by pre-filtering conditions.
```xml
<annotationProcessorPaths>
  <path><groupId>org.springframework.boot</groupId><artifactId>spring-boot-autoconfigure-processor</artifactId></path>
  <path><groupId>org.springframework.boot</groupId><artifactId>spring-boot-configuration-processor</artifactId></path>
</annotationProcessorPaths>
```
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html (autoconfigure-processor, metadata)

### R17.【参考】Auto-config namespaces: prefix properties with your own root and document defaults via Javadoc (records: `@param`)
Field Javadoc becomes property descriptions; records need `@param` on the canonical constructor. Keeps the generated metadata useful and auditable.
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html

---

## D. Bean Design & Wiring

### R18.【强制】Use constructor injection exclusively; no field injection (`@Autowired` on fields) and no setters for mandatory collaborators
Field injection hides dependencies, cannot be `final`, breaks straightforward unit testing (forces reflection-based tools), and produces NPEs when used outside Spring. `@Autowired` javadoc: constructor injection is the recommended approach ("greatest collaboration between classes"); Spring team consistently advises against field injection.
```java
// ✅
@Service
public class OrderService {
    private final PaymentGateway gateway;
    private final OrderRepository repository;
    public OrderService(PaymentGateway gateway, OrderRepository repository) {
        this.gateway = gateway; this.repository = repository;
    }
}

// ❌ field injection — 3 collaborators silently required, non-final, test needs Spring context
@Service
public class OrderService {
    @Autowired private PaymentGateway gateway;
    @Autowired private OrderRepository repository;
}
```
For a single constructor, `@Autowired` itself is unnecessary (Boot/Spring 4.3+).
Sources: https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/beans/factory/annotation/Autowired.html, https://docs.spring.io/spring-framework/reference/core/beans.html

### R19.【强制】Never store a `ApplicationContext` / bean reference in a static holder (`private static ApplicationContext ctx`)
Static context holders create invisible global state, defeat context isolation between tests, make beans untestable and leak contexts on restart/shutdown (classloader-bound statics in devtools/containers).
```java
// ✅ collaborator injected; optional lazy lookup via ObjectProvider
@Service
public class PdfRenderer {
    private final ObjectProvider<FontRegistry> fonts; // lazy, may be absent
    public PdfRenderer(ObjectProvider<FontRegistry> fonts) { this.fonts = fonts; }
    public void render() { FontRegistry r = fonts.getIfAvailable(FontRegistry::defaultRegistry); }
}
// ❌ SpringContextHolder.getApplicationContext().getBean(...)
```
Sources: https://docs.spring.io/spring-framework/reference/core/beans/bounds.html (BeanFactory/ApplicationContext usage), R15 doc (ObjectProvider pattern)

### R20.【强制】Never enable circular references (`spring.main.allow-circular-references` must stay unset/false, 2.x→ since 2.6 default false); fix cycles by restructuring
Boot 2.6+ refuses to start on a cycle (`BeanCurrentlyInCreationException`). Re-enabling it hides design flaws (initialization order, partially constructed beans). Fixes: extract the shared logic into a third bean, invert one dependency, use `ObjectProvider`/events, or `@Lazy` on exactly one edge as last resort.
```java
// ❌ band-aid in config
spring.main.allow-circular-references=true

// ✅ break the cycle: A -> (ObjectProvider)B instead of A -> B
class A { private final ObjectProvider<B> b; void use() { b.getObject().foo(); } }
```
Sources: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-2.6-Release-Notes ("If your application fails to start due to a BeanCurrentlyInCreationException... update your configuration to break the dependency cycle")

### R21.【强制】Do not rely on bean overriding: `spring.main.allow-bean-definition-overriding=false` (default since 2.1) must stay; give intentionally-coexisting beans distinct names or `@Primary`
Silent override lets one definition replace another depending on registration order — a classic heisenbug across profile/auto-config ordering. Two beans of same type at one injection point → use `@Primary` (explicit) or qualifier, never same-name collisions.
Source: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-2.1-Release-Notes ("Bean overriding has been disabled by default to prevent a bean being accidentally overridden")

### R22.【推荐】Use `@Configuration(proxyBeanMethods = false)` (lite mode) when `@Bean` methods do not call each other
Full-mode CGLIB proxying adds startup cost and requires a non-final class; lite mode is the right default for auto-configurations and simple config classes. Inter-bean method calls in lite mode create *new instances* instead of returning the managed bean — only accept that if the method is not a bean producer.
```java
// ✅
@Configuration(proxyBeanMethods = false)
public class SchedulerConfig {
    @Bean CronTask cronTask(Worker worker) { return new CronTask(worker); } // no local call cycle
}
// ❌ accidental: @Bean a() { return new A(b()); } then switching class to lite -> two "b" instances
```
Sources: https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/context/annotation/Configuration.html (proxyBeanMethods), https://github.com/spring-projects/spring-boot/issues/9068 (Boot auto-configs use lite mode)

### R23.【推荐】Keep beans application-scoped lazily when costly and rarely used; prefer explicit bean counts low
Every singleton is instantiated at startup (health, startup time, memory). `@Lazy` at bean + injection point defers creation; `ObjectProvider` expresses optional/multi dependencies. Avoid defining "one bean per interface" without consumers.
Source: https://docs.spring.io/spring-framework/reference/core/beans/factory-nature.html (lazy initialization container)

### R24.【参考】Component scan only your own code: `@SpringBootApplication` in the root package of the module; add `@Import` for extras instead of widening scans
Scan cost grows with classpath; scanning framework/3rd-party packages picks up unknown beans and breaks auto-config isolation (R14 forbids scanning auto-config packages).
Source: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html + `@ComponentScan` semantics in `@SpringBootApplication` docs

---

## E. Web Layer (REST API)

### R25.【强制】Centralize API error handling in `@RestControllerAdvice`; return `ProblemDetail` (RFC 9454/7807) bodies, never raw stack traces
Without a global handler, each controller duplicates try/catch and unexpected exceptions leak Boot's `whitelabel`/default error body with class names. Boot 3 ships RFC-7807 support in Spring Framework 6: `ProblemDetail`, `ErrorResponse`, `ResponseEntityExceptionHandler`. Enable framework auto-handling via `spring.mvc.problemdetails.enabled=true` (order 0 — custom advice must be ordered ahead if overriding).
```java
// ✅
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail handleNotFound(OrderNotFoundException e) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
        pd.setTitle("Order not found");
        pd.setProperty("orderId", e.getOrderId());
        return pd;
    }
    @Override // keep MVC exceptions -> problem+json, hide causes
    protected ProblemDetail createProblemDetail(Exception ex, HttpStatus status, WebRequest request) {
        return super.createProblemDetail(ex, status, request); // never ex.printStackTrace/stack to client
    }
}
// ❌ per-controller try/catch, 500 with stack trace JSON
@GetMapping("/orders/{id}") Order get(@PathVariable long id) {
    try { ... } catch (Exception e) { return ResponseEntity.status(500).body(Map.of("trace", Arrays.toString(e.getStackTrace()))); }
}
```
Sources: https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html, https://docs.spring.io/spring-boot/reference/web/webmvc.html (problemdetails.enabled)

### R26.【强制】Never expose JPA entities as request/response bodies; map to DTO/record responses
Jackson serializing entities: 1) triggers `LazyInitializationException`-like `SerializationException` on proxies when OSIV is off (R35), 2) causes N+1 queries during serialization, 3) leaks schema and makes API = persistence contract (any column change breaks clients). `@JsonIgnoreProperties` band-aids remain fragile.
```java
// ✅ compact record + mapper at the service boundary
public record OrderSummary(long id, String status, Money total) {}
@GetMapping("/orders/{id}")
OrderSummary getOrder(@PathVariable long id) { return mapper.toSummary(service.find(id)); }

// ❌ entity in response
@GetMapping("/orders/{id}")
Order getOrder(@PathVariable long id) { return repository.findById(id).orElseThrow(); } // items: persistent bag -> N+1 + lazy failure
```
Sources: https://vladmihalcea.com/the-open-session-in-view-anti-pattern/ (serialization on lazy collections), https://docs.spring.io/spring-boot/reference/data/sql.html (OSIV rationale), secondary: https://www.baeldung.com/jpa-hibernate-lazy-initialization-outside-of-transaction-exception

### R27.【强制】Validate inputs at the boundary: `@Valid` on request bodies and `@Validated` + constraints on params/service methods; rely on jakarta.validation (Boot 3)
Bean Validation auto-configuration kicks in when a JSR-303 impl (`spring-boot-starter-validation`, Hibernate Validator, `jakarta.validation` package) is present. Without it, malformed data reaches the domain. `MethodArgumentNotValidException` / `HandlerMethodValidationException` map to 400 (+ ProblemDetail when handled by ResponseEntityExceptionHandler). `(2.x: javax.validation.* packages; Boot 3.4 changed method-validation auto-config — validator auto-configured on any bean with @Validated at class level, no explicit MethodValidationPostProcessor needed.)`
```java
// ✅
@PostMapping("/orders")
OrderResponse create(@Valid @RequestBody CreateOrderRequest req) { ... }

record CreateOrderRequest(@NotBlank @Size(max = 64) String customerRef,
                          @NotEmpty List<@Valid LineItem> items) {}
// ❌ manual: if (req.getCustomerRef() == null || ...) throw new RuntimeException("bad input");
```
Sources: https://docs.spring.io/spring-boot/reference/io/validation.html, https://docs.spring.io/spring-boot/reference/features/external-config.html, https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.4-Release-Notes (validation follows Bean Validation spec)

### R28.【推荐】Pick one explicit versioning scheme per service (typically path `@RequestMapping("/v1/...")` or media-type); never mix ad-hoc
Un-versioned contracts can't evolve without breaking clients; inconsistent schemes defeat gateway routing. Keep version in controller mappings, controllers thin.
```java
@RestController
@RequestMapping(path = "/v1", produces = MediaType.APPLICATION_JSON_VALUE)
class OrderV1Controller { ... }
```
Source: secondary — https://cloud.google.com/apis/design/versioning (aligns with Spring path-mapping practice)

### R29.【强制】Set correct HTTP semantics: 201+Location for created resources, 400/404/409/422 as appropriate, idempotent PUT/DELETE; never blanket `ResponseEntity.ok(anything)`
Wrong status codes make clients poll/timeout/retry incorrectly and break proxies (200 for errors hides failures from monitoring on `http.server.requests` status tag).
```java
// ✅
@PostMapping("/orders")
ResponseEntity<OrderSummary> create(@Valid @RequestBody CreateOrderRequest r, UriComponentsBuilder u) {
    OrderSummary o = service.create(r);
    return ResponseEntity.created(u.path("/v1/orders/{id}").buildAndExpand(o.id()).toUri()).body(o);
}
// ❌ always 200 even on validation failure
```
Source: https://docs.spring.io/spring-framework/reference/web/webmvc.html (ResponseEntity status handling), RFC 9110 semantics

### R30.【强制】Never swallow exceptions into `null`/empty responses at the web boundary, and never catch `Exception` broadly in controllers
Swallowed failures surface as mysterious empty data to clients and are invisible in metrics/logs. Let the advice (R25) translate exceptions; log with correlation ids.
```java
// ❌
try { return service.find(id); } catch (Exception e) { log.error("error", e); return null; }
// ✅
return service.find(id); // DataAccessException -> advice -> ProblemDetail 500/404
```
Source: https://docs.spring.io/spring-boot/reference/features/logging.html (log correlation), R25

### R31.【推荐】Use `RestClient` (Boot 3.2+) / `WebClient` (reactive) for outbound calls instead of new `RestTemplate` code
RestTemplate is in maintenance (deprecated as of Spring Framework 7); `RestClient` offers a fluent API with Boot's `RestClientBuilderConfigurer` defaults (metrics, timeouts via request factory config).
```java
// ✅ constructor-injected builder (auto-configured, testable with MockRestServiceServer/@RestClientTest)
AcmeClient(RestClient.Builder builder, ClientHttpRequestFactorySettings s) {
    this.restClient = builder.baseUrl("https://api.acme.com").build();
}
```
Sources: https://docs.spring.io/spring-framework/reference/integration/rest-clients.html (RestTemplate "in maintenance mode"/deprecated, RestClient recommended), https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.2-Release-Notes (RestClient auto-configuration)

### R32.【参考】Forward `traceparent`/correlation headers and put trace ids in logs
MDC `traceId/spanId` (`logging.pattern.correlation`) ties ProblemDetail incident responses to traces; Boot provides it once tracing bridge (R44) is on the classpath.
Source: https://docs.spring.io/spring-boot/reference/actuator/tracing.html

---

## F. Data Layer & Transactions

### R33.【强制】Disable open-in-view: `spring.jpa.open-in-view=false` (Boot warns at startup because default is `true`)
OSIV keeps the EntityManager/JPA session open for the whole request (Tomcat thread + DB connection held even while serializing/handling view logic), exhausts the pool under load, and silently allows lazy-loading traps in controllers/serializers (N+1). The default `true` exists only for template-view convenience; the docs say to set `false` if you don't want it.
```properties
# ✅ application.properties
spring.jpa.open-in-view=false
# ❌ relying on default; controller serializes entity.graph and Hibernate fires 1 query per element
```
Sources: https://docs.spring.io/spring-boot/reference/data/sql.html ("If you do not want this behavior, you should set spring.jpa.open-in-view to false"), https://vladmihalcea.com/the-open-session-in-view-anti-pattern/

### R34.【强制】Manage schema with versioned migrations (Flyway or Liquibase) in all environments; set `spring.jpa.hibernate.ddl-auto=none` (or `validate` during rollout)
`ddl-auto=update` drops nothing safely, can't migrate data, is not reviewable, and races across instances; Boot only auto-creates DDL for embedded DBs by default but explicit `none` prevents accidental `create-drop`. With Flyway/Liquibase on classpath Boot runs migrations before JPA bootstrap (`spring.jpa.defer-datasource-initialization` if you need data.sql after migrations).
```yaml
spring:
  jpa:
    hibernate:
      ddl-auto: none
  flyway:
    enabled: true
```
Sources: https://docs.spring.io/spring-boot/reference/data/sql.html (open-in-view/DDL defaults), https://documentation.red-gate.com/flyway (Boot integration), Liquibase docs https://docs.liquibase.com/

### R35.【强制】Put `@Transactional` at service (domain) layer boundaries, never in controllers or repositories-per-call
Controller-level transactions hold DB connections across view/serialization work (same failure as OSIV); repository-level calls each get their own tx so multi-repository writes can't commit atomically. `@Transactional` on a public service method = the unit of work.
```java
// ✅
@Transactional
public void confirmOrder(long id) { inventory.reserve(id); payment.charge(id); order.markConfirmed(id); }
// ❌ @Transactional on @PostMapping controller method; or caller stitches 3 repo tx methods
```
Source: https://docs.spring.io/spring-framework/reference/data-access/transaction.html (transaction demarcation guidance), Spring team guidance

### R36.【强制】Know the default rollback rules: rollback only on RuntimeException/Error; checked exceptions do NOT roll back — declare `rollbackFor` or wrap
Silent partial commits are a top corruption bug: a method throwing `IOException` after 2 writes commits half the work by default. Use `@Transactional(rollbackFor = Exception.class)` where checked exceptions matter, or translate to domain runtime exceptions.
```java
// ✅
@Transactional(rollbackFor = Exception.class)
public void importFile(MultipartFile f) throws IOException { ... }
// ❌ default rules: throw new IOException("disk full") -> transaction COMMITS
```
Source: https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html ("By default... unchecked exceptions cause rollback, checked exceptions do not")

### R37.【强制】Mark read-only queries `@Transactional(readOnly = true)` (or omit tx for single repo reads)
readOnly gives Hibernate dirty-checking/HikariCP optimizations, prevents accidental flushes, and enables read-replica routing; missing it on hot GET paths is a measurable waste. For JPA, `readOnly=true` + `FlushMode.MANUAL` is the documented combo for Hibernate/JPA providers.
```java
// ✅
@Transactional(readOnly = true)
public List<Order> findByStatus(Status s) { return repository.findByStatus(s); }
```
Sources: https://docs.spring.io/spring-data/jpa/reference/jpa/transactions.html, Spring Framework tx docs

### R38.【强制】Remember proxy constraints: `@Transactional` only intercepts external calls to public methods; self-invocation bypasses the proxy
`this.other()` inside the same bean does not go through the AOP proxy — the "inner" annotation is silently ignored (no tx, readOnly/rollback rules lost). Fix: move method to the bean that owns the tx, inject self via `ObjectProvider`, or split classes. Private/final methods cannot be proxied.
```java
// ❌ inner tx ignored
@Transactional void saveAll() { items.forEach(i -> this.saveOne(i)); } // saveOne's @Transactional never applies
// ✅ apply at the external entry point only
```
Sources: https://docs.spring.io/spring-data/jpa/reference/jpa/transactions.html (advice applies to public methods, proxy casting caveats), Spring Framework `ann-constraints` guidance

### R39.【强制】Eliminate N+1: batch with `@EntityGraph`/`join fetch` or use projections/DTO queries; set `hibernate.default_batch_fetch_size` (Boot property `spring.jpa.properties.hibernate.default_batch_fetch_size`) as a safety net
With OSIV off (R33), lazy access outside tx throws; with it on, serialization fans out per-row queries (classic N+1). Fetch strategies are the fix, not re-enabling OSIV.
```java
// ✅ DTO projection
@Query("select new com.acme.OrderSummary(o.id, o.status) from Order o where o.status = :s")
List<OrderSummary> summaries(@Param("s") Status s);
// ✅ entity graph
@EntityGraph(attributePaths = "items") List<Order> findByStatus(Status s);
// ❌ repository.findAll() + loop order.getItems()
```
Sources: https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html (EntityGraph), https://vladmihalcea.com/the-open-session-in-view-anti-pattern/ (N+1 mechanics)

---

## G. Actuator, Metrics, Tracing, Logging

### R40.【强制】Run Actuator on a separate management port with restricted bind address
Endpoints on the main port are reachable by anything that can reach the API (and share its thread pool/connection exhaustion); a different port lets the load balancer/ingress exclude it and lets you bind it to an internal interface only.
```yaml
# ✅
management:
  server:
    port: 8081
    address: 127.0.0.1   # only localhost/pod network on k8s
# ❌ default: /actuator/** served on server.port=8080 with only Spring Security to protect it
```
Sources: https://docs.spring.io/spring-boot/reference/actuator/monitoring.html (Customizing the management port/address), https://docs.spring.io/spring-boot/reference/actuator/endpoints.html (Cloud/containers guidance)

### R41.【强制】Whitelist exposed endpoints explicitly; never `include=*` in production; secure everything except health/info
By default only `/actuator/health` is exposed over HTTP. `env`, `beans`, `heapdump`, `shutdown`, `threaddump`, `configprops` leak secrets/internals (heapdump = credentials in memory!) or are attack vectors (POST /shutdown). Spring Security auto-protects non-web endpoints except health/info; custom SecurityFilterChain must keep `EndpointRequest.toAnyEndpoint()` rules. `exclude` wins over `include`; values in /env are sanitized by default (`show-values=never`).
```yaml
# ✅
management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
  endpoint:
    health:
      show-details: when-authorized
    env:
      show-values: never
# ❌ include: *
```
Sources: https://docs.spring.io/spring-boot/reference/actuator/endpoints.html (exposure defaults, sanitization, security), https://docs.spring.io/spring-boot/reference/actuator/production-safe-endpoints.html? (use endpoints page)

### R42.【强制】Expose liveness/readiness health groups and wire them as Kubernetes probes; never put external dependencies into liveness
Boot auto-enables `/actuator/health/liveness` & `/readiness` on Kubernetes (`LivenessState`/`ReadinessState` availability indicators; also via `management.endpoint.health.probes.enabled=true`). Restarting a pod because a *remote* DB lagged (liveness) is an outage amplifier; readiness gates traffic instead. Use `add-additional-paths=true` to mirror `/livez`/`/readyz` on the main port when LB must health-check the app port.
```yaml
# application.yml
management:
  endpoint:
    health:
      group:
        readiness:
          include: readinessState,db   # downstream-dependent checks ok here
        liveness:
          include: livenessState       # ONLY self-contained state
```
```yaml
# ✅ Deployment
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8081 }
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8081 }
```
Sources: https://docs.spring.io/spring-boot/reference/actuator/endpoints.html (probes, "do not rely on external system health checks in the liveness probe"), https://docs.spring.io/spring-boot/reference/actuator/health.html, https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/

### R43.【推荐】Tag every metric with service identity and export to Prometheus
`management.metrics.tags.application=${spring.application.name}` (plus `deployment.environment`) so dashboards/alerts per service work; `micrometer-registry-prometheus` auto-configures `/actuator/prometheus`. Core metrics (`http.server.requests`, JVM, pools) are automatic.
```yaml
management:
  metrics:
    tags:
      application: ${spring.application.name}
```
Source: https://docs.spring.io/spring-boot/reference/actuator/metrics.html

### R44.【推荐】Enable tracing via Micrometer Tracing bridge and set sampling explicitly
Tracing auto-config activates only when a bridge (`micrometer-tracing-bridge-brave`/`-otel` or zipkin starter) is on the classpath; default sampling is 0.1 (10%) — set `management.tracing.sampling.probability` intentionally (1.0 in canary, 0.01 hot paths). Prefer W3C propagation for baggage auto-propagation; log correlation via `%X{traceId}`.
```properties
management.tracing.sampling.probability=0.1
management.tracing.propagation.type=w3c
```
Sources: https://docs.spring.io/spring-boot/reference/actuator/tracing.html, https://micrometer.io/docs/tracing

### R45.【强制】Use structured JSON logs in production (Boot 3.4+ built-in; earlier versions via encoder/ecs-layout)
Machine parsing (Loki/ES/CloudWatch) breaks on multiline free-text patterns. One property: `logging.structured.format.console=ecs|gelf|logstash`; MDC keys (traceId!) are embedded automatically. `(2.x/Boot <3.4: configure logback-ecs-encoder etc. manually.)`
```yaml
# ✅
logging:
  structured:
    format:
      console: ecs     # {"@timestamp":...,"log":{"level":"INFO"},"traceId":"..."}
# ❌ custom %-40logger{39} pattern as the only prod output
```
Sources: https://docs.spring.io/spring-boot/reference/features/logging.html, https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.4-Release-Notes (structured logging)

### R46.【推荐】Do not log secrets; use log groups to keep noisy frameworks quiet; no `System.out`/`printStackTrace`
`logging.group` lets you tune `web`/`sql` packages; `System.out` bypasses levels, patterns, JSON structure and correlation.
```java
// ❌ System.out.println("token=" + token); e.printStackTrace();
// ✅ private static final Logger log = LoggerFactory.getLogger(X.class); log.debug("resolved token type {}", type);
```
Source: https://docs.spring.io/spring-boot/reference/features/logging.html

---

## H. Lifecycle & Robustness

### R47.【强制】Enable graceful shutdown: `server.shutdown=graceful` (Boot 3.x default is `immediate`)
On SIGTERM, `immediate` kills in-flight requests and DB txs; the load balancer only deregisters the pod after readiness flips — without a grace period users see 502s during every deploy. With `graceful`, web servers stop accepting new requests at network layer and let in-flight finish up to `spring.lifecycle.timeout-per-shutdown-phase` (default **20s** — usually shorter than your longest request; raise deliberately). `(Boot 4+: enabled by default — note for future upgrades. 2.x: same property since 2.3.)`
```yaml
# ✅ application.yml
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 30s
```
Plus container budget: `terminationGracePeriodSeconds` > timeout-per-shutdown-phase + `ReadinessGate`/preStop sleep so LB drains first.
Sources: https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html, https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/

### R48.【推荐】Order shutdown logic via lifecycle phases, not `@PreDestroy` chains; flush producers/caches before context closes
`@PreDestroy` runs in arbitrary dependency order among beans not connected; web-server stop happens at the earliest `SmartLifecycle` phase (graceful shutdown doc). Kafka/Rabbit producers, executors, schedulers must be stopped with explicit phases (e.g., `SmartLifecycle` at lower phase than others) and given drain timeouts (e.g., `spring.kafka.listener.*`, `KafkaTemplate` producer close timeout) so buffered messages flush.
```java
// ✅ dedicated lifecycle bean
public class ProducerLifecycle implements SmartLifecycle { /* stop() flushes + closes */ }
// ❌ @PreDestroy on 4 unrelated beans assuming order
```
Sources: https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html (SmartLifecycle phase note), https://docs.spring.io/spring-framework/reference/core/beans/factory-nature.html (lifecycle callbacks/destruction ordering)

### R49.【推荐】Fail fast on startup but pass startup probe (K8s) — never `livenessProbe` with short timeout against slow apps
JPA validation + Flyway + context checks give early failures (R34/R6). For containers, use a `startupProbe` so a slow boot (large schema, AOT off) doesn't loop restarts on liveness.
Source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/ + R42

---

## I. Resilience of External Calls

### R50.【强制】Every outbound HTTP call MUST have connect + read/response timeouts — no defaults, none are "safe"
`RestTemplate`/`SimpleClientHttpRequestFactory` historically no read timeout ⇒ a hung upstream occupies a request thread forever → thread-pool exhaustion → self outage (cascading failure). Boot 3.2+ centralizes settings (`ClientHttpRequestFactorySettings.defaults()` / `spring.http.client.*` in 3.4; request-factory auto-config), plus Apache/Jetty/JDK client picks. `(2.x: set via builder `requestFactory(...)` or HttpComponents directly.)`
```java
// ✅ Boot 3.x
ClientHttpRequestFactorySettings settings = ClientHttpRequestFactorySettings.DEFAULTS
        .withConnectTimeout(Duration.ofSeconds(2))
        .withReadTimeout(Duration.ofSeconds(5));
var f = ClientHttpRequestFactoryBuilder.apache().build(settings);
RestClient client = RestClient.builder().requestFactory(f).build();

// ❌ infinite
new RestTemplate(); // no factory timeouts configured
```
Sources: https://docs.spring.io/spring-framework/reference/integration/rest-clients.html, https://docs.spring.io/spring-boot/reference/io/http-connections.html (HTTP client request factory / timeouts; Boot 3.2 release notes)

### R51.【强制】WebClient/Reactor Netty: set `responseTimeout` (or read/write timeouts) on the connection provider — Netty has no response timeout by default
Reactive calls without responseTimeout hang subscriptions until TCP dies; also cap `pendingAcquireTimeout`/max connections so an upstream stall can't eat the pool forever.
```java
// ✅
HttpClient http = HttpClient.create(provider)
        .responseTimeout(Duration.ofSeconds(3))
        .option(ChannelOption.CONNECT_TIMEOUT_MILLIS, 2000);
WebClient client = WebClient.builder().clientConnector(new ReactorNettyClientConnector(http)).build();
// ❌ WebClient.create().build() against third parties
```
Sources: https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-builder.html, https://projectreactor.io/docs/netty/release/reference/index.html#_timeout_operations

### R52.【强制】OpenFeign: set connect/read timeouts and keep `Retryer.NEVER_RETRY` (default) unless bounded; Feign native defaults (10s/60s per client docs) still require an explicit decision
```yaml
# ✅ per-client + bounded
spring:
  cloud:
    openfeign:
      client:
        config:
          stores:
            connect-timeout: 2000
            read-timeout: 5000
# ❌ feign.client.config.default.read-timeout: 0 (infinite) / Retryer.setDefault unbounded on non-idempotent POSTs
```
Sources: https://docs.spring.io/spring-cloud-openfeign/reference/spring-cloud-openfeign.html (Retryer.NEVER_RETRY default, client config), https://github.com/OpenFeign/feign (Request.Options defaults)

### R53.【强制】Any retry policy must be bounded: max attempts, timeout budget, exponential backoff **with jitter**, only idempotent calls
Unbounded/synchronized retries amplify a partial outage into a thundering herd (retry storm). Resilience4j defaults: `maxAttempts=3`, `waitDuration=500ms`; use `IntervalFunction.ofExponentialRandomBackoff` for backoff+jitter. Never retry 4xx (validation) — only transient IO/5xx on idempotent operations.
```java
// ✅
RetryConfig config = RetryConfig.custom()
        .maxAttempts(3)
        .intervalFunction(IntervalFunction.ofExponentialRandomBackoff(
                Duration.ofMillis(200), 2.0, 0.5))
        .retryExceptions(SocketTimeoutException.class)
        .ignoreExceptions(OrderRejectedException.class)
        .build();
// ❌ while(true){ try{ call(); } } // or Spring Retry maxAttempts=Integer.MAX_VALUE
```
Sources: https://resilience4j.readme.io/docs/retry (maxAttempts/waitDuration/failAfterMaxAttempts), https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/

### R54.【推荐】Wrap synchronous external calls with a circuit breaker (Resilience4j) so slow upstreams trip fast
Defaults: sliding window, `failureRateThreshold=50%`, `waitDurationInOpenState=60s`, half-open probe calls. Breaker lets the calling pool recover instead of waiting on a dead dependency every time; pair with fallback/degrade.
```yaml
resilience4j:
  circuitbreaker:
    instances:
      billing:
        sliding-window-size: 20
        failure-rate-threshold: 50
        wait-duration-in-open-state: 30s
```
Sources: https://resilience4j.readme.io/docs/circuitbreaker, https://docs.spring.io/spring-cloud-circuitbreaker/reference/spring-cloud-circuitbreaker-resilience4j.html

### R55.【推荐】Set timeouts on *both* the client call and an outer budget; never let an inner timeout be longer than the caller's
A gateway with 2s total budget is pointless if your downstream read timeout is 10s — the caller times out first, retrying while your thread still burns. Budget: client timeout < caller timeout; DB pool checkout < request timeout.
Source: https://aws.amazon.com/builders-library/using-timeouts-as-a-risk-mitigation/ (secondary), https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.4-Release-Notes (HTTP client defaults)

---

## J. Testing

### R56.【强制】Default to slice tests (`@WebMvcTest`, `@DataJpaTest`, `@JsonTest`, `@RestClientTest`); reserve `@SpringBootTest` for true integration tests
`@SpringBootTest` boots the full context (every auto-config, DB pools, migrations) — seconds per class and it couples tests to unrelated infrastructure; slices replace the context with a targeted subset (docs recommend keeping usage under control). Slices mock collaborators (`@MockitoBean`) / use embedded DB for `@DataJpaTest`.
```java
// ✅ controller slice: only web layer + advice
@WebMvcTest(OrderController.class)
class OrderControllerTest { @Autowired MockMvc mvc; @MockitoBean OrderService service; }

// ❌ whole app booted to assert a mapper
@SpringBootTest class OrderControllerTest { @Autowired MockMvc mvc; }
```
Sources: https://docs.spring.io/spring-boot/reference/testing/slice-tests.html, https://docs.spring.io/spring-boot/reference/testing/overview.html

### R57.【强制】Use Testcontainers with `@ServiceConnection` (Boot 3.1+) for the real DB/broker in tests; no H2 as a production-DB substitute, no manual @DynamicPropertySource URLs
Postgres/MySQL dialects, Flyway migrations against the real engine, Kafka semantics differ from H2/in-memory fakes; `@ServiceConnection` wires the container's connection details into the context automatically (replaces hand-rolled dynamic properties, deprecated for bean methods). `(2.x: Boot <3.1 — use @DynamicPropertySource.)`
```java
// ✅
@SpringBootTest
@Testcontainers
class OrderFlowIT {
    @ServiceConnection @Container static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");
}
// ❌ url=jdbc:h2:mem:... in tests while prod runs Postgres (dialect/migration escapes)
```
Sources: https://docs.spring.io/spring-boot/reference/testcontainers/index.html (Boot 3.5+ URL path; introduced in 3.1 https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.1-Release-Notes#servicelconnection), https://java.testcontainers.org/spring_boot/

### R58.【强制】Use `@MockitoBean`/`@MockitoSpyBean` (Boot 3.4+); `@MockBean`/`@SpyBean` are deprecated (removed in Boot 4)
`(2.x: @MockBean is the only option — note version when generating code.)` The new annotations work with a `MockitoTestExecutionListener` from the `spring-boot-test` mocking library, and Boot 3.4's migration is mechanical.
```java
@WebMvcTest(OrderController.class)
class T { @MockitoBean OrderService service; }
```
Sources: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.4-Release-Notes, https://docs.spring.io/spring-boot/reference/testing/index.html

### R59.【强制】Do not mock the framework you are testing with; mock collaborators, not `ApplicationContext`, JPA `EntityManager` internals, or `RestClient` internals
Mocking Spring machinery (invoking `@Bean` methods directly to test config, stubbing the MVC dispatcher) gives tests that pass while the real integration is broken. Test configuration classes by loading them with `ApplicationContextRunner`; test web JSON with MockMvc/`MockMvcTester`.
```java
// ✅ config-class test without mocking container internals
new ApplicationContextRunner()
    .withUserConfiguration(AcmeMetricsAutoConfiguration.class)
    .withPropertyValues("acme.metrics.enabled=true")
    .run(ctx -> assertThat(ctx).hasSingleBean(Meter.class));
```
Sources: https://docs.spring.io/spring-boot/reference/testing/actuator.html (ApplicationContextRunner for auto-config tests), https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html

### R60.【推荐】Keep `@SpringBootTest` context cacheable: same properties/profiles/mock set across classes; each variation forks a new context (build time N×)
Test context caching keys on config params/mocks/property sources; scattering `@TestPropertySource`/mock sets per class silently multiplies expensive boots; keep IT in a separate Maven/Gradle module or tag so unit phase stays fast.
Source: https://docs.spring.io/spring-boot/reference/testing/overview.html (caching), https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/ctx-management/caching.html

### R61.【参考】Add `@WebIntegrationTest`-style coverage only via `@SpringBootTest(webEnvironment=RANDOM_PORT)` + `TestRestTemplate`/`RestClient` in a small IT subset
The docs reserve full-server tests for the few flows that deserve end-to-end proof.
Source: https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html

---

## K. Security

### R62.【强制】Configure Spring Security with a `SecurityFilterChain` bean (lambda DSL in Boot 3; `WebSecurityConfigurerAdapter` removed) and deny-by-default with explicit public paths
Boot 3.x security starter default: everything requires auth + generated random password dev fallback (not a production plan); adapters removed in Spring Security 6. Declaring your own chain *disables* actuator auto-protection (R41) — so include endpoint rules deliberately.
```java
// ✅ Boot 3.x
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http.securityMatcher("/api/**")
        .authorizeHttpRequests(a -> a.requestMatchers("/api/health").permitAll().anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
        .csrf(csrf -> csrf.ignoringRequestMatchers("/api/**")) // deliberate: stateless API
        .build();
}
// ❌ .anyRequest().permitAll() shipped; or adapter-based 5.x style class
```
Sources: https://docs.spring.io/spring-boot/reference/web/spring-security.html (Boot 3.x), https://docs.spring.io/spring-security/reference/servlet/migration/migrate-spring-boot.html, https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.0-Migration-Guide

### R63.【强制】CORS: explicit allowed origins; `*` is incompatible with credentialed requests and must not be used for authenticated APIs
Browser sends cookies/Authorization with cross-origin credentialed requests; Spring rejects `allowCredentials(true) + allowedOrigins("*")` at runtime (use `allowedOriginPatterns` only when origin list is genuinely pattern-bound). Wildcards turn any website into a proxied attacker.
```java
// ✅
@Bean CorsConfigurationSource source() {
    var c = new CorsConfiguration();
    c.setAllowedOrigins(List.of("https://app.acme.com"));   // explicit origins
    c.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE"));
    c.setAllowCredentials(true);
    return source -> new CorsConfiguration(c).applyPermitDefaultValues() == null ? c : c; // registered per-path
}
// ❌ @CrossOrigin(origins = "*") on every controller with cookies in play
```
Sources: https://docs.spring.io/spring-framework/reference/web/webmvc.html#mvc-cors (`@CrossOrigin`, CORS configuration; allowedOriginPatterns rules), https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS

### R64.【强制】Externalize all credentials/tokens (R8) and scan secrets at build/CI; sanitize actuator values
`management.endpoint.env.show-values=never` (default), `health.show-details` gated, `configprops` sanitized — these exist precisely because people *do* put secrets in config. Add secret-scan (gitleaks/trufflehog) in CI as a second net. `(2.x: same sanitization since 2.3.)`
Source: https://docs.spring.io/spring-boot/reference/actuator/endpoints.html (sensitive values sanitized by default)

### R65.【推荐】Validate `X-Forwarded-*`/forwarded headers (`server.forward-headers-strategy=framework/native`) behind proxies
Without it, generated URLs, OAuth redirects and security scheme detection use the internal `http://host:port` (broken login loops, insecure cookies). Spring Security's `ForwardedHeaderFilter` and Tomcat's RemoteIpValve are the supported paths.
Sources: https://docs.spring.io/spring-boot/reference/web/webmvc.html#webmvc-forwarded-headers (server.forward-headers-strategy), https://docs.spring.io/spring-security/reference/servlet/configuration/forwarded.html

---

## L. Performance, Build & Container Startup

### R66.【强制】Bound component scanning: `@SpringBootApplication` at the root package, no multi-root `@ComponentScan("com.acme", "org.third", ...)`
Scan cost is O(classpath classes) per boot and pulling framework/third-party packages registers beans whose auto-configured twins already exist (R21/R14 conflict). Auto-configurations must never be scanned (explicit imports only). Narrow with `@ComponentScan.Filter` when unavoidable.
```java
// ✅ package layout com.acme.app with @SpringBootApplication in it
@SpringBootApplication
public class App { } // scans com.acme.app.*
// ❌ @SpringBootApplication(scanBasePackages = {"com", "org"})
```
Sources: https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html, `@ComponentScan` docs https://docs.spring.io/spring-framework/reference/core/beans/classpath-scanning.html

### R67.【强制】Dockerize using the layered jar: extract layers via `layertools` and copy per layer (dependencies cached across code changes)
Without layers, every rebuild copies the whole fat jar and blows away image cache. Boot's jar has `layers.idx` (dependencies / spring-boot-loader / snapshot-dependencies / application).
```dockerfile
# ✅ multi-stage layered build
FROM eclipse-temurin:17-jdk AS extract
COPY target/app.jar /app.jar
RUN java -Djarmode=layertools -jar /app.jar extract
FROM eclipse-temurin:17-jre
COPY --from=extract /dependencies/ ./
COPY --from=extract /spring-boot-loader/ ./
COPY --from=extract /snapshot-dependencies/ ./
COPY --from=extract /application/ ./
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
# ❌ COPY app.jar → new 300MB layer per build
```
Alternative: `spring-boot:build-image` (Buildpacks/`pack`) which layers automatically; select builder `paketobuildpacks/builder-jammy-java-tiny` and `BP_JVM_VERSION`.
Sources: https://spring.io/blog/2020-08-14/working-with-a-layered-jar-for-docker-images, https://docs.spring.io/spring-boot/reference/build-tools/ (build-image/layers; Boot 3.x docs "Executable Jars / OCI images"), https://github.com/buildpacks

### R68.【推荐】Use Class Data Sharing (CDS) / AOT for faster container startup: `-XX:+AutoCreateSharedArchive -XX:SharedArchiveFile=...jsa` (Java 13+; Boot's layertools/CDS support 3.3+; CRaC/graalvm native for more)
Container cold-start = JVM class loading + verification for thousands of classes; AppCDS archives the loaded heap to mmap, startup gains ~tens of percent, memory shared across JVMs. Spring Boot 3.3+ supports archive training runs and `spring.aot.enabled` further precomputes beans (non-native AOT). `(2.x: no built-in support.)`
```dockerfile
# ✅ training run then production run
RUN java -XX:+EnableDynamicAgentLoading -XX:+AutoCreateSharedArchive -XX:SharedArchiveFile=/app/app.jsa \
    -jar app.jar --spring.main.web-application-type=none || true
ENTRYPOINT ["java","-XX:SharedArchiveFile=/app/app.jsa","-jar","app.jar"]
# or: java -XX:+AutoCreateSharedArchive -XX:SharedArchiveFile=application.jsa -jar app.jar
```
Sources: https://openjdk.org/jeps/367 (AppCDS), https://blog.paketo.io/posts/spring-boot-performance/ (Paketo Java tuning w/ CDS+Spring Boot 3.3), https://docs.spring.io/spring-boot/reference/features/aot-and-native-image.html (AOT; current docs path may vary: /reference/features/aot.html), https://docs.spring.io/spring-boot/docs/3.3/reference/htmlsingle/#feature-aot

### R69.【强制】Size the JVM for the container: `-XX:MaxRAMPercentage` (e.g., 70–80) instead of fixed `-Xmx`, remember Java 10+/17 read cgroup limits
`-Xmx` fixed in bytes ignores pod memory changes; default 25% heap of container may starve small pods or OOMKill larger ones (GC + metaspace + pool buffers on top). Boot 3/K8s best practice: set container `limits.memory`, tune `MaxRAMPercentage`; prefer JRE-17/base images. `(Reference rule, JVM-level not Boot-specific.)`
```yaml
# ✅ Deployment
env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError"
resources: { limits: { memory: 512Mi } }
# ❌ -Xmx512m in a 512Mi pod -> OOMKilled
```
Sources: https://openjdk.org/jeps/344 (container memory awareness), https://docs.oracle.com/en/java/javase/17/vm/overview-of-vm-options.html (MaxRAMPercentage), https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/

### R70.【推荐】Tune pool timeouts to fail fast and connect with startup probes: Hikari `connection-timeout` (default 30s, consider lower), `initialization-fail-timeout`
A request thread waiting 30s for a pool connection during a DB outage looks identical to an infinite hang; make pools + startup checks report fast so readiness (R42/R47) reflects reality.
```yaml
spring:
  datasource:
    hikari:
      connection-timeout: 3000
      validation-timeout: 1000
```
Source: https://docs.spring.io/spring-boot/reference/data/sql.html (datasource pooling defaults), HikariCP config docs https://github.com/brettwooldridge/HikariCP#configuration-knobs-baby

---

## Summary table of the highest-value rules (for spec skeleton)

| # | Domain | Severity | One-line |
|---|--------|----------|----------|
| R1 | Deps | 强制 | BOM/parent; no pinned managed versions |
| R6/R7 | Config | 强制 | @ConfigurationProperties + @Validated, no @Value sprawl |
| R8 | Config/Security | 强制 | no secrets in yml; configtree/env |
| R13/R14/R15 | Auto-config | 强制 | AutoConfiguration.imports; @AutoConfiguration; ConditionalOnMissingBean order |
| R18/R20/R21 | Beans | 强制 | constructor injection; no circular refs; no bean overriding |
| R25/R26/R27 | Web | 强制 | ProblemDetail advice; DTOs not entities; Bean Validation |
| R33/R34 | Data | 强制 | open-in-view=false; Flyway/Liquibase + ddl-auto=none |
| R36/R37/R38 | Data | 强制 | rollbackFor; readOnly; proxy constraints |
| R40/R41/R42 | Actuator | 强制 | mgmt port; expose whitelist+auth; liveness/readiness probes |
| R47 | Lifecycle | 强制 | graceful shutdown + timeout-per-shutdown-phase |
| R50/R51/R53 | Resilience | 强制 | timeouts everywhere; bounded retries + backoff/jitter |
| R56/R57/R58 | Testing | 强制 | slice tests; Testcontainers @ServiceConnection; @MockitoBean |
| R62/R63 | Security | 强制 | SecurityFilterChain explicit; CORS origins whitelist |
| R67/R68/R69 | Build | 强制/推荐 | layered jar; CDS/AOT; MaxRAMPercentage |

## Source index (authoritative first)
- Spring Boot reference (versioned 3.2: docs.spring.io/spring-boot/docs/3.2/reference/htmlsingle/): dependency management, devtools, external-config, developing-auto-configuration, data/sql, actuator (endpoints, metrics, tracing, health/probes, monitoring HTTP), logging, graceful-shutdown, testing (slices, overview, testcontainers), io/validation, http-connections.
- Spring Framework reference: webmvc error responses (ProblemDetail), rest-clients (RestClient/RestTemplate), webflux-webclient (timeouts), data-access transaction docs (rollback rules, declarative), beans (injection, lifecycle).
- Spring Boot release notes wikis: 2.1 (bean overriding off), 2.6 (circular refs prohibited, config import), 3.1 (@ServiceConnection), 3.2 (RestClient, AutoConfiguration.imports enforcement, HTTP client timeouts, virtual threads), 3.4 (structured logging, @MockitoBean, validation per spec, reactor-netty HTTP clients).
- Migration guide 3.0 (jakarta, SecurityFilterChain, Java 17).
- Resilience4j docs (retry, circuitbreaker), Spring Cloud OpenFeign reference (timeouts, NEVER_RETRY).
- vladmihalcea.com OSIV anti-pattern (canonical explanation).
- 12factor.net/config; kubernetes.io probes & container lifecycle; openjdk JEP 344/367; spring.io blog layered jars; paketo blog (CDS/perf tuning).
- Secondary: Baeldung (ConfigurationProperties, open-session-in-view guide) for cross-check only.
