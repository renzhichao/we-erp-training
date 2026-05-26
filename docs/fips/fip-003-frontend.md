# FIP-003: 前端架构设计

> 珠宝行业 ERP 系统前端技术架构。基于 React 18 + TypeScript + Ant Design Pro。

## 1. 架构概览

### 1.1 技术栈

| 类别 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 框架 | React | 18.x | UI 渲染 |
| 语言 | TypeScript | 5.x | 类型安全 |
| 构建 | Vite | 5.x | 开发+打包 |
| UI 库 | Ant Design | 5.x | 基础组件 |
| 高级组件 | ProComponents | 2.x | 表单/表格/布局 |
| 服务端状态 | TanStack Query | 5.x | 数据获取+缓存 |
| 客户端状态 | Zustand | 4.x | 全局 UI 状态 |
| 路由 | React Router | 6.x | 页面导航 |
| HTTP | Axios | 1.x | API 调用 |
| Hooks | ahooks | 3.x | 通用 hooks |
| 日期 | dayjs | 1.x | 日期处理 |
| 图表 | @ant-design/charts | 2.x | 数据可视化 |

### 1.2 设计原则

- **类型安全**：全量 TypeScript，共享类型定义（前后端）
- **按需加载**：路由级 code splitting + 组件 lazy loading
- **配置驱动**：表格列、表单字段、搜索条件通过配置定义
- **移动优先**：核心流程（销售、入库、盘点）优先适配移动端
- **组件复用**：业务组件抽取，跨页面复用

## 2. 目录结构

```
apps/web/
├── public/
│   └── favicon.ico
├── src/
│   ├── components/                # 通用业务组件
│   │   ├── BarcodeScanner/        # 条码扫描
│   │   │   └── index.tsx
│   │   ├── MaterialSearchSelect/  # 饰品搜索选择器
│   │   │   └── index.tsx
│   │   ├── CategoryCascade/       # 分类级联选择
│   │   │   └── index.tsx
│   │   ├── ImageUpload/           # 图片上传
│   │   │   └── index.tsx
│   │   ├── PriceInput/            # 价格计算输入
│   │   │   └── index.tsx
│   │   ├── StatusTag/             # 状态标签
│   │   │   └── index.tsx
│   │   ├── FilePreview/           # 文件预览
│   │   │   └── index.tsx
│   │   └── PageContainer/         # 页面容器
│   │       └── index.tsx
│   │
│   ├── layouts/
│   │   ├── BasicLayout.tsx        # 主布局（侧边栏+头部+内容）
│   │   └── BlankLayout.tsx        # 空白布局（登录页）
│   │
│   ├── pages/
│   │   ├── login/
│   │   │   └── index.tsx
│   │   ├── dashboard/
│   │   │   └── index.tsx
│   │   ├── system/
│   │   │   ├── roles/             # 角色列表 + 表单弹窗
│   │   │   ├── permissions/       # 权限树
│   │   │   ├── users/             # 用户列表 + 表单弹窗
│   │   │   └── audit-logs/        # 审计日志
│   │   ├── base/
│   │   │   ├── categories/        # 分类管理（树+表单）
│   │   │   ├── styles/            # 款式列表+表单+导入导出
│   │   │   ├── vendors/           # 客商列表+表单
│   │   │   ├── configs/           # 配置管理（Tab页）
│   │   │   └── warehouses/        # 仓库管理
│   │   ├── purchase/
│   │   │   ├── orders/            # 采购单列表+表单+详情
│   │   │   └── inbound/           # 入库单列表+3步表单+详情
│   │   ├── sale/
│   │   │   └── orders/            # 销售列表+开单+详情
│   │   ├── inventory/
│   │   │   ├── materials/         # 库存列表+详情
│   │   │   └── checks/            # 盘点(Phase 2)
│   │   ├── finance/               # Phase 2
│   │   │   ├── charges/
│   │   │   ├── receivables/
│   │   │   ├── payables/
│   │   │   └── transactions/
│   │   └── report/                # Phase 2
│   │       ├── sales-detail/
│   │       ├── monthly-sales/
│   │       ├── sales-category/
│   │       ├── inventory-detail/
│   │       ├── stock-summary/
│   │       ├── flow-records/
│   │       ├── receivables/
│   │       └── cash-flow/
│   │
│   ├── services/                  # API 调用层
│   │   ├── request.ts             # Axios 实例 + 拦截器
│   │   ├── auth.service.ts
│   │   ├── role.service.ts
│   │   ├── permission.service.ts
│   │   ├── user.service.ts
│   │   ├── category.service.ts
│   │   ├── style.service.ts
│   │   ├── vendor.service.ts
│   │   ├── config.service.ts
│   │   ├── warehouse.service.ts
│   │   ├── purchase-order.service.ts
│   │   ├── inbound-order.service.ts
│   │   ├── material.service.ts
│   │   ├── sale.service.ts
│   │   ├── charge.service.ts
│   │   ├── receivable.service.ts
│   │   ├── payable.service.ts
│   │   ├── transaction.service.ts
│   │   ├── report.service.ts
│   │   └── file.service.ts
│   │
│   ├── stores/                    # Zustand 全局状态
│   │   ├── authStore.ts
│   │   └── uiStore.ts
│   │
│   ├── hooks/                     # 自定义 Hooks
│   │   ├── useAuth.ts
│   │   ├── useMaterials.ts
│   │   ├── usePurchaseOrders.ts
│   │   ├── useSales.ts
│   │   ├── useCategories.ts
│   │   ├── useVendors.ts
│   │   ├── usePermissions.ts
│   │   └── useExport.ts
│   │
│   ├── types/                     # TypeScript 类型
│   │   ├── auth.ts
│   │   ├── user.ts
│   │   ├── role.ts
│   │   ├── permission.ts
│   │   ├── category.ts
│   │   ├── style.ts
│   │   ├── vendor.ts
│   │   ├── material.ts
│   │   ├── purchase-order.ts
│   │   ├── inbound-order.ts
│   │   ├── sale.ts
│   │   ├── finance.ts
│   │   ├── report.ts
│   │   └── common.ts              # PageDTO, ApiResponse, etc.
│   │
│   ├── utils/
│   │   ├── format.ts              # 格式化（金额、重量、日期）
│   │   ├── validate.ts            # 前端校验规则
│   │   ├── export.ts              # 导出工具
│   │   └── constants.ts           # 业务常量
│   │
│   ├── constants/
│   │   ├── status.ts              # 状态枚举+映射
│   │   ├── permissions.ts         # 权限码常量
│   │   └── routes.ts              # 路由配置
│   │
│   ├── styles/
│   │   ├── global.css
│   │   ├── variables.css          # CSS 变量
│   │   └── theme.ts               # Ant Design 主题定制
│   │
│   ├── App.tsx
│   ├── router.tsx                 # 路由配置
│   └── main.tsx
│
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## 3. 路由设计

### 3.1 路由配置

```typescript
// router.tsx
import { lazy } from 'react';

