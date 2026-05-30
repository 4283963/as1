package com.stockguard.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OrderCreateMessage implements Serializable {
    private String orderNo;
    private Long userId;
    private Long productId;
    private Long merchantId;
    private Integer quantity;
    private BigDecimal totalAmount;
}
