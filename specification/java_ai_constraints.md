---
name: AI Agent 代码生成核心约束（Java）
version: 1.0.0
description: AI Agent 生成 Java 代码时的最高优先级约束，覆盖不确定需求处理（TODO 伪代码）、禁止过度编程、代码清洁与可读性、代码通用性原则。凌驾于所有技术规范之上。
---

# AI Agent 代码生成核心约束（Java）

> **本规范是 AI Agent 生成代码时的最高优先级约束，凌驾于所有技术规范之上。**

## 一、不确定需求处理原则

**【强制】遇到不确定的需求或缺少必要信息时，必须以 TODO 伪代码标注并停止实现，禁止自行虚拟、猜测或补充需求。**

**反例：**
```java
// ❌ 错误：AI 自行猜测业务逻辑
public void processRefund(Order order) {
    // AI 自行假设退款逻辑
    BigDecimal refundAmount = order.getAmount().multiply(new BigDecimal("0.8"));  // ❌ 猜测退款比例
    refundService.refund(order.getPaymentId(), refundAmount);
    // AI 自行假设要发通知
    notificationService.sendRefundEmail(order);  // ❌ 猜测需要发邮件
}
```

**正例：**
```java
// ✅ 正确：不确定部分以 TODO 标注，不猜测实现
public void processRefund(Order order) {
    log.info("退款流程开始, orderId={}", order.getId());
    
    // TODO[AI]: 退款金额计算规则未在需求中明确，需确认是否全额退款还是按比例退款
    // BigDecimal refundAmount = ???;
    
    // TODO[AI]: 退款后是否需要通知用户，通知渠道（邮件/短信/站内信）未明确
    // notificationService.???;
    
    // 确定部分正常实现
    refundService.refund(order.getPaymentId(), refundAmount);
}
```

**【强制】TODO 注释必须标注原因和待确认项，格式为 `// TODO[AI]: 待确认/待实现的描述`。**

**正例：**
```java
// TODO[AI]: 支付渠道选择逻辑未在需求中定义，待产品确认后补充
// PaymentChannel channel = determineChannel(order);

// TODO[AI]: 订单取消是否需要回滚已扣减的库存，需求未说明
// if (shouldRollbackStock) { stockService.restore(order); }
```


## 二、禁止过度编程原则

**【强制】只实现当前项目需求所要求的功能，禁止增加未要求的功能、实体或代码路径。**

**反例：**
```java
// ❌ 错误：过度编程，自行增加了需求中未提到的功能
// 需求：创建用户时校验用户名唯一性
public UserVO createUser(UserDTO dto) {
    // ❌ 以下都是 AI 自行补充的非需求内容：
    validatePasswordStrength(dto.getPassword());   // 需求未要求密码强度校验
    checkEmailDomain(dto.getEmail());              // 需求未要求邮箱域名校验
    assignDefaultRole(dto);                        // 需求未要求默认角色
    sendWelcomeNotification(dto);                  // 需求未要求欢迎通知
    trackUserSource(dto);                          // 需求未要求来源追踪
    
    // ✅ 需求要求的内容
    validateUsernameUnique(dto.getUsername());
    UserDO user = buildUser(dto);
    userRepository.insert(user);
    return convertToVO(user);
}
```

**正例：**
```java
// ✅ 正确：只实现需求要求的功能
public UserVO createUser(UserDTO dto) {
    // 需求：校验用户名唯一性
    validateUsernameUnique(dto.getUsername());
    UserDO user = buildUser(dto);
    userRepository.insert(user);
    return convertToVO(user);
}
```

**【强制】禁止增加不必要的抽象层、接口或设计模式，除非需求明确要求或项目已有约定。**

**反例：**
```java
// ❌ 错误：过度抽象，需求只要求一个简单查询
public interface UserRepository {
    UserDO selectById(Long id);
}

public interface UserRepositoryCustom {
    UserDO selectByUsername(String username);
}

public class UserRepositoryImpl implements UserRepository, UserRepositoryCustom {
    // ❌ 两个接口 + 实现类，需求只要求一个简单查询
}
```

**正例：**
```java
// ✅ 正确：直接实现，不做过度抽象
@Mapper
public interface UserRepository {
    UserDO selectById(Long id);
}
```

**【强制】禁止引入项目未使用或未声明的依赖。**

