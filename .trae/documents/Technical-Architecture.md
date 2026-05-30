# 多商户库存防超卖和扣减系统 - 技术架构文档

## 1. 技术选型

### 1.1 前端技术栈
- **框架**: React 18 + TypeScript
- **路由**: React Router v6
- **状态管理**: Zustand
- **HTTP客户端**: Axios
- **UI组件**: Tailwind CSS + Framer Motion
- **构建工具**: Vite

### 1.2 后端技术栈
- **框架**: Spring Boot 3.2.x
- **Java版本**: JDK 17
- **构建工具**: Maven
- **数据库**: MySQL 8.0
- **缓存**: Redis 7.x
- **消息队列**: RabbitMQ 3.x
- **ORM**: Spring Data JPA

### 1.3 核心依赖
- Spring Boot Starter Data Redis
- Spring Boot Starter AMQP
- Spring Boot Starter Web
- Lombok
- Jackson

## 2. 系统架构

### 2.1 整体架构图
```mermaid
flowchart TD
    subgraph "前端层"
        A["React前端\n(商品详情/下单页)"]
    end
    
    subgraph "网关层"
        B["Nginx负载均衡"]
    end
    
    subgraph "应用层"
        C["Spring Boot应用"]
        D["库存扣减接口\n(原子Lua脚本)"]
        E["订单服务"]
    end
    
    subgraph "缓存层"
        F["Redis Cluster\n库存扣减/缓存"]
    end
    
    subgraph "消息层"
        G["RabbitMQ\n订单创建消息"]
    end
    
    subgraph "数据层"
        H["MySQL\n商品/订单数据"]
    end
    
    A --> B
    B --> C
    C --> D
    D --> F
    D --> G
    G --> E
    E --> H
    F -->|异步同步| H
```

### 2.2 目录结构

#### 前端项目结构
```
frontend/
├── src/
│   ├── pages/
│   │   ├── ProductDetail.tsx    # 商品详情页
│   │   └── Checkout.tsx         # 下单页
│   ├── components/
│   │   ├── ProductCard.tsx      # 商品卡片
│   │   ├── QuantitySelector.tsx # 数量选择器
│   │   └── OrderSummary.tsx     # 订单摘要
│   ├── api/
│   │   └── stockApi.ts          # 库存API
│   ├── store/
│   │   └── cartStore.ts         # 购物车状态
│   ├── router/
│   │   └── index.tsx            # 路由配置
│   └── App.tsx
├── package.json
└── vite.config.ts
```

#### 后端项目结构
```
backend/
├── src/main/java/com/stockguard/
│   ├── StockGuardApplication.java
│   ├── controller/
│   │   └── StockController.java     # 库存控制器
│   ├── service/
│   │   ├── StockService.java        # 库存服务
│   │   └── OrderConsumerService.java # 订单消费服务
│   ├── entity/
│   │   ├── Product.java             # 商品实体
│   │   └── Order.java               # 订单实体
│   ├── dto/
│   │   ├── StockDecreaseRequest.java
│   │   └── StockDecreaseResponse.java
│   ├── config/
│   │   ├── RedisConfig.java
│   │   └── RabbitMQConfig.java
│   └── lua/
│       └── stock_decrease.lua       # 库存扣减Lua脚本
├── src/main/resources/
│   ├── application.yml
│   └── schema.sql
└── pom.xml
```

## 3. 核心技术方案

### 3.1 Redis Lua脚本原子扣减

#### Lua脚本逻辑
```lua
-- 库存扣减原子操作
-- KEYS[1]: 商品库存key (stock:{productId})
-- ARGV[1]: 扣减数量
-- 返回: 0=成功, 1=库存不足, 2=商品不存在

local stock_key = KEYS[1]
local decrease_num = tonumber(ARGV[1])

-- 检查商品是否存在
local exists = redis.call('EXISTS', stock_key)
if exists == 0 then
    return 2
end

-- 获取当前库存
local current_stock = tonumber(redis.call('GET', stock_key))

-- 检查库存是否充足
if current_stock < decrease_num then
    return 1
end

-- 执行扣减
redis.call('DECRBY', stock_key, decrease_num)
return 0
```

### 3.2 库存扣减流程
```mermaid
sequenceDiagram
    participant Frontend as 前端
    participant API as StockController
    participant Redis as Redis
    participant MQ as RabbitMQ
    participant OrderService as OrderConsumer
    participant MySQL as MySQL

    Frontend->>API: POST /api/v1/stock/decrease
    API->>Redis: 执行Lua脚本扣减
    alt 扣减成功
        Redis-->>API: 返回0 (成功)
        API->>MQ: 发送订单创建消息
        API-->>Frontend: 200 OK {success: true}
        MQ->>OrderService: 消费消息
        OrderService->>MySQL: 创建订单
        MySQL-->>OrderService: 订单创建成功
    else 库存不足
        Redis-->>API: 返回1 (库存不足)
        API-->>Frontend: 200 OK {success: false, msg: "库存不足"}
    end
```

### 3.3 数据模型

#### MySQL数据库表结构

**商品表 (product)**
```sql
CREATE TABLE product (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    merchant_id BIGINT NOT NULL COMMENT '商户ID',
    name VARCHAR(200) NOT NULL COMMENT '商品名称',
    price DECIMAL(10,2) NOT NULL COMMENT '商品价格',
    stock INT NOT NULL DEFAULT 0 COMMENT '库存数量',
    image_url VARCHAR(500) COMMENT '商品图片',
    description TEXT COMMENT '商品描述',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_merchant (merchant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

**订单表 (order_info)**
```sql
CREATE TABLE order_info (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    order_no VARCHAR(64) UNIQUE NOT NULL COMMENT '订单号',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    product_id BIGINT NOT NULL COMMENT '商品ID',
    merchant_id BIGINT NOT NULL COMMENT '商户ID',
    quantity INT NOT NULL COMMENT '购买数量',
    total_amount DECIMAL(10,2) NOT NULL COMMENT '订单金额',
    status TINYINT NOT NULL DEFAULT 0 COMMENT '0:待支付,1:已支付,2:已取消',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 3.4 API接口设计

#### 库存扣减接口
- **URL**: `/api/v1/stock/decrease`
- **Method**: POST
- **Request Body**:
```json
{
    "productId": 1001,
    "quantity": 2,
    "userId": 12345
}
```
- **Response**:
```json
{
    "code": 200,
    "message": "success",
    "data": {
        "success": true,
        "orderNo": "ORD2024010100001"
    }
}
```

#### 库存查询接口
- **URL**: `/api/v1/stock/{productId}`
- **Method**: GET
- **Response**:
```json
{
    "code": 200,
    "data": {
        "productId": 1001,
        "stock": 98,
        "name": "iPhone 15 Pro",
        "price": 7999.00
    }
}
```

## 4. 关键技术点

### 4.1 高并发优化
1. **Redis单线程模型**: 利用Redis单线程特性保证Lua脚本原子执行
2. **连接池优化**: Redis和数据库连接池参数调优
3. **异步处理**: 订单创建异步化，降低接口响应时间
4. **库存预热**: 大促前将热点商品库存预热到Redis

### 4.2 数据一致性保证
1. **最终一致性**: Redis扣减成功后，通过MQ异步同步到MySQL
2. **消息重试**: RabbitMQ死信队列处理失败消息
3. **库存回滚**: 订单超时未支付，通过定时任务回滚库存

### 4.3 限流与降级
1. **接口限流**: Sentinel限流保护
2. **熔断降级**: Hystrix熔断机制
3. **排队机制**: 超卖时返回排队中，提升用户体验
