import { get, post } from './api'

export interface BindInfo {
  phone: string
  boundAt: string
}

export const sendSms = (phone: string): Promise<void> => {
  return post<void>('/wechat/bind/send-sms', { phone })
}

export const bindPhone = (phone: string, code: string): Promise<void> => {
  return post<void>('/wechat/bind/bind', { phone, code })
}

export const unbindPhone = (): Promise<void> => {
  return post<void>('/wechat/bind/unbind')
}

export const getBindInfo = (): Promise<BindInfo | null> => {
  return get<BindInfo | null>('/wechat/bind/info')
}
