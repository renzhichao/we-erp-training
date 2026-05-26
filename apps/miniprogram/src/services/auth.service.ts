import { post } from './api'

export interface LoginResponse {
  token: string
  openid: string
}

export const authLogin = (code: string): Promise<LoginResponse> => {
  return post<LoginResponse>('/wechat/auth/login', { code })
}
