import { Component } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { getExchangeDetail, ExchangeRecord } from '../../services/exchange.service'
import Loading from '../../components/Loading'
import './index.scss'

interface ExchangeDetailState {
  detail: ExchangeRecord | null
  loading: boolean
}

class ExchangeDetail extends Component<object, ExchangeDetailState> {
  constructor(props: object) {
    super(props)
    this.state = { detail: null, loading: true }
  }

  componentDidMount() {
    const { id } = Taro.getCurrentInstance().router?.params || {}
    if (id) {
      this.loadDetail(id as string)
    }
  }

  async loadDetail(id: string) {
    try {
      const detail = await getExchangeDetail(id)
      this.setState({ detail })
    } finally {
      this.setState({ loading: false })
    }
  }

  render() {
    const { detail, loading } = this.state
    if (loading) return <Loading />
    if (!detail) return <View className='exchange-detail__empty'>未找到兑换记录</View>

    const statusMap: Record<string, string> = {
      pending: '处理中',
      completed: '已完成',
      cancelled: '已取消',
    }

    return (
      <View className='exchange-detail'>
        <View className='exchange-detail__card'>
          <Text className='exchange-detail__label'>兑换编号</Text>
          <Text className='exchange-detail__value'>{detail.orderNo}</Text>
        </View>
        <View className='exchange-detail__card'>
          <Text className='exchange-detail__label'>状态</Text>
          <Text className='exchange-detail__status'>
            {statusMap[detail.status] || detail.status}
          </Text>
        </View>
        <View className='exchange-detail__card'>
          <Text className='exchange-detail__label'>兑换时间</Text>
          <Text className='exchange-detail__value'>{detail.createdAt}</Text>
        </View>
        <View className='exchange-detail__card'>
          <Text className='exchange-detail__label'>消耗积分</Text>
          <Text className='exchange-detail__points'>{detail.totalPoints} 分</Text>
        </View>
        <View className='exchange-detail__section'>
          <Text className='exchange-detail__section-title'>兑换商品</Text>
          {(detail.items || []).map((item, index) => (
            <View key={index} className='exchange-detail__item'>
              <Text className='exchange-detail__item-name'>{item.productName}</Text>
              <Text className='exchange-detail__item-qty'>x{item.quantity}</Text>
              <Text className='exchange-detail__item-points'>{item.points} 分</Text>
            </View>
          ))}
        </View>
      </View>
    )
  }
}

export default ExchangeDetail
