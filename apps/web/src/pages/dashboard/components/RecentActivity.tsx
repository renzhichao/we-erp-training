import { Card, Timeline, Typography, Empty } from 'antd';
import type { DashboardOverview } from '@/services/dashboard.service';

const { Text } = Typography;

interface RecentActivityProps {
  data: DashboardOverview['recentActivities'];
}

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
              <Text strong>{item.user}</Text>
              <Text style={{ marginLeft: 4 }}>{item.action}</Text>
              <Text type="secondary" style={{ marginLeft: 4 }}>{item.target}</Text>
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>{item.time}</Text>
              </div>
            </div>
          ),
        }))}
      />
    </Card>
  );
}