const routes: RouteObject[] = [
  {
    path: '/login',
    element: <BlankLayout><Login /></BlankLayout>,
  },
  {
    path: '/',
    element: <AuthGuard><BasicLayout /></AuthGuard>,
    children: [
      { index: true, redirect: '/dashboard' },
      { path: 'dashboard', element: lazy(() => import('@/pages/dashboard')), permission: 'dashboard:view' },

      // 系统管理
      { path: 'system/roles', element: lazy(() => import('@/pages/system/roles')), permission: 'role:view' },
      { path: 'system/permissions', element: lazy(() => import('@/pages/system/permissions')), permission: 'permission:view' },
      { path: 'system/users', element: lazy(() => import('@/pages/system/users')), permission: 'user:view' },
      { path: 'system/audit-logs', element: lazy(() => import('@/pages/system/audit-logs')), permission: 'audit-log:view' },

      // 基础设置
      { path: 'base/categories', element: lazy(() => import('@/pages/base/categories')), permission: 'category:view' },
      { path: 'base/styles', element: lazy(() => import('@/pages/base/styles')), permission: 'style:view' },
      { path: 'base/vendors', element: lazy(() => import('@/pages/base/vendors')), permission: 'vendor:view' },
      { path: 'base/configs', element: lazy(() => import('@/pages/base/configs')), permission: 'config:view' },
      { path: 'base/warehouses', element: lazy(() => import('@/pages/base/warehouses')), permission: 'warehouse:view' },

      // 采购管理
      { path: 'purchase/orders', element: lazy(() => import('@/pages/purchase/orders')), permission: 'purchase-order:view' },
      { path: 'purchase/orders/create', element: lazy(() => import('@/pages/purchase/orders/Form')), permission: 'purchase-order:create' },
      { path: 'purchase/orders/:id', element: lazy(() => import('@/pages/purchase/orders/Detail')), permission: 'purchase-order:view' },
      { path: 'purchase/inbound', element: lazy(() => import('@/pages/purchase/inbound')), permission: 'inbound-order:view' },
      { path: 'purchase/inbound/create', element: lazy(() => import('@/pages/purchase/inbound/Form')), permission: 'inbound-order:create' },
      { path: 'purchase/inbound/:id', element: lazy(() => import('@/pages/purchase/inbound/Detail')), permission: 'inbound-order:view' },

      // 销售管理
      { path: 'sale/orders', element: lazy(() => import('@/pages/sale/orders')), permission: 'sale:view' },
      { path: 'sale/orders/create', element: lazy(() => import('@/pages/sale/orders/Form')), permission: 'sale:create' },
      { path: 'sale/orders/:id', element: lazy(() => import('@/pages/sale/orders/Detail')), permission: 'sale:view' },

      // 库存管理
      { path: 'inventory/materials', element: lazy(() => import('@/pages/inventory/materials')), permission: 'material:view' },
      { path: 'inventory/materials/:id', element: lazy(() => import('@/pages/inventory/materials/Detail')), permission: 'material:view' },
      { path: 'inventory/checks', element: lazy(() => import('@/pages/inventory/checks')), permission: 'stock-check:view' },

      // 财务管理 (Phase 2)
      { path: 'finance/charges', element: lazy(() => import('@/pages/finance/charges')), permission: 'charge:view' },
      { path: 'finance/receivables', element: lazy(() => import('@/pages/finance/receivables')), permission: 'receivable:view' },
      { path: 'finance/payables', element: lazy(() => import('@/pages/finance/payables')), permission: 'payable:view' },
      { path: 'finance/transactions', element: lazy(() => import('@/pages/finance/transactions')), permission: 'transaction:view' },

      // 报表 (Phase 2)
      { path: 'reports/sales-detail', element: lazy(() => import('@/pages/report/sales-detail')), permission: 'report:sales-detail' },
      { path: 'reports/monthly-sales', element: lazy(() => import('@/pages/report/monthly-sales')), permission: 'report:monthly-sales' },
      { path: 'reports/sales-category', element: lazy(() => import('@/pages/report/sales-category')), permission: 'report:sales-category' },
      { path: 'reports/inventory-detail', element: lazy(() => import('@/pages/report/inventory-detail')), permission: 'report:inventory-detail' },
      { path: 'reports/stock-summary', element: lazy(() => import('@/pages/report/stock-summary')), permission: 'report:stock-summary' },
      { path: 'reports/flow-records', element: lazy(() => import('@/pages/report/flow-records')), permission: 'report:flow-records' },
      { path: 'reports/receivables', element: lazy(() => import('@/pages/report/receivables')), permission: 'report:receivables' },
      { path: 'reports/cash-flow', element: lazy(() => import('@/pages/report/cash-flow')), permission: 'report:cash-flow' },
    ],
  },
];
```

### 3.2 路由守卫

```typescript
// components/AuthGuard
function AuthGuard({ children }) {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" />;
  return children;
}

