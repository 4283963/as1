import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useCartStore } from '../store/cartStore'
import { stockApi, StockDecreaseResponse } from '../api/stockApi'

export const Checkout: React.FC = () => {
  const navigate = useNavigate()
  const { items, getTotalAmount, clearCart, getTotalItems } = useCartStore()
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<{
    success: boolean
    message: string
    orderNo?: string
  } | null>(null)

  const handleSubmitOrder = async () => {
    if (items.length === 0) return

    setProcessing(true)
    setResult(null)

    try {
      const results: StockDecreaseResponse[] = []

      for (const item of items) {
        const response = await stockApi.decreaseStock({
          productId: item.product.id,
          quantity: item.quantity,
          userId: 10001,
        })
        results.push(response)
      }

      const allSuccess = results.every((r) => r.success)

      if (allSuccess) {
        const firstResult = results[0]
        setResult({
          success: true,
          message: '下单成功！订单已创建',
          orderNo: firstResult.orderNo,
        })
        clearCart()
      } else {
        const failedResult = results.find((r) => !r.success)
        setResult({
          success: false,
          message: failedResult?.message || '下单失败，请重试',
        })
      }
    } catch (error) {
      setResult({
        success: false,
        message: '网络错误，请稍后重试',
      })
    } finally {
      setProcessing(false)
    }
  }

  if (items.length === 0 && !result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="card p-12 text-center">
          <div className="text-8xl mb-6">🛒</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4">购物车是空的</h2>
          <p className="text-gray-500 mb-8">快去挑选心仪的商品吧！</p>
          <button onClick={() => navigate('/')} className="btn-primary">
            去购物
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-8"
        >
          <h1 className="text-3xl font-bold text-gray-800 mb-8 flex items-center gap-3">
            <span>📋</span> 确认订单
          </h1>

          {items.length > 0 && (
            <>
              <div className="space-y-4 mb-8">
                {items.map((item) => (
                  <motion.div
                    key={item.product.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl"
                  >
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      className="w-20 h-20 object-cover rounded-lg"
                    />
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-800">
                        {item.product.name}
                      </h3>
                      <p className="text-gray-500 text-sm">
                        数量: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-primary-600">
                        ¥{(item.product.price * item.quantity).toLocaleString()}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="border-t-2 border-dashed border-gray-200 pt-6 mb-8">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-gray-600">商品数量</span>
                  <span className="font-medium">{getTotalItems()} 件</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-800 font-semibold text-lg">应付金额</span>
                  <span className="text-3xl font-bold text-primary-600">
                    ¥{getTotalAmount().toLocaleString()}
                  </span>
                </div>
              </div>
            </>
          )}

          <AnimatePresence>
            {result && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`mb-8 p-6 rounded-2xl text-center ${
                  result.success
                    ? 'bg-green-50 border-2 border-green-200'
                    : 'bg-red-50 border-2 border-red-200'
                }`}
              >
                <div className="text-5xl mb-4">
                  {result.success ? '🎉' : '😢'}
                </div>
                <h3
                  className={`text-xl font-bold mb-2 ${
                    result.success ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {result.message}
                </h3>
                {result.orderNo && (
                  <p className="text-gray-600">
                    订单号: <span className="font-mono">{result.orderNo}</span>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex gap-4">
            {!result ? (
              <>
                <button
                  onClick={() => navigate('/')}
                  className="flex-1 py-3 px-6 border-2 border-gray-200 rounded-xl text-gray-600 font-medium hover:border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  继续购物
                </button>
                <motion.button
                  whileHover={{ scale: processing ? 1 : 1.02 }}
                  whileTap={{ scale: processing ? 1 : 0.98 }}
                  onClick={handleSubmitOrder}
                  disabled={processing}
                  className="flex-1 btn-primary text-lg py-4"
                >
                  {processing ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg
                        className="animate-spin h-5 w-5"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      处理中...
                    </span>
                  ) : (
                    '提交订单'
                  )}
                </motion.button>
              </>
            ) : (
              <button
                onClick={() => navigate('/')}
                className="flex-1 btn-primary text-lg py-4"
              >
                {result.success ? '继续购物' : '重新下单'}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