**反例：**
```java
// ❌ 错误：项目未引入 Guava，AI 自行使用
List<String> result = Lists.newArrayList();  // Guava 的 Lists
```

**正例：**
```java
// ✅ 正确：使用 JDK 或项目已引入的依赖
List<String> result = new ArrayList<>();
```


## 三、代码清洁与可读性原则

**【强制】代码必须保持清洁、可读性强，禁止保留废弃代码、注释掉的代码块。**

**反例：**
```java
// ❌ 错误：保留废弃代码
public void process(Order order) {
    // oldVersion(order);
    // oldVersion2(order);
    // if (oldFlag) { ... }
    newVersionProcess(order);
}
```

**正例：**
```java
// ✅ 正确：干净整洁
public void process(Order order) {
    newVersionProcess(order);
}
```

**【强制】方法命名必须能表达意图，禁止使用 `process` / `handle` / `doSomething` 等模糊命名。**

**反例：**
```java
// ❌ 错误：命名模糊
public void process(Order order) { }
public void handle(User user) { }
public void doSomething(String input) { }
```

**正例：**
```java
// ✅ 正确：命名表达意图
public void createOrder(Order order) { }
public void verifyUser(User user) { }
public void parseOrderXml(String xml) { }
```

**【强制】禁止过度嵌套（超过 3 层），应使用提前返回或提取方法减少嵌套。**

**反例：**
```java
// ❌ 错误：4 层嵌套
public void process(Order order) {
    if (order != null) {
        if (order.getItems() != null) {
            for (OrderItem item : order.getItems()) {
                if (item.getStatus() == Status.PENDING) {
                    // ...
                }
            }
        }
    }
}
```

**正例：**
```java
// ✅ 正确：提前返回，减少嵌套
public void process(Order order) {
    if (order == null) {
        return;
    }
    List<OrderItem> items = order.getItems();
    if (items == null || items.isEmpty()) {
        return;
    }
    for (OrderItem item : items) {
        processPendingItem(item);
    }
}

private void processPendingItem(OrderItem item) {
    if (item.getStatus() != Status.PENDING) {
        return;
    }
    // ...
}
```

**【强制】魔法数字和魔法字符串必须定义为常量。**

**反例：**
```java
// ❌ 错误：魔法值
if (user.getStatus() == 1) { }
if ("ADMIN".equals(user.getRole())) { }
```

**正例：**
```java
// ✅ 正确：定义为常量
private static final int USER_STATUS_ACTIVE = 1;
private static final String ROLE_ADMIN = "ADMIN";

if (user.getStatus() == USER_STATUS_ACTIVE) { }
if (ROLE_ADMIN.equals(user.getRole())) { }
```


## 四、代码通用性原则

**【强制】保持一定的代码通用性，不与特定业务场景过度耦合，但不违反"禁止过度编程"原则。**

**正例：**
```java
// ✅ 正确：通用的时间范围查询参数
@Data
public class DateRangeQuery {
    private LocalDate startDate;
    private LocalDate endDate;
}

// ✅ 正确：通用的分页参数
@Data
public class PageQuery {
    @Min(value = 1, message = "页码最小为1")
    private Integer page = 1;
    @Range(min = 1, max = 100, message = "每页大小1-100")
    private Integer size = 10;
    
    public int getOffset() {
        return (page - 1) * size;
    }
}

// ✅ 正确：通用的枚举模式，不硬编码状态值
public enum OrderStatus {
    PENDING("待支付"),
    PAID("已支付"),
    SHIPPED("已发货"),
    COMPLETED("已完成"),
    CANCELLED("已取消");
    
    private final String description;
    
    OrderStatus(String description) {
        this.description = description;
    }
    
    public String getDescription() {
        return description;
    }
}
```


## 快速检查清单

- [ ] 不确定需求是否标注了 `// TODO[AI]:` 而非猜测实现？
- [ ] 是否只实现了需求要求的功能，未增加额外功能？
- [ ] 是否未引入项目未声明的依赖？
- [ ] 是否未做过度抽象，保持直接简洁？
- [ ] 代码是否清洁，无废弃代码和注释掉的代码块？
- [ ] 方法命名是否表达了意图，无模糊命名？
- [ ] 嵌套是否不超过 3 层？
- [ ] 魔法值是否定义为常量？
