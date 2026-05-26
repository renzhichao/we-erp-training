export default {
  pages: [
    'pages/login/index',
    'pages/index/index',
    'pages/exchange/index',
    'pages/exchange-detail/index',
    'pages/exchange-history/index',
    'pages/policy/index',
    'pages/policy-detail/index',
    'pages/policy-verify/index',
    'pages/bind/index',
    'pages/order/index',
  ],
  window: {
    navigationBarTitleText: '示例珠宝公司',
    navigationBarBackgroundColor: '#ffffff',
  },
  tabBar: {
    color: '#999999',
    selectedColor: '#d4232e',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
      },
      {
        pagePath: 'pages/exchange/index',
        text: '兑换',
      },
      {
        pagePath: 'pages/policy/index',
        text: '保单',
      },
    ],
  },
}
