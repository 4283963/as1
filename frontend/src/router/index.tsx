import { createBrowserRouter } from 'react-router-dom'
import { HomePage } from '../pages/HomePage'
import { ProductDetail } from '../pages/ProductDetail'
import { Checkout } from '../pages/Checkout'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '/product/:id',
    element: <ProductDetail />,
  },
  {
    path: '/checkout',
    element: <Checkout />,
  },
])
