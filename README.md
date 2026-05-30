# 多商户库存防超卖和扣减系统

基于 Spring Boot + Redis + RabbitMQ + React 的高并发库存防超卖解决方案。

## 系统架构

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  React前端  │────▶│ Spring Boot │────▶│   Redis     │
└─────────────┘     └─────────────┘     └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐     ┌─────────────┐
                    │  RabbitMQ   │────▶│   MySQL     │
                    └─────────────┘     └─────────────┘
```

## 技术栈

### 后端
- **框架**: Spring Boot 3.2.x
- **Java**: JDK 17
- **缓存**: Redis 7.x + Lua 脚本原子扣减
- **消息队列**: RabbitMQ 3.x
- **数据库**: MySQL 8.0
- **ORM**: Spring Data JPA

### 前端
- **框架**: React 18 + TypeScript
- **路由**: React Router v6
- **状态管理**: Zustand
- **HTTP客户端**: Axios
- **UI**: Tailwind CSS + Framer Motion
- **构建工具**: Vite

## 核心特性

### 防超卖机制
1. **Redis Lua 脚本原子扣减**: 保证库存检查和扣减操作的原子性
2. **单线程模型**: 利用 Redis 单线程特性避免并发问题
3. **库存预热**: 启动时自动将商品库存预热到 Redis

### 高性能设计
1. **异步订单创建**: 库存扣减成功后通过 MQ 异步创建订单
2. **削峰填谷**: 消息队列缓冲高并发请求
3. **连接池优化**: Redis 和数据库连接池参数调优

### 数据一致性
1. **最终一致性**: Redis 扣减成功后，异步同步到 MySQL
2. **消息重试**: 死信队列处理失败消息
3. **手动 ACK**: RabbitMQ 手动确认机制

## 项目结构

```
as1/
├── backend/                    # Spring Boot 后端
│   ├── src/main/java/com/stockguard/
│   │   ├── StockGuardApplication.java
│   │   ├── controller/
│   │   │   └── StockController.java
│   │   ├── service/
│   │   │   ├── StockService.java
│   │   │   └── OrderConsumerService.java
│   │   ├── entity/
│   │   │   ├── Product.java
│   │   │   └── Order.java
│   │   ├── dto/
│   │   │   ├── ApiResponse.java
│   │   │   ├── StockDecreaseRequest.java
│   │   │   └── OrderCreateMessage.java
│   │   ├── config/
│   │   │   ├── RedisConfig.java
│   │   │   └── RabbitMQConfig.java
│   │   └── repository/
│   │       ├── ProductRepository.java
│   │       └── OrderRepository.java
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   ├── schema.sql
│   │   └── lua/
│   │       └── stock_decrease.lua
│   └── pom.xml
│
├── frontend/                   # React 前端
│   ├── src/
│   │   ├── pages/
│   │   │   ├── HomePage.tsx
│   │   │   ├── ProductDetail.tsx
│   │   │   └── Checkout.tsx
│   │   ├── components/
│   │   │   └── QuantitySelector.tsx
│   │   ├── api/
│   │   │   └── stockApi.ts
│   │   ├── store/
│   │   │   └── cartStore.ts
│   │   ├── router/
│   │   │   └── index.tsx
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── tsconfig.json
│
└── .trae/documents/
    ├── PRD.md
    └── Technical-Architecture.md
```

## API 接口

### 库存扣减
```
POST /api/v1/stock/decrease
Content-Type: application/json

{
    "productId": 1001,
    "quantity": 2,
    "userId": 12345
}

Response:
{
    "code": 200,
    "message": "success",
    "data": {
        "success": true,
        "orderNo": "ORD2024010100001",
        "totalAmount": 15998.00
    }
}
```

### 库存查询
```
GET /api/v1/stock/{productId}

Response:
{
    "code": 200,
    "data": {
        "productId": 1001,
        "name": "iPhone 15 Pro",
        "price": 7999.00,
        "stock": 98,
        "imageUrl": "...",
        "description": "..."
    }
}
```

## 快速开始

### 环境要求
- JDK 17+
- Node.js 18+
- MySQL 8.0+
- Redis 7.0+
- RabbitMQ 3.12+

### 启动后端

1. 配置数据库和中间件
```bash
# 启动 MySQL
mysql -u root -p < backend/src/main/resources/schema.sql

# 确保 Redis 和 RabbitMQ 已启动
redis-server
rabbitmq-server
```

2. 修改配置文件 `backend/src/main/resources/application.yml`

3. 启动应用
```bash
cd backend
mvn spring-boot:run
```

### 启动前端

```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:3000

## Lua 脚本说明

`stock_decrease.lua` 实现原子库存扣减：

```lua
-- 返回值: 0=成功, 1=库存不足, 2=商品不存在
```

## 前端路由

| 路由 | 页面 |
|------|------|
| `/` | 商品列表页 |
| `/product/:id` | 商品详情页 |
| `/checkout` | 下单结算页 |

## 核心流程

### 下单流程
```mermaid
sequenceDiagram
    participant User as 用户
    participant Frontend as 前端
    participant API as 库存接口
    participant Redis as Redis
    participant MQ as RabbitMQ
    participant Order as 订单服务
    participant DB as MySQL

    User->>Frontend: 点击下单
    Frontend->>API: POST /decrease
    API->>Redis: 执行Lua脚本
    alt 库存充足
        Redis-->>API: 返回0
        API->>MQ: 发送订单消息
        API-->>Frontend: 成功
        MQ->>Order: 消费消息
        Order->>DB: 创建订单
        Order->>DB: 扣减MySQL库存
        Frontend-->>User: 下单成功
    else 库存不足
        Redis-->>API: 返回1
        API-->>Frontend: 失败
        Frontend-->>User: 库存不足
    end
```

## 性能指标

- **库存扣减接口**: P99 < 50ms
- **并发支持**: 单商品 10,000 QPS
- **消息处理延迟**: < 1秒
- **零超卖保证**: 原子操作保证

## License

MIT
