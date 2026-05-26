import { HomeOutlined, ShoppingCartOutlined, DollarOutlined, DatabaseOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';

interface TabItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

const TABS: TabItem[] = [
  { key: 'home', label: '首页', icon: <HomeOutlined />, path: '/dashboard' },
  { key: 'purchase', label: '采购', icon: <ShoppingCartOutlined />, path: '/purchase/orders' },
  { key: 'sale', label: '销售', icon: <DollarOutlined />, path: '/sale/orders' },
  { key: 'inventory', label: '库存', icon: <DatabaseOutlined />, path: '/inventory/materials' },
  { key: 'profile', label: '我的', icon: <UserOutlined />, path: '/profile' },
];

export default function MobileTabBar() {
  const navigate = useNavigate();
  const location = useLocation();

  const activeKey = TABS.find((tab) => location.pathname.startsWith(tab.path))?.key || 'home';

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: 56,
        background: '#fff',
        borderTop: '1px solid #f0f0f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        zIndex: 1000,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {TABS.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <div
            key={tab.key}
            onClick={() => navigate(tab.path)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              cursor: 'pointer',
              padding: '4px 12px',
              color: isActive ? '#1677ff' : '#999',
              fontSize: 10,
              transition: 'color 0.2s',
              userSelect: 'none',
            }}
          >
            <span style={{ fontSize: 20, lineHeight: 1 }}>{tab.icon}</span>
            <span>{tab.label}</span>
          </div>
        );
      })}
    </div>
  );
}
