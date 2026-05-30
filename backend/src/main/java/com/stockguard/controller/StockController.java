package com.stockguard.controller;

import com.stockguard.dto.ApiResponse;
import com.stockguard.dto.StockDecreaseRequest;
import com.stockguard.entity.Product;
import com.stockguard.service.StockService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/v1/stock")
@CrossOrigin(origins = "*")
public class StockController {
    @Autowired
    private StockService stockService;

    @PostMapping("/decrease")
    public ApiResponse<Map<String, Object>> decreaseStock(@Valid @RequestBody StockDecreaseRequest request) {
        log.info("收到库存扣减请求 - 商品ID: {}, 数量: {}, 用户ID: {}",
                request.getProductId(), request.getQuantity(), request.getUserId());
        Map<String, Object> result = stockService.decreaseStock(request);
        return ApiResponse.success(result);
    }

    @GetMapping("/{productId}")
    public ApiResponse<Map<String, Object>> getProductStock(@PathVariable Long productId) {
        Map<String, Object> result = stockService.getProductStock(productId);
        if (result == null) {
            return ApiResponse.fail(404, "商品不存在");
        }
        return ApiResponse.success(result);
    }

    @GetMapping("/products")
    public ApiResponse<List<Product>> getAllProducts() {
        return ApiResponse.success(stockService.getAllProducts());
    }
}
