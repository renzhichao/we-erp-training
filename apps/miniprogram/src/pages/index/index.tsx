import { Component } from 'react'
import { View, Text, Navigator, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { getPointsBalance } from '../../services/exchange.service'
import { getOrders, OrderRecord } from '../../services/customer.service'
import Loading from '../../components/Loading'
import Empty from '../../components/Empty'
import './index.scss'

interface IndexState {
  pointsBalance: number
  orders: OrderRecord[]
  loading: boolean
}

class Index extends Component<object, IndexState> {
  constructor(props: object) {
    super(props)
    this.state = {
      pointsBalance: 0,
      orders: [],
      loading: true,
    }
  }

  componentDidMount() {
    this.loadData()
  }

  async loadData() {
    try {
      const [points, orders] = await Promise.all([
        getPointsBalance(),
        getOrders(),
      ])
      this.setState({
        pointsBalance: points.balance,
        orders: orders.slice(0, 5),
      })
    } finally {
      this.setState({ loading: false })
    }
  }

  render() {
    const { pointsBalance, orders, loading } = this.state
    return (
      <ScrollView className='index' scrollY>
        <View className='index__header'>
          <Text className='index__greeting'>示例珠宝公司</Text>
        </View>

        <View className='index__points-card'>
          <Text className='index__points-label'>积分余额</Text>
          <View className='index__points-value'>
            <Text className='index__points-number'>{pointsBalance}</Text>
            <Text className='index__points-unit'>分</Text>
          </View>
        </View>

        <View className='index__actions'>
          <Navigator
            className='index__action-item'
            url='/pages/exchange-history/index'
            openType='navigate'
          >
            <Text className='index__action-icon'>📊</Text>
            <Text className='index__action-text'>积分明细</Text>
          </Navigator>
          <Navigator
            className='index__action-item'
            url='/pages/policy/index'
            openType='navigate'
          >
            <Text className='index__action-icon'>📋</Text>
            <Text className='index__action-text'>我的保单</Text>
          </Navigator>
          <Navigator
            className='index__action-item'
            url='/pages/bind/index'
            openType='navigate'
          >
            <Text className='index__action-icon'>📱</Text>
            <Text className='index__action-text'>手机绑定</Text>
          </Navigator>
        </View>

        <View className='index__section'>
          <View className='index__section-header'>
            <Text className='index__section-title'>最近订单</Text>
            <Navigator
              className='index__section-more'
              url='/pages/order/index'
              openType='navigate'
            >
              查看全部
            </Navigator>
          </View>
          {loading ? (
            <Loading />
          ) : orders.length === 0 ? (
            <Empty text='暂无订单' />
          ) : (
            orders.map((order) => (
              <View key={order.id} className='index__order-item'>
                <View className='index__order-info'>
                  <Text className='index__order-no'>{order.orderNo}</Text>
                  <Text className='index__order-date'>{order.createdAt}</Text>
                </View>
                <View className='index__order-right'>
                  <Text className='index__order-amount'>¥{order.amount}</Text>
                  <Text className='index__order-status'>{order.status}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    )
  }
}

export default Index
