import {
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Dropdown, Avatar, Breadcrumb, theme, Drawer } from 'antd';
import { useMemo, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import MobileTabBar from '../components/MobileTabBar';
import { useDeviceDetect } from '../hooks/useDeviceDetect';
import routeConfig from '../router/routes';
import { useAuthStore } from '../stores/authStore';
import type { RouteConfig } from '../router/routes';
import '../styles/responsive.css';

const { Header, Sider, Content, Footer } = Layout;

interface MenuItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  children?: MenuItem[];
  permission?: string;
}

function extractMenuItems(routeList: RouteConfig[], parentPath = ''): MenuItem[] {
  const items: MenuItem[] = [];

  for (const route of routeList) {
    if (route.meta?.hideInMenu) continue;
    if (!route.path || route.path === '*') continue;

    const fullPath = route.path.startsWith('/')
      ? route.path
      : parentPath
        ? `${parentPath}/${route.path}`
        : `/${route.path}`;

    if (route.children && route.children.some((c) => !c.meta?.hideInMenu)) {
      const childItems = extractMenuItems(route.children, fullPath);
      if (childItems.length > 0) {
        items.push({
          key: fullPath,
          label: route.meta?.title || '',
          icon: route.meta?.icon,
          children: childItems,
        });
      }
    } else {
      items.push({
        key: fullPath,
        label: route.meta?.title || route.path || '',
        icon: route.meta?.icon,
        permission: route.meta?.permission,
      });
    }
  }

  return items;
}

function filterMenuByPermission(items: MenuItem[], userPermissions: string[]): MenuItem[] {
  return items
    .filter((item) => {
      if (item.permission) return userPermissions.includes(item.permission);
      return true;
    })
    .map((item) => ({
      ...item,
      children: item.children
        ? filterMenuByPermission(item.children, userPermissions)
        : undefined,
    }));
}

function findBreadcrumb(
  items: MenuItem[],
  key: string,
  parents: { key: string; label: string }[] = [],
): { key: string; label: string }[] | null {
  for (const item of items) {
    if (item.key === key) {
      return [...parents, { key: item.key, label: item.label }];
    }
    if (item.children) {
      const result = findBreadcrumb(item.children, key, [
        ...parents,
        { key: item.key, label: item.label },
      ]);
      if (result) return result;
    }
  }
  return null;
}

export default function BasicLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, permissions } = useAuthStore();
  const { isMobile, isTablet } = useDeviceDetect();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const allMenuItems = useMemo(() => extractMenuItems(routeConfig), []);

  const isSuperAdmin = user?.roles?.some((r: { code: string }) => r.code === 'super_admin');

  const menuItems = useMemo(
    () => isSuperAdmin ? allMenuItems : filterMenuByPermission(allMenuItems, permissions),
    [allMenuItems, permissions, isSuperAdmin],
  );

  const currentPath = location.pathname === '/' ? '/dashboard' : location.pathname;

  const defaultOpenKeys = useMemo(() => {
    const parts = currentPath.split('/').filter(Boolean);
    if (parts.length <= 1) return [];
    return parts.slice(0, -1).map((_, i) => '/' + parts.slice(0, i + 1).join('/'));
  }, [currentPath]);

  const breadcrumbItems = useMemo(
    () => findBreadcrumb(allMenuItems, currentPath) || [],
    [allMenuItems, currentPath],
  );

  const handleMenuClick = ({ key, keyPath }: { key: string; keyPath: string[] }) => {
    // Don't navigate if this is a parent menu item (has children and keyPath has more than 1 item)
    const menuItem = allMenuItems.find(item => item.key === key);
    if (menuItem?.children && keyPath.length > 1) {
      return; // Let the menu expand/collapse instead of navigating
    }
    navigate(key);
    if (isMobile) {
      setMobileMenuOpen(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const userMenuItems = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const sideMenu = (
    <>
      <div
        style={{
          height: 32,
          margin: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span
          style={{
            color: '#fff',
            fontSize: collapsed ? 16 : 18,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          {collapsed ? 'WE' : 'WE-ERP'}
        </span>
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[currentPath]}
        defaultOpenKeys={defaultOpenKeys}
        items={menuItems as any}
        onClick={handleMenuClick}
      />
    </>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isMobile && (
        <Sider trigger={null} collapsible collapsed={collapsed || isTablet} theme="dark">
          {sideMenu}
        </Sider>
      )}

      <Layout style={{ paddingBottom: isMobile ? 56 : 0 }}>
        <Header
          style={{
            padding: isMobile ? '0 12px' : '0 24px',
            background: colorBgContainer,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontSize: 18,
              cursor: 'pointer',
            }}
            onClick={() => {
              if (isMobile) {
                setMobileMenuOpen(true);
              } else {
                setCollapsed(!collapsed);
              }
            }}
          >
            {isMobile ? <MenuUnfoldOutlined /> : (collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />)}
          </div>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
              }}
            >
              <Avatar icon={<UserOutlined />} />
              {!isMobile && <span>{user?.realName || user?.username || '用户'}</span>}
            </div>
          </Dropdown>
        </Header>

        {!isMobile && breadcrumbItems.length > 0 && (
          <div style={{ padding: '12px 24px 0' }}>
            <Breadcrumb
              items={breadcrumbItems.map((item) => ({ title: item.label }))}
            />
          </div>
        )}

        <Content
          className="responsive-content"
          style={{
            margin: isMobile ? 12 : 24,
            padding: isMobile ? 12 : 24,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            minHeight: 280,
          }}
        >
          <Outlet />
        </Content>

        <Footer style={{ textAlign: 'center' }}>
          WE-ERP ©{new Date().getFullYear()} Jewelry Industry ERP System
        </Footer>
      </Layout>

      {isMobile && <MobileTabBar />}

      {isMobile && (
        <Drawer
          title="导航菜单"
          placement="left"
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          width={280}
          styles={{ body: { padding: 0 } }}
        >
          {sideMenu}
        </Drawer>
      )}
    </Layout>
  );
}