// PermissionGuard in BasicLayout
function checkPermission(route, userPermissions) {
  if (!route.permission) return true;
  return userPermissions.includes(route.permission);
}
```

### 3.3 侧边栏菜单

```typescript
// constants/routes.ts - 菜单配置（与路由对应）
const menuConfig = [
  { key: 'dashboard', label: '工作台', icon: 'DashboardOutlined', path: '/dashboard' },
  {
    key: 'system', label: '系统管理', icon: 'SettingOutlined',
    children: [
      { key: 'role', label: '角色管理', path: '/system/roles', permission: 'role:view' },
      { key: 'permission', label: '权限管理', path: '/system/permissions', permission: 'permission:view' },
      { key: 'user', label: '用户管理', path: '/system/users', permission: 'user:view' },
      { key: 'audit-log', label: '审计日志', path: '/system/audit-logs', permission: 'audit-log:view' },
    ],
  },
  {
    key: 'base', label: '基础设置', icon: 'DatabaseOutlined',
    children: [
      { key: 'category', label: '分类管理', path: '/base/categories', permission: 'category:view' },
      { key: 'style', label: '款式管理', path: '/base/styles', permission: 'style:view' },
      { key: 'vendor', label: '客商管理', path: '/base/vendors', permission: 'vendor:view' },
      { key: 'config', label: '配置管理', path: '/base/configs', permission: 'config:view' },
      { key: 'warehouse', label: '仓库管理', path: '/base/warehouses', permission: 'warehouse:view' },
    ],
  },
  {
    key: 'purchase', label: '采购管理', icon: 'ShoppingCartOutlined',
    children: [
      { key: 'purchase-order', label: '采购单', path: '/purchase/orders', permission: 'purchase-order:view' },
      { key: 'inbound-order', label: '入库单', path: '/purchase/inbound', permission: 'inbound-order:view' },
    ],
  },
  { key: 'sale', label: '销售管理', icon: 'ShoppingOutlined', path: '/sale/orders', permission: 'sale:view' },
  {
    key: 'inventory', label: '库存管理', icon: 'InboxOutlined',
    children: [
      { key: 'material', label: '库存维护', path: '/inventory/materials', permission: 'material:view' },
      { key: 'stock-check', label: '盘点管理', path: '/inventory/checks', permission: 'stock-check:view' },
    ],
  },
  // Phase 2
  {
    key: 'finance', label: '财务管理', icon: 'AccountBookOutlined',
    children: [
      { key: 'charge', label: '费用管理', path: '/finance/charges', permission: 'charge:view' },
      { key: 'receivable', label: '应收管理', path: '/finance/receivables', permission: 'receivable:view' },
      { key: 'payable', label: '应付管理', path: '/finance/payables', permission: 'payable:view' },
      { key: 'transaction', label: '收付流水', path: '/finance/transactions', permission: 'transaction:view' },
    ],
  },
  {
    key: 'report', label: '统计报表', icon: 'BarChartOutlined',
    children: [
      { key: 'sales-detail', label: '销售明细', path: '/reports/sales-detail', permission: 'report:sales-detail' },
      { key: 'monthly-sales', label: '月度统计', path: '/reports/monthly-sales', permission: 'report:monthly-sales' },
      // ...
    ],
  },
];
```

## 4. 状态管理

### 4.1 Auth Store (Zustand)

```typescript
// stores/authStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  user: UserInfo | null;
  isAuthenticated: boolean;
  permissions: string[];
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setAccessToken: (token: string) => void;
  setPermissions: (permissions: string[]) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      permissions: [],

      login: async (username, password) => {
        const res = await authService.login({ username, password });
        set({
          accessToken: res.data.accessToken,
          user: res.data.userInfo,
          isAuthenticated: true,
        });
        // 加载权限
        const profile = await authService.getProfile();
        set({ permissions: profile.data.permissions });
      },

      logout: async () => {
        await authService.logout();
        set({
          accessToken: null,
          user: null,
          isAuthenticated: false,
          permissions: [],
        });
      },

      setAccessToken: (token) => set({ accessToken: token }),
      setPermissions: (permissions) => set({ permissions }),
    }),
    { name: 'auth-storage', partialize: (s) => ({ accessToken: s.accessToken }) }
  )
);
```

### 4.2 UI Store (Zustand)

```typescript
// stores/uiStore.ts
interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
}));
```

### 4.3 TanStack Query 模式

```typescript
// hooks/useMaterials.ts
export function useMaterials(filters: MaterialFilters) {
  return useQuery({
    queryKey: ['materials', filters],
    queryFn: () => materialService.getList(filters),
    staleTime: 5 * 60 * 1000,  // 5分钟
  });
}

