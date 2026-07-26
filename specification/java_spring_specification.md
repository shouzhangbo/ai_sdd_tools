---
name: Spring / Spring MVC / Spring Boot 开发规范
version: 1.0.0
description: 覆盖 Spring 依赖注入、Bean 配置、事务管理、Spring MVC 控制器与拦截器、Spring Boot 项目结构与配置管理等规范，为 AI Agent 生成代码提供正反例对照。约束等级分为三级：【强制】（必须遵守）、【推荐】（尽量遵守）、【参考】（可选参考）。
---

# Spring / Spring MVC / Spring Boot 开发规范

## 前言

本规范覆盖 Spring Framework 依赖注入与事务管理、Spring MVC 控制器与拦截器、Spring Boot 项目结构与配置管理，为 AI Agent 生成代码提供正反例对照。

约束等级分为三级：**【强制】**（必须遵守）、**【推荐】**（尽量遵守）、**【参考】**（可选参考）。


## 一、Spring Framework 规范

### 1.1 依赖注入规范

**【强制】优先使用构造器注入，避免字段注入。**

**反例：**
```java
// ❌ 错误：字段注入
@Service
public class OrderService {
    @Autowired
    private PaymentService paymentService;
}
```

**正例：**
```java
// ✅ 正确：构造器注入（推荐使用 @RequiredArgsConstructor）
@Service
@RequiredArgsConstructor
public class OrderService {
    private final PaymentService paymentService;
    private final UserService userService;
}
```

**【推荐】当有多个同类型 Bean 时，使用 `@Qualifier` 或 `@Primary` 明确指定。**

**正例：**
```java
// ✅ 正确：使用 @Qualifier 指定
@Service
public class NotificationService {
    private final MessageSender messageSender;
    
    public NotificationService(@Qualifier("smsSender") MessageSender messageSender) {
        this.messageSender = messageSender;
    }
}
```

### 1.2 Bean 配置规范

**【推荐】Bean 配置使用 Java Config 方式，避免 XML 配置。**

**正例：**
```java
// ✅ 正确：使用 Java Config
@Configuration
public class AppConfig {
    @Bean
    public UserService userService(UserRepository userRepository) {
        return new UserService(userRepository);
    }
}
```

### 1.3 事务管理规范

**【强制】`@Transactional` 注解应加在 Service 层方法上，不要加在 Controller 层。**

**【强制】`@Transactional` 注解必须指定 `rollbackFor = Exception.class`。**

**反例：**
```java
// ❌ 错误：未指定 rollbackFor
@Transactional
public void updateUser(User user) { }
```

**正例：**
```java
// ✅ 正确：明确指定 rollbackFor
@Transactional(rollbackFor = Exception.class)
public void updateUser(User user) { }
```

**【强制】`@Transactional` 不可加在 private / final 方法上（Spring AOP 无法代理）。**

**反例：**
```java
// ❌ 错误：private 方法加 @Transactional（不生效）
@Transactional(rollbackFor = Exception.class)
private void processPayment(Order order) { }
```

**正例：**
```java
// ✅ 正确：public 方法
@Transactional(rollbackFor = Exception.class)
public void processPayment(Order order) { }
```

**【强制】禁止在同一个类内部方法调用 `@Transactional` 方法（自调用不走代理，事务不生效）。**

**反例：**
```java
// ❌ 错误：类内部自调用，事务不生效
@Service
public class OrderService {
    public void batchCreate(List<Order> orders) {
        for (Order order : orders) {
            createOrder(order);  // ❌ 自调用，@Transactional 不生效
        }
    }
    
    @Transactional(rollbackFor = Exception.class)
    public void createOrder(Order order) { }
}
```

**正例：**
```java
// ✅ 正确：通过注入自身代理对象调用
@Service
public class OrderService {
    private final OrderService self;
    
    public OrderService(@Lazy OrderService self) {
        this.self = self;
    }
    
    public void batchCreate(List<Order> orders) {
        for (Order order : orders) {
            self.createOrder(order);  // ✅ 通过代理调用，事务生效
        }
    }
    
    @Transactional(rollbackFor = Exception.class)
    public void createOrder(Order order) { }
}
```


## 二、Spring MVC 规范

### 2.1 控制器注解规范

**【强制】Controller 层使用 `@RestController` + `@RequestMapping` 组合，禁止使用过时的 `@Controller` + `@ResponseBody`。**

