import { get, post } from './api'

export interface ExchangeRecord {
  id: string
  orderNo: string
  status: string
  totalPoints: number
  createdAt: string
  items: ExchangeItem[]
}

export interface ExchangeItem {
  productName: string
  productImage: string
  quantity: number
  points: number
}

export interface PointsRecord {
  id: string
  type: string
  amount: number
  balance: number
  description: string
  createdAt: string
}

export interface PointsBalance {
  balance: number
  totalEarned: number
  totalUsed: number
}

export const getExchangeList = (): Promise<ExchangeRecord[]> => {
  return get<ExchangeRecord[]>('/wechat/exchange')
}

export const getExchangeDetail = (id: string): Promise<ExchangeRecord> => {
  return get<ExchangeRecord>(`/wechat/exchange/${id}`)
}

export const createExchange = (data: { productId: string; quantity: number }): Promise<ExchangeRecord> => {
  return post<ExchangeRecord>('/wechat/exchange', data as unknown as Record<string, unknown>)
}

export const getPointsHistory = (): Promise<PointsRecord[]> => {
  return get<PointsRecord[]>('/wechat/exchange/points/history')
}

export const getPointsBalance = (): Promise<PointsBalance> => {
  return get<PointsBalance>('/wechat/customer/points')
}
