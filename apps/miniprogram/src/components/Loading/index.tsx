import { View, Text, Image } from '@tarojs/components'
import type { FC } from 'react'
import './index.scss'

interface LoadingProps {
  text?: string
}

const Loading: FC<LoadingProps> = ({ text = '加载中...' }) => {
  return (
    <View className='loading'>
      <View className='loading__spinner' />
      <Text className='loading__text'>{text}</Text>
    </View>
  )
}

export default Loading
