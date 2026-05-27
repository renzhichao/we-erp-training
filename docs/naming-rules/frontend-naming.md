# 前端页面与菜单命名规范

**版本**: 1.0
**更新日期**: 2026-05-27
**基于**: commit `e45dd97` Outlet 修复、commit `b8a1d21` 菜单路径修复

---

## 1. 总则

| 层级 | 命名风格 | 示例 |
|------|----------|------|
| 页面目录 | kebab-case | `pages/purchase/orders/` |
| 页面组件文件 | `index.tsx` | `pages/purchase/orders/index.tsx` |
| 子组件文件 | PascalCase.tsx | `components/OrderForm.tsx` |
| 路由 path | kebab-case | `/purchase/orders` |
| 菜单标题 | 中文 | `采购单管理` |
| 路由 meta.title | 中文 | `采购单管理` |
| 路由 meta.permission | 权限码 | `purchase:order:list` |

---

## 2. 路由定义

### 2.1 目录结构

路由文件: `apps/web/src/router/routes.tsx`

### 2.2 路由 path 格式

所有路由 path 使用 **kebab-case**，无前导斜杠（相对路径嵌套在父路由下）：

```
{module}                        # 一级: 采购管理
  └─ {resource}                 # 二级: 采购单管理
      └─ {sub-resource}         # 三级 (如有)
```

对于复合词资源名使用连字符：

```
report
  ├─ sales-detail
  ├─ monthly-sales
  ├─ stock-summary
  └─ cash-flow
```

### 2.3 父子路由结构

**关键规则**: 有 `children` 的路由，`element` 必须是 `<Outlet />`，不能用 `<Navigate />`。重定向放在 `index` 子路由中：

```tsx
// 正确
{
  path: 'purchase',
  element: <Outlet />,          // 父路由必须用 Outlet
  meta: { title: '采购管理' },
  children: [
    {
      index: true,              // index 子路由做重定向
      element: <Navigate to="/purchase/orders" replace />,
    },
    {
      path: 'orders',
      element: <PurchaseOrderListPage />,
      meta: { title: '采购单管理' },
    },
  ],
}

// 错误 (commit e45dd97 修复前)
{
  path: 'purchase',
  element: <Navigate to="/purchase/orders" replace />,  // 子路由无法渲染!
  children: [...]
}
```

**原因**: React Router 6 中，父路由的 element 是渲染子路由的容器。`<Outlet />` 才能渲染 children，`<Navigate />` 直接跳转走了。

### 2.4 完整路由模板

```tsx
{
  path: '{module}',
  element: <Outlet />,
  meta: { title: '{中文模块名}', icon: <SomeIcon /> },
  children: [
    {
      index: true,
      element: <Navigate to="/{module}/{default-resource}" replace />,
    },
    {
      path: '{resource}',
      element: <{PascalCase}Page />,
      meta: {
        title: '{中文资源名}',
        icon: <SomeIcon />,
        permission: '{module}:{resource}:list',
      },
    },
  ],
},
```

---

## 3. 菜单生成

### 3.1 自动生成规则

菜单从 `routes.tsx` 的 `routeConfig` 自动提取，通过 `extractMenuItems()` 函数：

- 标记 `meta.hideInMenu: true` 的路由不显示
- 标记 `meta.permission` 的菜单项受权限控制
- `super_admin` 角色跳过权限过滤

### 3.2 菜单路径拼接

`extractMenuItems` 生成菜单 key 时遵循以下路径拼接规则：

```typescript
const fullPath = route.path.startsWith('/')
  ? route.path
  : `${parentPath === '/' ? '' : parentPath}/${route.path}`;
```

**关键**: 根路由 `/` 作为 parentPath 时，必须去掉末尾的 `/` 再拼接，否则产生 `//purchase/orders`（双斜杠），React Router 会将其解析为相对路径。

生成的菜单 key 示例：

| 路由 | parentPath | fullPath |
|------|-----------|----------|
| `/` (根) | `''` | `/` |
| `purchase` (子) | `/` | `/purchase` |
| `orders` (孙) | `/purchase` | `/purchase/orders` |
| `sales-detail` (孙) | `/report` | `/report/sales-detail` |

### 3.3 菜单点击导航

`navigate(key)` 中 key 必须是绝对路径（以 `/` 开头）。Ant Design Menu 的 `onClick` 回调中：

- 一级菜单（有 children）点击时只展开/收起，不导航
- 二级菜单（叶子节点）点击时执行 `navigate(key)`

```typescript
const handleMenuClick = ({ key, keyPath }) => {
  const menuItem = allMenuItems.find(item => item.key === key);
  if (menuItem?.children && keyPath.length > 1) {
    return; // 一级菜单仅展开
  }
  navigate(key);
};
```

---

## 4. 页面组件命名

### 4.1 页面文件

```
pages/{module}/{resource}/index.tsx
```

示例:
- `pages/purchase/orders/index.tsx`
- `pages/inventory/materials/index.tsx`
- `pages/report/sales-detail/index.tsx`

### 4.2 子组件文件

```
pages/{module}/{resource}/components/{PascalCase}.tsx
```

示例:
- `pages/purchase/orders/components/OrderForm.tsx`
- `pages/sale/orders/components/SaleDetail.tsx`
- `pages/base/categories/components/CategoryForm.tsx`

### 4.3 共享组件

```
components/{PascalCase}/index.tsx
```

示例:
- `components/CategoryCascade/index.tsx`
- `components/MaterialSearchSelect/index.tsx`
- `components/ImageUpload/index.tsx`

---

## 5. API 调用

### 5.1 Service 文件

```
services/{module}.ts
```

或统一使用 `services/request.ts` 中的 axios 实例。

### 5.2 API 请求路径

前端调用 API 时的路径必须与后端 Controller 路径一致：

```typescript
// 前端
request.get('/purchase/orders', { params: dto });
request.post('/purchase/orders', createDto);
request.put(`/purchase/orders/${id}`, updateDto);
request.post(`/purchase/orders/${id}/confirm`);
```

### 5.3 状态管理

使用 Zustand store，文件位于 `stores/`:

```
stores/authStore.ts    # 认证状态 (token, user, permissions)
```

**禁止** 使用 `window.__auth_token` 等全局变量存储认证状态（commit `f5e2b19` 修复）。

---

## 6. 检查清单

新增页面/菜单时：

- [ ] 父路由 element 是 `<Outlet />`，不是 `<Navigate />`
- [ ] 父路由有 `index: true` 子路由做重定向
- [ ] 路由 path 使用 kebab-case，无前导 `/`
- [ ] meta.title 使用中文
- [ ] meta.permission 使用 `module:resource:action` 格式
- [ ] 页面文件放在正确的 `pages/{module}/{resource}/` 目录
- [ ] Menu key 生成后是绝对路径（以 `/` 开头），无双斜杠
- [ ] 权限码在后端 permission.seeds.ts 中已注册
