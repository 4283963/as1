package com.stockguard.service;

import com.stockguard.dto.OrderCreateMessage;
import com.stockguard.dto.StockDecreaseRequest;
import com.stockguard.entity.Product;
import com.stockguard.repository.ProductRepository;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Slf4j
@Service
public class StockService {
    private static final String STOCK_KEY_PREFIX = "stock:";

    @Autowired
    private RedisTemplate<String, Object> redisTemplate;

    @Autowired
    private DefaultRedisScript<Long> stockDecreaseScript;

    @Autowired
    private RabbitTemplate rabbitTemplate;

    @Autowired
    private ProductRepository productRepository;

    @Value("${stock.order.exchange}")
    private String orderExchange;

    @Value("${stock.order.routing-key}")
    private String orderRoutingKey;

    @PostConstruct
    public void initStock() {
        List<Product> products = productRepository.findAll();
        for (Product product : products) {
            String key = STOCK_KEY_PREFIX + product.getId();
            redisTemplate.opsForValue().set(key, product.getStock());
            log.info("库存预热 - 商品ID: {}, 库存: {}", product.getId(), product.getStock());
        }
    }

    public Map<String, Object> decreaseStock(StockDecreaseRequest request) {
        String stockKey = STOCK_KEY_PREFIX + request.getProductId();
        Map<String, Object> response = new HashMap<>();
        Long result = null;

        try {
            result = redisTemplate.execute(
                    stockDecreaseScript,
                    Collections.singletonList(stockKey),
                    String.valueOf(request.getQuantity())
            );
        } catch (Exception e) {
            log.error("Redis库存扣减脚本执行异常 - 商品ID: {}, 错误: {}",
                    request.getProductId(), e.getMessage(), e);
            response.put("success", false);
            response.put("errorCode", "REDIS_ERROR");
            response.put("message", "库存服务暂时不可用，请稍后重试");
            return response;
        }

        if (result == null) {
            log.warn("Redis库存扣减返回空 - 商品ID: {}", request.getProductId());
            response.put("success", false);
            response.put("errorCode", "SCRIPT_ERROR");
            response.put("message", "库存扣减失败，请重试");
            return response;
        }

        switch (result.intValue()) {
            case 0:
                Product product = productRepository.findById(request.getProductId()).orElse(null);
                if (product == null) {
                    response.put("success", false);
                    response.put("errorCode", "PRODUCT_NOT_FOUND");
                    response.put("message", "商品不存在");
                    return response;
                }

                String orderNo = generateOrderNo();
                BigDecimal totalAmount = product.getPrice().multiply(BigDecimal.valueOf(request.getQuantity()));

                OrderCreateMessage message = new OrderCreateMessage(
                        orderNo,
                        request.getUserId(),
                        request.getProductId(),
                        product.getMerchantId(),
                        request.getQuantity(),
                        totalAmount
                );

                try {
                    rabbitTemplate.convertAndSend(orderExchange, orderRoutingKey, message);
                    log.info("库存扣减成功，发送订单消息 - 订单号: {}", orderNo);
                } catch (Exception e) {
                    log.error("发送订单消息失败 - 订单号: {}, 错误: {}", orderNo, e.getMessage(), e);
                    response.put("success", false);
                    response.put("errorCode", "MQ_ERROR");
                    response.put("message", "订单创建失败，请稍后重试");
                    return response;
                }

                response.put("success", true);
                response.put("errorCode", "SUCCESS");
                response.put("orderNo", orderNo);
                response.put("totalAmount", totalAmount);
                break;
            case 1:
                response.put("success", false);
                response.put("errorCode", "STOCK_NOT_ENOUGH");
                response.put("message", "库存不足");
                break;
            case 2:
                response.put("success", false);
                response.put("errorCode", "PRODUCT_NOT_FOUND");
                response.put("message", "商品不存在");
                break;
            case 3:
                response.put("success", false);
                response.put("errorCode", "INVALID_QUANTITY");
                response.put("message", "购买数量无效");
                break;
            case 4:
                response.put("success", false);
                response.put("errorCode", "STOCK_DATA_ERROR");
                response.put("message", "库存数据异常，请重试");
                break;
            default:
                response.put("success", false);
                response.put("errorCode", "UNKNOWN_ERROR");
                response.put("message", "库存扣减失败");
        }

        return response;
    }

    public Map<String, Object> getProductStock(Long productId) {
        Product product = productRepository.findById(productId).orElse(null);
        if (product == null) {
            return null;
        }

        String stockKey = STOCK_KEY_PREFIX + productId;
        Object redisStock = redisTemplate.opsForValue().get(stockKey);
        int currentStock = redisStock != null ? Integer.parseInt(redisStock.toString()) : product.getStock();

        Map<String, Object> result = new HashMap<>();
        result.put("productId", product.getId());
        result.put("name", product.getName());
        result.put("price", product.getPrice());
        result.put("stock", currentStock);
        result.put("imageUrl", product.getImageUrl());
        result.put("description", product.getDescription());
        result.put("merchantId", product.getMerchantId());
        return result;
    }

    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    @Transactional
    public void decreaseMySQLStock(Long productId, int quantity) {
        Product product = productRepository.findById(productId).orElse(null);
        if (product != null && product.getStock() >= quantity) {
            product.setStock(product.getStock() - quantity);
            productRepository.save(product);
        }
    }

    private String generateOrderNo() {
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        int random = ThreadLocalRandom.current().nextInt(1000, 10000);
        return "ORD" + timestamp + random;
    }
}
