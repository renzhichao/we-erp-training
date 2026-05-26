import { Card, Alert, Space, Button } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DashboardOverview } from '@/services/dashboard.service';

interface AlertListProps {
  data: DashboardOverview['alerts'];
}

interface FlatAlert {
  id: string;
  type: 'low_stock' | 'overdue';
  message: string;
  link?: string;
}

function flattenAlerts(data: DashboardOverview['alerts']): FlatAlert[] {
  const alerts: FlatAlert[] = [];

  for (const item of data.lowStock) {
    alerts.push({
      id: item.id,
      type: 'low_stock',
      message: `库存不足: ${item.name || item.materialCode} — 仅剩 ${item.quantity} 件 (${item.warehouse})`,
      link: '/inventory/materials',
    });
  }

  for (const item of data.overdueLent) {
    alerts.push({
      id: item.id,
      type: 'overdue',
      message: `借出逾期: ${item.name || item.materialCode} — 已借出 ${item.lentDays} 天 (${item.warehouse})`,
      link: '/outbound/lend',
    });
  }

  return alerts;
}

const ALERT_TYPE_CONFIG: Record<string, { type: 'warning' | 'error' | 'info'; label: string }> = {
  low_stock: { type: 'warning', label: '库存预警' },
  overdue: { type: 'error', label: '逾期提醒' },
};

export default function AlertList({ data }: AlertListProps) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(true);

  const flatAlerts = flattenAlerts(data);
  const visibleAlerts = collapsed ? flatAlerts.slice(0, 3) : flatAlerts;

  if (!flatAlerts.length) return null;

  return (
    <Card
      title={`待办提醒 (${flatAlerts.length})`}
      size="small"
      extra={
        flatAlerts.length > 3 && (
          <Button type="link" size="small" onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? '展开全部' : '收起'}
          </Button>
        )
      }
    >
      <Space direction="vertical" style={{ width: '100%' }} size={8}>
        {visibleAlerts.map((alert) => {
          const config = ALERT_TYPE_CONFIG[alert.type] || { type: 'info' as const, label: '提醒' };
          return (
            <Alert
              key={alert.id}
              message={
                <Space>
                  <span>{alert.message}</span>
                  {alert.link && (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => {
                        const path = alert.link!.startsWith('/') ? alert.link! : `/${alert.link!}`;
                        navigate(path);
                      }}
                    >
                      前往处理 →
                    </Button>
                  )}
                </Space>
              }
              type={config.type}
              showIcon
              closable={false}
              style={{ marginBottom: 0 }}
            />
          );
        })}
        {collapsed && flatAlerts.length > 3 && (
          <Button type="dashed" block onClick={() => setCollapsed(false)}>
            还有 {flatAlerts.length - 3} 条待办...
          </Button>
        )}
      </Space>
    </Card>
  );
}
