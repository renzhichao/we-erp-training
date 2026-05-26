import { Card, Alert, Space, Button } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DashboardOverview } from '@/services/dashboard.service';

interface AlertListProps {
  data: DashboardOverview['alerts'];
}

const ALERT_TYPE_CONFIG: Record<string, { type: 'warning' | 'error' | 'info'; label: string }> = {
  low_stock: { type: 'warning', label: '库存预警' },
  overdue: { type: 'error', label: '逾期提醒' },
  pending: { type: 'info', label: '待处理' },
};

export default function AlertList({ data }: AlertListProps) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(true);
  const visibleAlerts = collapsed ? data.slice(0, 3) : data;

  if (!data.length) return null;

  return (
    <Card
      title={`待办提醒 (${data.length})`}
      size="small"
      extra={
        data.length > 3 && (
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
              key={alert.id || alert.message}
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
        {collapsed && data.length > 3 && (
          <Button type="dashed" block onClick={() => setCollapsed(false)}>
            还有 {data.length - 3} 条待办...
          </Button>
        )}
      </Space>
    </Card>
  );
}
