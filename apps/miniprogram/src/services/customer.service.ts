import { get } from './api'

export interface OrderRecord {
  id: string
  orderNo: string
  amount: number
  status: string
  createdAt: string
  items: OrderItem[]
}

export interface OrderItem {
  productName: string
  quantity: number
  price: number
}

export const getOrders = (): Promise<OrderRecord[]> => {
  return get<OrderRecord[]>('/wechat/customer/orders')
}

export const getMyPolicies = (): Promise<import('./policy.service').PolicyRecord[]> => {
  return get<import('./policy.service').PolicyRecord[]>('/wechat/customer/policies')
}