**反例：**
```java
// ❌ 错误：过时写法
@Controller
@RequestMapping("/api/users")
public class UserController {
    @Autowired
    private UserService userService;
    
    @GetMapping("/{id}")
    @ResponseBody
    public User getUser(@PathVariable Long id) { }
}
```

**正例：**
```java
// ✅ 正确：使用 @RestController
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {
    private final UserService userService;
    
    @GetMapping("/{id}")
    public Result<UserVO> getUser(@PathVariable Long id) { }
}
```

### 2.2 请求映射规范

**【强制】RESTful API 使用标准 HTTP 方法语义。**

| HTTP 方法 | 用途 | 注解 | 示例 |
|-----------|------|------|------|
| GET | 查询 | `@GetMapping` | `@GetMapping("/{id}")` |
| POST | 新增 | `@PostMapping` | `@PostMapping` |
| PUT | 全量更新 | `@PutMapping("/{id}")` |
| PATCH | 部分更新 | `@PatchMapping("/{id}")` |
| DELETE | 删除 | `@DeleteMapping("/{id}")` | `@DeleteMapping("/{id}")` |

**【强制】API 路径使用复数名词，版本号通过前缀体现。**

**正例：**
```java
// ✅ 正确：复数名词 + 版本前缀
@RestController
@RequestMapping("/api/v1/users")
public class UserController { }

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController { }
```

**【强制】禁止在 URL 路径中使用动词，动作由 HTTP 方法体现。**

**反例：**
```java
// ❌ 错误：URL 包含动词
@PostMapping("/api/users/create")
@PostMapping("/api/users/delete/{id}")
@GetMapping("/api/users/search")
```

**正例：**
```java
// ✅ 正确：动词由 HTTP 方法体现
@PostMapping("/api/v1/users")
@DeleteMapping("/api/v1/users/{id}")
@GetMapping("/api/v1/users")  // 列表查询
```

### 2.3 参数接收规范

**【强制】请求参数必须使用 `@Valid` / `@Validated` 触发校验，DTO 字段必须标注校验注解。**

**正例：**
```java
// ✅ 正确：参数校验
@PostMapping
public Result<UserVO> createUser(@Valid @RequestBody UserCreateDTO dto) {
    return Result.success(userService.createUser(dto));
}

@Data
public class UserCreateDTO {
    @NotBlank(message = "用户名不能为空")
    @Size(min = 3, max = 20, message = "用户名长度应在 3-20 之间")
    private String username;
    
    @NotBlank(message = "邮箱不能为空")
    @Email(message = "邮箱格式不正确")
    private String email;
}
```

**【强制】路径参数使用 `@PathVariable`，查询参数使用 `@RequestParam`，请求体使用 `@RequestBody`。**

**正例：**
```java
// ✅ 正确：参数接收方式
@GetMapping("/{id}")
public Result<UserVO> getUser(@PathVariable Long id) { }

@GetMapping
public Result<PageResult<UserVO>> listUsers(
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(required = false) String keyword) { }

@PostMapping
public Result<UserVO> createUser(@Valid @RequestBody UserCreateDTO dto) { }
```

### 2.4 拦截器规范

**【强制】拦截器必须实现 `HandlerInterceptor` 接口，职责单一。**

**正例：**
```java
// ✅ 正确：登录鉴权拦截器
/**
 * 登录鉴权拦截器
 * <p>校验请求头中的 Token，验证用户登录状态</p>
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {
    private final TokenService tokenService;
    
    public AuthInterceptor(TokenService tokenService) {
        this.tokenService = tokenService;
    }
    
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String token = request.getHeader("Authorization");
        if (StringUtils.isBlank(token)) {
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
            return false;
        }
        // 校验 Token
        UserInfo userInfo = tokenService.verify(token);
        if (userInfo == null) {
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
            return false;
        }
        // 将用户信息存入请求上下文
        request.setAttribute("currentUser", userInfo);
        return true;
    }
}

/**
 * Web MVC 配置
 * <p>注册拦截器并配置拦截路径</p>
 */
@Configuration
@RequiredArgsConstructor
public class WebMvcConfig implements WebMvcConfigurer {
    private final AuthInterceptor authInterceptor;
    private final LogInterceptor logInterceptor;
    
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // 鉴权拦截器（优先级高）
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/v1/auth/login", "/api/v1/auth/register")
                .order(1);
        // 日志拦截器
        registry.addInterceptor(logInterceptor)
                .addPathPatterns("/api/**")
                .order(2);
    }
}
```

**【强制】拦截器中禁止执行耗时数据库操作，拦截器应尽量轻量。**

