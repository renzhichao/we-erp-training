import { Component } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { authLogin } from '../../services/auth.service'
import { useUserStore } from '../../store'
import './index.scss'

interface LoginState {
  loading: boolean
}

class Login extends Component<object, LoginState> {
  constructor(props: object) {
    super(props)
    this.state = { loading: false }
  }

  componentDidMount() {
    this.doLogin()
  }

  async doLogin() {
    const token = useUserStore.getState().token
    if (token) {
      Taro.switchTab({ url: '/pages/index/index' })
      return
    }

    this.setState({ loading: true })
    try {
      const { code } = await Taro.login()
      const res = await authLogin(code)
      useUserStore.getState().setToken(res.token, res.openid)
      Taro.switchTab({ url: '/pages/index/index' })
    } catch {
      this.setState({ loading: false })
    }
  }

  render() {
    const { loading } = this.state
    return (
      <View className='login'>
        {loading ? (
          <View className='login__loading'>
            <View className='login__spinner' />
            <Text className='login__text'>正在登录...</Text>
          </View>
        ) : (
          <View className='login__retry'>
            <Text className='login__error'>登录失败</Text>
            <Button className='login__btn' onClick={() => this.doLogin()}>
              重试
            </Button>
          </View>
        )}
      </View>
    )
  }
}

export default Login