export function useMaterial(id: string) {
  return useQuery({
    queryKey: ['materials', id],
    queryFn: () => materialService.getDetail(id),
    enabled: !!id,
  });
}

export function useMaterialSearch(query: string) {
  return useQuery({
    queryKey: ['materials', 'search', query],
    queryFn: () => materialService.search(query),
    enabled: query.length > 0,
    staleTime: 30 * 1000,  // 30秒
  });
}

// hooks/useSales.ts
export function useCreateSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saleService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['materials'] });  // 库存已变
    },
  });
}

export function useConfirmSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => saleService.confirm(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['materials'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
```

### 4.4 缓存策略

| 数据类型 | staleTime | gcTime | 场景 |
|----------|-----------|--------|------|
| 配置 | 30min | 60min | 分类、配置项 |
| 基础列表 | 5min | 10min | 款式、客商 |
| 业务列表 | 2min | 5min | 采购单、销售单 |
| 搜索结果 | 30s | 2min | 饰品搜索 |
| Dashboard | 1min | 5min | KPI 数据 |

## 5. Services 层

### 5.1 Axios 实例

```typescript
// services/request.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
});

// 请求拦截：注入 Token
request.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// 响应拦截：Token 过期自动刷新
let isRefreshing = false;
let pendingRequests: Array<(token: string) => void> = [];

