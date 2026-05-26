import { Component } from 'react'
import { View, Text, Navigator, ScrollView } from '@tarojs/components'
import { getPolicyList, PolicyRecord } from '../../services/policy.service'
import Loading from '../../components/Loading'
import Empty from '../../components/Empty'
import './index.scss'

interface PolicyState {
  list: PolicyRecord[]
  loading: boolean
}

class Policy extends Component<object, PolicyState> {
  constructor(props: object) {
    super(props)
    this.state = { list: [], loading: true }
  }

  componentDidMount() {
    this.loadData()
  }

  async loadData() {
    try {
      const list = await getPolicyList()
      this.setState({ list })
    } finally {
      this.setState({ loading: false })
    }
  }

  getStatusText(status: string): string {
    const map: Record<string, string> = {
      active: '有效',
      expired: '已过期',
      cancelled: '已撤销',
    }
    return map[status] || status
  }

  getStatusColor(status: string): string {
    const map: Record<string, string> = {
      active: '#52c41a',
      expired: '#999999',
      cancelled: '#ff4d4f',
    }
    return map[status] || '#666666'
  }

  render() {
    const { list, loading } = this.state
    return (
      <ScrollView className='policy' scrollY>
        <View className='policy__header'>
          <Text className='policy__title'>我的电子保单</Text>
        </View>
        {loading ? (
          <Loading />
        ) : list.length === 0 ? (
          <Empty text='暂无保单' />
        ) : (
          list.map((item) => (
            <Navigator
              key={item.id}
              className='policy__item'
              url={`/pages/policy-detail/index?id=${item.id}`}
              openType='navigate'
            >
              <View className='policy__item-top'>
                <Text className='policy__item-title'>{item.productName}</Text>
                <Text
                  className='policy__item-status'
                  style={{ color: this.getStatusColor(item.status) }}
                >
                  {this.getStatusText(item.status)}
                </Text>
              </View>
              <Text className='policy__item-no'>保单号: {item.policyNo}</Text>
              <Text className='policy__item-date'>购买日期: {item.purchaseDate}</Text>
            </Navigator>
          ))
        )}
      </ScrollView>
    )
  }
}

export default Policy
