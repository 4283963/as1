package com.stockguard.service;

import com.rabbitmq.client.Channel;
import com.stockguard.dto.OrderCreateMessage;
import com.stockguard.entity.Order;
import com.stockguard.repository.OrderRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;

@Slf4j
@Service
public class OrderConsumerService {
    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private StockService stockService;

    @RabbitListener(queues = "${stock.order.queue}")
    public void handleOrderCreate(OrderCreateMessage message, Channel channel, Message amqpMessage) throws IOException {
        long deliveryTag = amqpMessage.getMessageProperties().getDeliveryTag();

        if (message == null) {
            log.warn("收到空消息，deliveryTag: {}", deliveryTag);
            channel.basicAck(deliveryTag, false);
            return;
        }

        try {
            log.info("收到订单创建消息: {}", message.getOrderNo());

            Order order = new Order();
            order.setOrderNo(message.getOrderNo());
            order.setUserId(message.getUserId());
            order.setProductId(message.getProductId());
            order.setMerchantId(message.getMerchantId());
            order.setQuantity(message.getQuantity());
            order.setTotalAmount(message.getTotalAmount());
            order.setStatus(0);

            orderRepository.save(order);
            log.info("订单创建成功: {}", message.getOrderNo());

            stockService.decreaseMySQLStock(message.getProductId(), message.getQuantity());
            log.info("MySQL库存扣减成功: 商品ID={}, 数量={}", message.getProductId(), message.getQuantity());

            channel.basicAck(deliveryTag, false);
        } catch (Exception e) {
            log.error("订单创建失败 - 订单号: {}, deliveryTag: {}, 错误: {}",
                    message.getOrderNo(), deliveryTag, e.getMessage(), e);
            try {
                channel.basicNack(deliveryTag, false, false);
            } catch (IOException ioEx) {
                log.error("消息NACK失败 - deliveryTag: {}", deliveryTag, ioEx);
            }
        }
    }
}
