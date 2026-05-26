import { View, Text, Image } from '@tarojs/components'
import type { FC } from 'react'
import './index.scss'

interface EmptyProps {
  text?: string
}

const Empty: FC<EmptyProps> = ({ text = '暂无数据' }) => {
  return (
    <View className='empty'>
      <Text className='empty__icon'>📭</Text>
      <Text className='empty__text'>{text}</Text>
    </View>
  )
}

export default Empty
