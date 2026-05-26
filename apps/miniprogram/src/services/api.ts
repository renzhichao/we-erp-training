import Taro from '@tarojs/taro'

const BASE_URL = 'http://localhost:3000/api/v1'

const request = <T>(url: string, options: Taro.request.Option = {}): Promise<T> => {
  const token = Taro.getStorageSync('token')
  const header: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.header,
  }
  if (token) {
    header['Authorization'] = `Bearer ${token}`
  }

  return Taro.request({
    url: `${BASE_URL}${url}`,
    header,
    ...options,
  }).then((res) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      return res.data as T
    }
    if (res.statusCode === 401) {
      Taro.removeStorageSync('token')
      Taro.redirectTo({ url: '/pages/login/index' })
    }
    throw new Error(res.data?.['message'] || '请求失败')
  })
}

export const get = <T>(url: string, data?: Record<string, unknown>): Promise<T> => {
  return request<T>(url, { method: 'GET', data })
}

export const post = <T>(url: string, data?: Record<string, unknown>): Promise<T> => {
  return request<T>(url, { method: 'POST', data })
}

export { BASE_URL }
export default request
