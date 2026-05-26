import { Tag } from 'antd';

export type StatusType =
  | 'active' | 'inactive' | 'deleted'
  | 'draft' | 'confirmed' | 'inbound' | 'closed'
  | 'in_stock' | 'lent' | 'sold' | 'disposed' | 'modifying'
  | 'cancelled'
  | 'unpaid' | 'partial' | 'paid'
  | 'counting' | 'comparing' | 'completed';

export interface StatusTagProps {
  status: StatusType;
  customText?: string;
}

const statusConfig: Record<StatusType, { text: string; color: string }> = {
  active: { text: '启用', color: 'green' },
  inactive: { text: '禁用', color: 'red' },
  deleted: { text: '已删除', color: 'default' },
  draft: { text: '草稿', color: 'default' },
  confirmed: { text: '已确认', color: 'blue' },
  inbound: { text: '入库中', color: 'orange' },
  closed: { text: '已关闭', color: 'green' },
  in_stock: { text: '在库', color: 'green' },
  lent: { text: '借出', color: 'orange' },
  sold: { text: '已售', color: 'blue' },
  disposed: { text: '处置', color: 'red' },
  modifying: { text: '改款中', color: 'warning' },
  cancelled: { text: '已取消', color: 'red' },
  unpaid: { text: '未支付', color: 'red' },
  partial: { text: '部分支付', color: 'orange' },
  paid: { text: '已支付', color: 'green' },
  counting: { text: '盘点中', color: 'processing' },
  comparing: { text: '对比中', color: 'warning' },
  completed: { text: '已完成', color: 'success' },
};

export function StatusTag({ status, customText }: StatusTagProps) {
  const config = statusConfig[status] || { text: status, color: 'default' };
  return <Tag color={config.color}>{customText || config.text}</Tag>;
}