**正例：**
```java
// ✅ 正确：拦截器只做轻量校验
@Override
public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
    // 从缓存/Token 解析获取用户信息，不查库
    String token = request.getHeader("Authorization");
    UserInfo userInfo = tokenService.verifyFromCache(token);
    if (userInfo == null) {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        return false;
    }
    request.setAttribute("currentUser", userInfo);
    return true;
}
```

### 2.5 过滤器规范

**【推荐】跨域、字符编码等全局配置使用 Filter，业务鉴权使用 Interceptor。**

**正例：**
```java
// ✅ 正确：跨域过滤器
/**
 * 跨域配置过滤器
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorsFilter implements Filter {
    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain) {
        HttpServletResponse response = (HttpServletResponse) res;
        response.setHeader("Access-Control-Allow-Origin", "*");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        response.setHeader("Access-Control-Max-Age", "3600");
        chain.doFilter(req, res);
    }
}
```


## 三、Spring Boot 规范

### 3.1 项目结构规范

**【推荐】采用分层架构组织代码，保持各层职责分离。**

```
src/main/java/com/example/app/
├── Application.java
├── config/                       // 配置类
│   ├── WebMvcConfig.java
│   ├── RedisConfig.java
│   └── KafkaConfig.java
├── controller/                   // REST 控制器
│   ├── UserController.java
│   └── OrderController.java
├── service/                      // 业务逻辑服务
│   ├── UserService.java
│   └── impl/
│       └── UserServiceImpl.java
├── repository/                   // 数据访问层
│   ├── UserRepository.java
│   └── OrderRepository.java
├── interceptor/                  // 拦截器
│   ├── AuthInterceptor.java
│   └── LogInterceptor.java
├── model/                        // 数据模型
│   ├── dto/
│   ├── entity/
│   └── vo/
├── exception/                    // 自定义异常
│   ├── BusinessException.java
│   └── GlobalExceptionHandler.java
└── util/                         // 工具类
    ├── DateUtils.java
    └── ValidationUtils.java
```

### 3.2 配置管理规范

**【推荐】使用 `@ConfigurationProperties` 替代 `@Value` 进行配置绑定。**

**正例：**
```java
// ✅ 正确：使用 @ConfigurationProperties
@ConfigurationProperties(prefix = "file")
@Component
@Data
public class FileProperties {
    private String uploadPath;
    private long maxSize;
    private List<String> allowedTypes;
}
```

### 3.3 Controller 层规范

**【强制】Controller 层保持精简，只做请求参数校验和响应封装，业务逻辑下沉到 Service 层。**

**正例：**
```java
// ✅ 正确：Controller 只做调度
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Validated
public class UserController {
    private final UserService userService;
    
    @PostMapping
    public Result<UserVO> createUser(@Valid @RequestBody UserCreateDTO userDTO) {
        return Result.success(userService.createUser(userDTO));
    }
}
```

### 3.4 统一响应规范

**【强制】统一 API 响应结构，使用标准 Result 类封装返回结果。**

**正例：**
```java
// ✅ 正确：统一响应结构
@Data
@AllArgsConstructor
public class Result<T> {
    private Integer code;
    private String message;
    private T data;
    
    public static <T> Result<T> success(T data) {
        return new Result<>(200, "success", data);
    }
    
    public static <T> Result<T> error(Integer code, String message) {
        return new Result<>(code, message, null);
    }
}
```


## 快速检查清单

- [ ] 是否使用构造器注入而非字段注入？
- [ ] 多 Bean 时是否使用 `@Qualifier` 或 `@Primary`？
- [ ] `@Transactional` 是否在 Service 层且指定了 `rollbackFor`？
- [ ] `@Transactional` 是否加在 public 方法上？
- [ ] 是否避免了类内部自调用 `@Transactional` 方法？
- [ ] 是否使用 `@RestController` 而非 `@Controller` + `@ResponseBody`？
- [ ] RESTful 路径是否使用复数名词且无动词？
- [ ] 请求参数是否使用 `@Valid` 触发校验？
- [ ] 拦截器是否通过 `WebMvcConfigurer` 注册？
- [ ] 拦截器中是否避免了耗时操作？
- [ ] 项目结构是否按 controller/service/repository/model 分层？
- [ ] Controller 是否保持精简，业务逻辑是否在 Service 层？
- [ ] API 响应是否使用统一 Result 类？
- [ ] 配置绑定是否优先使用 `@ConfigurationProperties`？
