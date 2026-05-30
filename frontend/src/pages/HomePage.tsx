import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { stockApi, Product } from '../api/stockApi'

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadProducts()
  }, [])

  const loadProducts = async () => {
    try {
      const data = await stockApi.getAllProducts()
      setProducts(data)
    } catch (error) {
      console.error('加载商品失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStockBadgeClass = (stock: number) => {
    if (stock === 0) return 'stock-out'
    if (stock < 20) return 'stock-low'
    return 'stock-high'
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-2xl">加载中...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl font-bold text-white mb-4">
            🛒 限时抢购
          </h1>
          <p className="text-white/80 text-lg">
            高并发库存防超卖系统演示
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product, index) => {
            const isStockUrgent = product.stock > 0 && product.stock <= 5
            const isOutOfStock = product.stock === 0

            return (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -8 }}
              >
                <Link to={`/product/${product.id}`}>
                  <div className={`card h-full hover:shadow-3xl transition-shadow duration-300 relative ${
                    isStockUrgent ? 'ring-2 ring-orange-400 ring-offset-2' : ''
                  }`}>
                    <AnimatePresence>
                      {isStockUrgent && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="absolute top-3 right-3 z-10"
                        >
                          <motion.span
                            animate={{
                              scale: [1, 1.1, 1],
                              rotate: [0, -3, 3, 0],
                            }}
                            transition={{
                              duration: 1,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="inline-flex items-center px-3 py-1.5 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs font-bold rounded-full shadow-lg"
                          >
                            🔥 即将售罄
                          </motion.span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="aspect-square overflow-hidden bg-gray-100 relative">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                      {isOutOfStock && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="text-white text-2xl font-bold">已售罄</span>
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="text-lg font-semibold text-gray-800 mb-2 line-clamp-2 h-14">
                        {product.name}
                      </h3>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-2xl font-bold text-primary-600">
                          ¥{product.price.toLocaleString()}
                        </span>
                        <span className={`stock-badge ${getStockBadgeClass(product.stock)}`}>
                          {isStockUrgent ? `仅剩 ${product.stock} 件` : `库存: ${product.stock}`}
                        </span>
                      </div>
                      <button className={`w-full btn-primary ${
                        isStockUrgent ? 'bg-gradient-to-r from-orange-500 to-red-500' : ''
                      }`}>
                        {isOutOfStock ? '已售罄' : (isStockUrgent ? '🚀 立即抢购' : '立即购买')}
                      </button>
                    </div>
                  </div>
                </Link>
              </motion.div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
