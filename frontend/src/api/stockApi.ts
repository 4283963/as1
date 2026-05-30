import axios from 'axios'

const api = axios.create({
  baseURL: '/api/v1/stock',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export interface Product {
  id: number
  merchantId: number
  name: string
  price: number
  stock: number
  imageUrl: string
  description: string
}

export interface StockDecreaseRequest {
  productId: number
  quantity: number
  userId: number
}

export interface StockDecreaseResponse {
  success: boolean
  orderNo?: string
  totalAmount?: number
  message?: string
}

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export const stockApi = {
  getProduct: async (productId: number): Promise<Product> => {
    const response = await api.get<ApiResponse<Product>>(`/${productId}`)
    return response.data.data
  },

  getAllProducts: async (): Promise<Product[]> => {
    const response = await api.get<ApiResponse<Product[]>>('/products')
    return response.data.data
  },

  decreaseStock: async (request: StockDecreaseRequest): Promise<StockDecreaseResponse> => {
    const response = await api.post<ApiResponse<StockDecreaseResponse>>('/decrease', request)
    return response.data.data
  },
}
