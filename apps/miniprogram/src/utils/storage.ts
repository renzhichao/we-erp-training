import Taro from '@tarojs/taro'

const TOKEN_KEY = 'token'
const OPENID_KEY = 'openid'

export const getToken = (): string => {
  return Taro.getStorageSync(TOKEN_KEY)
}

export const setToken = (token: string): void => {
  Taro.setStorageSync(TOKEN_KEY, token)
}

export const removeToken = (): void => {
  Taro.removeStorageSync(TOKEN_KEY)
}

export const getOpenid = (): string => {
  return Taro.getStorageSync(OPENID_KEY)
}

export const setOpenid = (openid: string): void => {
  Taro.setStorageSync(OPENID_KEY, openid)
}

export const removeOpenid = (): void => {
  Taro.removeStorageSync(OPENID_KEY)
}

export const clearAuth = (): void => {
  removeToken()
  removeOpenid()
}
