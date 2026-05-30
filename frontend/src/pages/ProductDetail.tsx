import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { stockApi, Product } from '../api/stockApi'
import { QuantitySelector } from '../components/QuantitySelector'
import { useCartStore } from '../store/cartStore'

export const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const addItem = useCartStore((state) => state.addItem)

  useEffect(() => {
    if (id) {
      loadProduct()
    }
  }, [id])

  const loadProduct = async () => {
    try {
      setLoading(true)
      const data = await stockApi.getProduct(Number(id))
      setProduct(data)
    } catch (err) {
      setError('商品不存在或已下架')
    } finally {
      setLoading(false)
    }
  }

  const handleBuyNow = () => {
    if (!product) return

    if (product.stock === 0) {
      setError('商品已售罄')
      return
    }

    if (quantity > product.stock) {
      setError(`库存不足，仅剩 ${product.stock} 件`)
      return
    }

    addItem(product, quantity)
    navigate('/checkout')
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

  if (error || !product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="card p-8 text-center">
          <div className="text-6xl mb-4">😢</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4">{error || '商品不存在'}</h2>
          <button
            onClick={() => navigate('/')}
            className="btn-primary"
          >
            返回首页
          </button>
        </div>
      </div>
    )
  }

  const isOutOfStock = product.stock === 0
  const isStockUrgent = product.stock > 0 && product.stock <= 5

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card overflow-hidden"
        >
          <div className="grid md:grid-cols-2 gap-0">
            <div className="aspect-square overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200">
              <motion.img
                initial={{ scale: 1.1 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.5 }}
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-8">
              <div className="mb-6">
                <span className={`stock-badge ${getStockBadgeClass(product.stock)} mb-3 inline-block`}>
                  {isOutOfStock ? '已售罄' : `库存: ${product.stock} 件`}
                </span>
                <h1 className="text-3xl font-bold text-gray-800 mb-3">
                  {product.name}
                </h1>
                <p className="text-gray-500">{product.description}</p>
              </div>

              <div className="mb-8">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-gray-500">¥</span>
                  <span className="text-5xl font-bold text-primary-600">
                    {product.price.toLocaleString()}
                  </span>
                </div>
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mb-8">
                <label className="block text-gray-600 mb-3 font-medium">
                  购买数量
                </label>
                <QuantitySelector
                  value={quantity}
                  onChange={setQuantity}
                  min={1}
                  max={product.stock}
                  disabled={isOutOfStock}
                />
              </div>

              <div className="space-y-4">
                <AnimatePresence>
                  {isStockUrgent && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="flex items-center justify-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-xl"
                    >
                      <span className="text-2xl">🔥</span>
                      <motion.span
                        animate={{
                          color: ['#ea580c', '#dc2626', '#ea580c'],
                          scale: [1, 1.05, 1],
                        }}
                        transition={{
                          duration: 1.5,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="font-bold text-lg"
                      >
                        仅剩 {product.stock} 件！再不抢就没了！
                      </motion.span>
                      <span className="text-2xl">⚡</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  whileHover={{ scale: isOutOfStock ? 1 : 1.02 }}
                  whileTap={{ scale: isOutOfStock ? 1 : 0.98 }}
                  onClick={handleBuyNow}
                  disabled={isOutOfStock}
                  className={`w-full btn-primary text-lg py-4 relative overflow-hidden ${
                    isOutOfStock ? 'flash-red' : ''
                  }`}
                >
                  {isStockUrgent && !isOutOfStock && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                      animate={{
                        x: ['-100%', '200%'],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    {isOutOfStock ? '已售罄' : (
                      <>
                        {isStockUrgent && <span>🚀</span>}
                        {isStockUrgent ? '立即抢购' : '立即购买'}
                        {isStockUrgent && <span>🚀</span>}
                      </>
                    )}
                  </span>
                </motion.button>

                <button
                  onClick={() => navigate('/')}
                  className="w-full py-3 px-6 border-2 border-gray-200 rounded-xl text-gray-600 font-medium hover:border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  继续购物
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
