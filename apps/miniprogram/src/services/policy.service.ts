import { get } from './api'

export interface PolicyRecord {
  id: string
  policyNo: string
  productName: string
  productCode: string
  category: string
  weight: string
  salesPrice: number
  purchaseDate: string
  warrantyPeriod: string
  warrantyTerms: string
  status: string
  qrCodeUrl: string
}

export const getPolicyList = (): Promise<PolicyRecord[]> => {
  return get<PolicyRecord[]>('/wechat/policy')
}

export const getPolicyDetail = (id: string): Promise<PolicyRecord> => {
  return get<PolicyRecord>(`/wechat/policy/${id}`)
}

export const verifyPolicy = (policyNo: string): Promise<PolicyRecord> => {
  return get<PolicyRecord>(`/wechat/policy/verify/${policyNo}`)
}
