import { Card, Timeline, Typography, Empty } from 'antd';
import type { DashboardOverview } from '@/services/dashboard.service';

const { Text } = Typography;

interface RecentActivityProps {
  data: DashboardOverview['recentActivities'];
}

const ACTION_LABELS: Record<string, string> = {
  sale_out: '销售出库',
  inbound: '入库',
  outbound: '出库',
  lend: '借出',
  return: '归还',
  modify: '改款',
  dispose: '处置',
  stock_check: '盘点',
};

export default function RecentActivity({ data }: RecentActivityProps) {
  if (!data?.length) {
    return (
      <Card title="最近动态" size="small">
        <Empty description="暂无动态" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </Card>
    );
  }

  return (
    <Card title="最近动态" size="small">
      <Timeline
        items={data.map((item) => ({
          children: (
            <div>
              <Text strong>{item.materialCode}</Text>
              <Text style={{ marginLeft: 4 }}>
                {ACTION_LABELS[item.action] || item.action}
              </Text>
              {item.materialName && (
                <Text type="secondary" style={{ marginLeft: 4 }}>
                  {item.materialName}
                </Text>
              )}
              {item.remark && (
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{item.remark}</Text>
                </div>
              )}
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {new Date(item.createdAt).toLocaleString('zh-CN')}
                </Text>
              </div>
            </div>
          ),
        }))}
      />
    </Card>
  );
}
