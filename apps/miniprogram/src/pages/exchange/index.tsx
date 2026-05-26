import { Component } from 'react'
import { View, Text, Button, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { getExchangeList, createExchange, ExchangeRecord } from '../../services/exchange.service'
import Loading from '../../components/Loading'
import Empty from '../../components/Empty'
import './index.scss'

interface ExchangeState {
  list: ExchangeRecord[]
  loading: boolean
  exchanging: boolean
}

class Exchange extends Component<object, ExchangeState> {
  constructor(props: object) {
    super(props)
    this.state = {
      list: [],
      loading: true,
      exchanging: false,
    }
  }

  componentDidMount() {
    this.loadData()
  }

  async loadData() {
    try {
      const list = await getExchangeList()
      this.setState({ list })
    } finally {
      this.setState({ loading: false })
    }
  }

  handleExchange(id: string) {
    Taro.showModal({
      title: '确认兑换',
      content: '确定要兑换该商品吗？',
      success: async (res) => {
        if (res.confirm) {
          this.setState({ exchanging: true })
          try {
            await createExchange({ productId: id, quantity: 1 })
            Taro.showToast({ title: '兑换成功', icon: 'success' })
            this.loadData()
          } catch {
            Taro.showToast({ title: '兑换失败', icon: 'none' })
          } finally {
            this.setState({ exchanging: false })
          }
        }
      },
    })
  }

  render() {
    const { list, loading, exchanging } = this.state
    return (
      <ScrollView className='exchange' scrollY>
        <View className='exchange__header'>
          <Text className='exchange__title'>积分兑换</Text>
        </View>
        {loading ? (
          <Loading />
        ) : list.length === 0 ? (
          <Empty text='暂无兑换商品' />
        ) : (
          list.map((item) => (
            <View
              key={item.id}
              className='exchange__item'
              onClick={() => Taro.navigateTo({ url: `/pages/exchange-detail/index?id=${item.id}` })}
            >
              <View className='exchange__item-info'>
                <Text className='exchange__item-name'>
                  {item.items?.[0]?.productName || '商品'}
                </Text>
                <Text className='exchange__item-points'>
                  所需积分: {item.totalPoints}
                </Text>
              </View>
              <Button
                className='exchange__btn'
                loading={exchanging}
                onClick={(e) => {
                  e.stopPropagation()
                  this.handleExchange(item.id)
                }}
              >
                兑换
              </Button>
            </View>
          ))
        )}
      </ScrollView>
    )
  }
}

export default Exchange
