import { Component } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import { getPointsHistory, PointsRecord } from '../../services/exchange.service'
import Loading from '../../components/Loading'
import Empty from '../../components/Empty'
import './index.scss'

interface ExchangeHistoryState {
  records: PointsRecord[]
  loading: boolean
}

class ExchangeHistory extends Component<object, ExchangeHistoryState> {
  constructor(props: object) {
    super(props)
    this.state = { records: [], loading: true }
  }

  componentDidMount() {
    this.loadData()
  }

  async loadData() {
    try {
      const records = await getPointsHistory()
      this.setState({ records })
    } finally {
      this.setState({ loading: false })
    }
  }

  getTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      earn: '💰',
      exchange: '🎁',
      expire: '⏰',
      refund: '↩️',
    }
    return icons[type] || '📝'
  }

  getTypeColor(type: string): string {
    const colors: Record<string, string> = {
      earn: '#52c41a',
      exchange: '#d4232e',
      expire: '#999999',
      refund: '#faad14',
    }
    return colors[type] || '#666666'
  }

  getTypeText(type: string): string {
    const texts: Record<string, string> = {
      earn: '获取',
      exchange: '兑换',
      expire: '过期',
      refund: '退还',
    }
    return texts[type] || type
  }

  render() {
    const { records, loading } = this.state
    return (
      <ScrollView className='exchange-history' scrollY>
        {loading ? (
          <Loading />
        ) : records.length === 0 ? (
          <Empty text='暂无积分记录' />
        ) : (
          records.map((record) => (
            <View key={record.id} className='exchange-history__item'>
              <View className='exchange-history__icon-wrap'>
                <Text className='exchange-history__icon'>
                  {this.getTypeIcon(record.type)}
                </Text>
              </View>
              <View className='exchange-history__info'>
                <Text className='exchange-history__type'>
                  {this.getTypeText(record.type)}
                </Text>
                <Text className='exchange-history__desc'>{record.description}</Text>
                <Text className='exchange-history__time'>{record.createdAt}</Text>
              </View>
              <Text
                className='exchange-history__amount'
                style={{ color: this.getTypeColor(record.type) }}
              >
                {record.amount > 0 ? '+' : ''}{record.amount}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    )
  }
}

export default ExchangeHistory
