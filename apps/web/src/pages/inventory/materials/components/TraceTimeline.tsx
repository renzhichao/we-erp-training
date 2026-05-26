import { useEffect, useState } from 'react';
import { Timeline, Spin, Tag, Empty } from 'antd';
import { CheckCircleOutlined, SwapOutlined, InboxOutlined, ShoppingCartOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import * as inventoryService from '@/services/inventory.service';
import type { StockLog } from '@/services/inventory.service';

interface TraceTimelineProps {
  materialId: string;
}

const actionIcons: Record<string, React.ReactNode> = {
  inbound: <InboxOutlined />,
  outbound: <ShoppingCartOutlined />,
  transfer: <SwapOutlined />,
  status_change: <CheckCircleOutlined />,
  adjust: <ExclamationCircleOutlined />,
};

const actionColors: Record<string, string> = {
  inbound: 'green',
  outbound: 'blue',
  transfer: 'orange',
  status_change: 'purple',
  adjust: 'red',
};

const actionLabels: Record<string, string> = {
  inbound: '入库',
  outbound: '出库',
  transfer: '移库',
  status_change: '状态变更',
  adjust: '调整',
};

export default function TraceTimeline({ materialId }: TraceTimelineProps) {
  const [logs, setLogs] = useState<StockLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    inventoryService.getMaterialTrace(materialId)
      .then((res) => setLogs(res.items || res || []))
      .finally(() => setLoading(false));
  }, [materialId]);

  if (loading) return <Spin style={{ display: 'block', margin: '24px auto' }} />;
  if (!logs.length) return <Empty description="暂无追踪记录" />;

  return (
    <Timeline
      items={logs.map((log) => ({
        color: actionColors[log.action] || 'gray',
        dot: actionIcons[log.action],
        children: (
          <div>
            <div>
              <Tag color={actionColors[log.action] || 'default'}>
                {actionLabels[log.action] || log.action}
              </Tag>
              <span style={{ color: '#999', fontSize: 12, marginLeft: 8 }}>{log.createdAt}</span>
            </div>
            <div style={{ marginTop: 4, fontSize: 13 }}>
              {log.action === 'transfer' && log.fromWarehouse && log.toWarehouse && (
                <span>{log.fromWarehouse} → {log.toWarehouse}</span>
              )}
              {log.action === 'status_change' && log.fromStatus && log.toStatus && (
                <span>{log.fromStatus} → {log.toStatus}</span>
              )}
              {log.remark && <div style={{ color: '#666', marginTop: 2 }}>{log.remark}</div>}
              {log.operatorName && (
                <div style={{ color: '#999', fontSize: 12, marginTop: 2 }}>操作人: {log.operatorName}</div>
              )}
            </div>
          </div>
        ),
      }))}
    />
  );
}