request.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          pendingRequests.push((token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(request(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post('/api/v1/auth/refresh', null, {
          withCredentials: true,
        });
        const { accessToken } = res.data.data;
        useAuthStore.getState().setAccessToken(accessToken);

        pendingRequests.forEach((cb) => cb(accessToken));
        pendingRequests = [];

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return request(originalRequest);
      } catch {
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
```

### 5.2 Service 示例

```typescript
// services/material.service.ts
import request from './request';
import type { Material, MaterialFilters, MaterialDetail } from '@/types/material';
import type { PageResult, ApiResponse } from '@/types/common';

export const materialService = {
  getList: (filters: MaterialFilters) =>
    request.get<any, ApiResponse<PageResult<Material>>>('/materials', { params: filters }),

  getDetail: (id: string) =>
    request.get<any, ApiResponse<MaterialDetail>>(`/materials/${id}`),

  search: (query: string) =>
    request.get<any, ApiResponse<Material[]>>('/materials/search', { params: { q: query } }),

  update: (id: string, data: Partial<Material>) =>
    request.put<any, ApiResponse<Material>>(`/materials/${id}`, data),

  batchUpdate: (materialIds: string[], action: string, data: any) =>
    request.patch<any, ApiResponse<void>>('/materials/batch', { materialIds, action, data }),

  getTrace: (id: string) =>
    request.get<any, ApiResponse<any[]>>(`/materials/${id}/trace`),
};
```

## 6. 核心组件

### 6.1 BarcodeScanner

```typescript
// components/BarcodeScanner/index.tsx
interface Props {
  onScan: (barcode: string) => void;
  placeholder?: string;
}

export function BarcodeScanner({ onScan, placeholder = '扫码或输入条码' }: Props) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);

  // Desktop: USB扫码枪模拟键盘输入，以回车结束
  useEffect(() => {
    if (isMobile) return;
    let buffer = '';
    let timer: NodeJS.Timeout;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && buffer) {
        onScan(buffer);
        buffer = '';
        return;
      }
      if (e.key.length === 1) {
        buffer += e.key;
        clearTimeout(timer);
        timer = setTimeout(() => { buffer = ''; }, 100);  // 100ms内无输入则清空
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [onScan, isMobile]);

  // Mobile: 手动输入 + 摄像头扫码
  const handleCameraScan = async () => {
    // 使用 html5-qrcode 库
    const { Html5Qrcode } = await import('html5-qrcode');
    // ... 打开摄像头扫码
  };

  return (
    <Space>
      <Input
        ref={inputRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onPressEnter={() => { if (input) { onScan(input); setInput(''); } }}
        placeholder={placeholder}
        style={{ width: 300 }}
        prefix={<ScanOutlined />}
      />
      {isMobile && (
        <Button icon={<CameraOutlined />} onClick={handleCameraScan}>扫码</Button>
      )}
    </Space>
  );
}
```

### 6.2 MaterialSearchSelect

```typescript
// components/MaterialSearchSelect/index.tsx
interface Props {
  onSelect: (material: MaterialBrief) => void;
  filterStatus?: string[];  // 默认 ['IN_STOCK']
}

export function MaterialSearchSelect({ onSelect, filterStatus }: Props) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data } = useMaterialSearch(debouncedSearch);

  const options = (data?.data || [])
    .filter((m) => !filterStatus || filterStatus.includes(m.status))
    .map((m) => ({
      value: m.id,
      label: (
        <Space>
          <span>{m.materCode}</span>
          <span>{m.materName}</span>
          <StatusTag status={m.status} type="material" />
          <span>¥{m.sellingPrice}</span>
        </Space>
      ),
      material: m,
    }));

  return (
    <Select
      showSearch
      filterOption={false}
      onSearch={setSearch}
      onSelect={(_, option) => onSelect(option.material)}
      options={options}
      placeholder="输入条码/编码/名称搜索"
      style={{ width: '100%' }}
    />
  );
}
```

### 6.3 CategoryCascade

```typescript
// components/CategoryCascade/index.tsx
interface Props {
  value?: [string?, string?];
  onChange?: (value: [string?, string?]) => void;
}

export function CategoryCascade({ value, onChange }: Props) {
  const { data } = useCategories();  // TanStack Query, staleTime 30min

  const treeData = (data?.data || []).map((cate) => ({
    value: cate.id,
    label: cate.cateName,
    children: (cate.children || []).map((sub) => ({
      value: sub.id,
      label: sub.cateName,
    })),
  }));

  return (
    <Cascader
      options={treeData}
      value={value}
      onChange={(v) => onChange?.(v as [string?, string?])}
      placeholder="选择分类"
      changeOnSelect
    />
  );
}
```

### 6.4 PriceInput

```typescript
// components/PriceInput/index.tsx
interface Props {
  sellingPrice: number;
  discount: number;
  onDiscountChange: (discount: number) => void;
}

export function PriceInput({ sellingPrice, discount, onDiscountChange }: Props) {
  const minDiscount = useConfig('SALE', 'MIN_DISCOUNT');  // 从缓存获取
  const actualPrice = sellingPrice * discount / 100;

  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Form.Item label="售价">
        <InputNumber value={sellingPrice} disabled style={{ width: '100%' }} addonAfter="元" />
      </Form.Item>
      <Form.Item label="折扣">
        <InputNumber
          value={discount}
          onChange={onDiscountChange}
          min={Number(minDiscount) || 70}
          max={100}
          style={{ width: '100%' }}
          addonAfter="%"
        />
      </Form.Item>
      <div style={{ color: '#f50', fontWeight: 'bold' }}>
        实收：¥{actualPrice.toFixed(2)}
      </div>
    </Space>
  );
}
```

### 6.5 StatusTag

```typescript
// components/StatusTag/index.tsx
const MATERIAL_STATUS = {
  IN_STOCK:   { color: 'green',  text: '在库' },
  SOLD:       { color: 'red',    text: '已售' },
  LENT:       { color: 'orange', text: '借出' },
  DISPOSED:   { color: 'default',text: '已处置' },
  MODIFYING:  { color: 'blue',   text: '改款中' },
  RETURNED:   { color: 'purple', text: '已退货' },
};

const ORDER_STATUS = {
  DRAFT:     { color: 'default',  text: '草稿' },
  CONFIRMED: { color: 'green',    text: '已确认' },
  CANCELLED: { color: 'red',      text: '已取消' },
  CLOSED:    { color: 'gray',     text: '已关闭' },
};

const STATUS_MAPS = {
  material: MATERIAL_STATUS,
  order: ORDER_STATUS,
  // ...
};

interface Props {
  status: string;
  type: keyof typeof STATUS_MAPS;
}

export function StatusTag({ status, type }: Props) {
  const map = STATUS_MAPS[type][status] || { color: 'default', text: status };
  return <Tag color={map.color}>{map.text}</Tag>;
}
```

## 7. 页面设计规范

### 7.1 列表页标准模式

```typescript
// 标准 ProTable 列表页模式
export default function StyleList() {
  const [createModal, setCreateModal] = useState(false);

  const columns: ProColumns[] = [
    { title: '款式号', dataIndex: 'styleNo', width: 120 },
    { title: '款式名称', dataIndex: 'styleName', width: 200 },
    { title: '大类', dataIndex: 'bigCateName', width: 100 },
    { title: '小类', dataIndex: 'smallCateName', width: 100 },
    { title: '系列', dataIndex: 'series', width: 120 },
    { title: '金属纯度', dataIndex: 'metalPurity', width: 100 },
    { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', width: 180, sorter: true },
    {
      title: '操作', valueType: 'option', width: 120,
      render: (_, record) => [
        <a key="edit" onClick={() => edit(record)}>编辑</a>,
        <a key="delete" onClick={() => remove(record)}>删除</a>,
      ],
    },
  ];

  return (
    <PageContainer>
      <ProTable
        columns={columns}
        request={async (params) => {
          const res = await styleService.getList(params);
          return { data: res.data.list, total: res.data.pagination.total };
        }}
        rowKey="id"
        search={{ collapsible: true }}  // >3字段可折叠
        toolBarRender={() => [
          <Button key="create" type="primary" onClick={() => setCreateModal(true)}>新增款式</Button>,
          <Button key="import" onClick={handleImport}>导入</Button>,
          <Button key="export" onClick={handleExport}>导出</Button>,
        ]}
        pagination={{ defaultPageSize: 20 }}
      />
      <StyleFormModal visible={createModal} onClose={() => setCreateModal(false)} />
    </PageContainer>
  );
}
```

### 7.2 表单页策略

| 字段数 | 布局 | 组件 | 示例 |
|--------|------|------|------|
| ≤6 | 单列 | `ProForm` | 仓库管理、配置管理 |
| 7-15 | 分组卡片 | `ProForm.Group` | 采购单、款式管理 |
| >15 | 多步骤 | `StepsForm` | 入库单(32字段→3步) |

### 7.3 入库单3步表单

```typescript
// pages/purchase/inbound/Form.tsx
export default function InboundOrderForm() {
  return (
    <PageContainer>
      <StepsForm
        onFinish={async (values) => {
          await inboundOrderService.create(values);
          message.success('入库单创建成功');
        }}
      >
        {/* Step 1: 基本信息 */}
        <StepsForm.StepForm name="base" title="基本信息">
          <ProFormSelect name="purchaseOrderId" label="关联采购单" />
          <ProFormSelect name="vendorId" label="供应商" rules={[{ required: true }]} />
          <ProFormSelect name="warehouseId" label="仓库" rules={[{ required: true }]} />
          <ProFormDatePicker name="inboundDate" label="入库日期" rules={[{ required: true }]} />
          <ProFormTextArea name="remarks" label="备注" />
        </StepsForm.StepForm>

        {/* Step 2: 饰品明细（扫码添加） */}
        <StepsForm.StepForm name="items" title="饰品明细">
          <BarcodeScanner onScan={handleScanAdd} />
          <Table
            columns={itemColumns}
            dataSource={items}
            rowKey="id"
            footer={() => (
              <Button type="dashed" onClick={handleManualAdd}>手动添加</Button>
            )}
          />
        </StepsForm.StepForm>

        {/* Step 3: 确认提交 */}
        <StepsForm.StepForm name="confirm" title="确认提交">
          <Descriptions>
            <Descriptions.Item label="供应商">{vendorName}</Descriptions.Item>
            <Descriptions.Item label="仓库">{warehouseName}</Descriptions.Item>
            <Descriptions.Item label="数量合计">{totalQuantity}</Descriptions.Item>
            <Descriptions.Item label="金额合计">¥{totalAmount}</Descriptions.Item>
          </Descriptions>
          <Table columns={previewColumns} dataSource={items} pagination={false} />
        </StepsForm.StepForm>
      </StepsForm>
    </PageContainer>
  );
}
```

### 7.4 销售开单页面

```typescript
// pages/sale/orders/Form.tsx
export default function SaleForm() {
  const [items, setItems] = useState<SaleItem[]>([]);
  const [vendorId, setVendorId] = useState<string>();

  const handleScan = (barcode: string) => {
    // 扫码添加饰品
    const material = await materialService.search(barcode);
    if (material.data[0]?.status !== 'IN_STOCK') {
      message.warning('该饰品不在库');
      return;
    }
    setItems((prev) => [...prev, { materialId: material.data[0].id, discount: 100, ...material.data[0] }]);
  };

  const { data: priceResult } = useCalculatePrice(items);

  return (
    <PageContainer>
      <Card title="客户信息">
        <ProFormSelect name="vendorId" label="客户" />
      </Card>

      <Card title="添加饰品" style={{ marginTop: 16 }}>
        <BarcodeScanner onScan={handleScan} />
        <MaterialSearchSelect onSelect={handleSelectMaterial} />
        <Table columns={saleItemColumns} dataSource={items} />
      </Card>

      <Card title="金额汇总" style={{ marginTop: 16 }}>
        <Statistic title="总金额" value={priceResult?.totalAmount} prefix="¥" />
        <Statistic title="实收金额" value={priceResult?.actualAmount} prefix="¥" valueStyle={{ color: '#f50' }} />
        <Statistic title="优惠金额" value={priceResult?.discountAmount} prefix="¥" />
        <Statistic title="积分" value={priceResult?.points} />
      </Card>

      <Card title="支付" style={{ marginTop: 16 }}>
        <ProFormSelect name="paymentMethod" label="支付方式" />
        <ProFormDigit name="amount" label="支付金额" />
      </Card>

      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <Button type="primary" size="large" onClick={handleSubmit}>
          确认开单
        </Button>
      </div>
    </PageContainer>
  );
}
```

### 7.5 Dashboard 页面

```typescript
// pages/dashboard/index.tsx
export default function Dashboard() {
  const { data } = useDashboard();

  return (
    <PageContainer>
      {/* KPI 卡片 */}
      <Row gutter={16}>
        <Col span={6}>
          <StatisticCard title="今日销售" value={data?.kpis.todaySales.amount} prefix="¥" />
        </Col>
        <Col span={6}>
          <StatisticCard title="月度销售" value={data?.kpis.monthlySales.amount} prefix="¥"
            suffix={<Progress percent={data?.kpis.monthlySales.progress} size="small" />} />
        </Col>
        <Col span={6}>
          <StatisticCard title="库存量" value={data?.kpis.inventoryCount} />
        </Col>
        <Col span={6}>
          <StatisticCard title="应收余额" value={data?.kpis.receivablesBalance} prefix="¥" />
        </Col>
      </Row>

      {/* 图表 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={16}>
          <Card title="销售趋势（30天）">
            <DualAxes data={data?.salesTrend} /> {/* 双轴图: 金额+利润率 */}
          </Card>
        </Col>
        <Col span={8}>
          <Card title="库存分布">
            <Pie data={data?.categoryDistribution} />
          </Card>
        </Col>
      </Row>

      {/* 排行 + 预警 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={12}>
          <Card title="Top 5 热销饰品">
            <Table size="small" dataSource={data?.topProducts} pagination={false} />
          </Card>
        </Col>
        <Col span={12}>
          <Card title="预警提醒">
            <List dataSource={data?.alerts} renderItem={(item) => (
              <List.Item><Badge status="warning" />{item.message}</List.Item>
            )} />
          </Card>
        </Col>
      </Row>
    </PageContainer>
  );
}
```

## 8. 各模块页面清单

### Phase 1 页面

| 模块 | 页面 | 权限码 | 核心组件 |
|------|------|--------|----------|
| 登录 | Login | public | ProForm |
| 看板 | Dashboard | dashboard:view | StatisticCard + Charts |
| 角色 | RoleList | role:view | ProTable + ModalForm |
| 权限 | PermissionTree | permission:view | Tree + ModalForm |
| 用户 | UserList | user:view | ProTable + ModalForm |
| 审计日志 | AuditLogList | audit-log:view | ProTable(只读) |
| 分类 | CategoryManage | category:view | Tree(拖拽) + Form |
| 款式 | StyleList | style:view | ProTable + ModalForm + ImportExport |
| 客商 | VendorList | vendor:view | ProTable + DrawerForm(22字段) |
| 配置 | ConfigPage | config:view | Tabs + Form |
| 仓库 | WarehouseList | warehouse:view | ProTable + ModalForm |
| 采购单 | POList / POForm / PODetail | purchase-order:* | ProTable / ProForm / DescriptionList |
| 入库单 | IOList / IOForm / IODetail | inbound-order:* | ProTable / StepsForm(3步) / DescriptionList |
| 销售 | SaleList / SaleForm / SaleDetail | sale:* | ProTable / BarcodeScanner+PriceInput / Tabs |
| 库存 | MaterialList / MaterialDetail | material:* | ProTable(24列) / DescriptionList+Timeline |

### Phase 2 页面

| 模块 | 页面 | 权限码 |
|------|------|--------|
| 费用 | ChargeList / ChargeForm | charge:* |
| 应收 | ReceivableList | receivable:view |
| 应付 | PayableList | payable:view |
| 流水 | TransactionList | transaction:view |
| 盘点 | StockCheckList / StockCheckForm | stock-check:* |
| 借出 | LendOrderList / LendOrderForm | lend-order:* |
| 改款 | ModifyOrderList | modify-order:* |
| 处置 | DisposeOrderList | dispose-order:* |
| 报表 | 8个报表页面 | report:* |

## 9. 移动端适配

### 9.1 响应式断点

```css
/* styles/variables.css */
:root {
  --breakpoint-mobile: 768px;
  --breakpoint-tablet: 992px;
  --breakpoint-desktop: 1200px;
}

@media (max-width: 768px) {
  .ant-layout-sider { display: none; }           /* 隐藏侧边栏 */
  .mobile-tab-bar { display: flex; }              /* 显示底部导航 */
  .ant-table { font-size: 12px; }                 /* 缩小字号 */
  .ant-form-item { margin-bottom: 12px; }
}
```

### 9.2 移动端优化

| 功能 | 桌面端 | 移动端 |
|------|--------|--------|
| 导航 | 侧边栏 | 底部 TabBar (5项) |
| 扫码 | USB 扫码枪 | 摄像头扫码 |
| 销售 | 一页表单 | 底部 Tab 步骤(扫码→客户→确认→支付) |
| 入库 | 3步表单 | 每步全屏页面 |
| 列表 | 完整表格 | 卡片列表 |
| 审批 | 列表+按钮 | 卡片+滑动操作 |

### 9.3 移动端底部导航

```typescript
const mobileTabs = [
  { key: 'home', icon: 'HomeOutlined', label: '首页', path: '/dashboard' },
  { key: 'scan', icon: 'ScanOutlined', label: '扫码', action: openScanner },
  { key: 'sale', icon: 'ShoppingOutlined', label: '开单', path: '/sale/orders/create' },
  { key: 'inventory', icon: 'InboxOutlined', label: '库存', path: '/inventory/materials' },
  { key: 'mine', icon: 'UserOutlined', label: '我的', path: '/profile' },
];
```

## 10. 性能优化

### 10.1 Vite 配置

```typescript
// vite.config.ts
export default defineConfig({
  resolve: { alias: { '@': '/src' } },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          antd: ['antd', '@ant-design/pro-components'],
          vendor: ['axios', 'zustand', '@tanstack/react-query', 'dayjs'],
        },
      },
    },
  },
});
```

### 10.2 优化策略

| 策略 | 实现 | 效果 |
|------|------|------|
| 路由级 code splitting | `React.lazy()` + `Suspense` | 首屏只加载当前页面 |
| 第三方库分包 | Vite `manualChunks` | 利用浏览器缓存 |
| TanStack Query 缓存 | 按数据类型设置 staleTime | 减少重复请求 |
| 虚拟滚动 | `react-window` (>100行) | 大列表性能 |
| 图片懒加载 | `loading="lazy"` + WebP | 减少带宽 |
| 搜索防抖 | `useDebounce` 300ms | 减少搜索请求 |
| Ant Design 按需导入 | Vite 自动 tree-shaking | 减小包体积 |
