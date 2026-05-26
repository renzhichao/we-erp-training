import React, { useState } from 'react';
import { List, Card, Tag, Modal, Button, message } from 'antd';
import { CheckOutlined, CloseOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useSwipeGesture } from '../../../hooks/useSwipeGesture';
import './MobileApproval.css';

interface ApprovalItem {
  id: string;
  type: 'purchase' | 'inbound' | 'sale' | 'payment';
  orderNo: string;
  title: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  applicant: string;
  applyDate: string;
  remark?: string;
}

interface MobileApprovalProps {
  onApprove?: (id: string) => void;
  onReject?: (id: string, reason: string) => void;
}

/**
 * Mobile optimized approval list with swipe gestures
 * Features: Swipe left to reject, swipe right to approve
 */
export const MobileApproval: React.FC<MobileApprovalProps> = ({
  onApprove,
  onReject,
}) => {
  const [items, setItems] = useState<ApprovalItem[]>([
    {
      id: '1',
      type: 'purchase',
      orderNo: 'PO-2024-001',
      title: '采购申请',
      amount: 50000,
      status: 'pending',
      applicant: '张三',
      applyDate: '2024-05-26',
      remark: '急需补货',
    },
    {
      id: '2',
      type: 'payment',
      orderNo: 'PAY-2024-001',
      title: '付款申请',
      amount: 30000,
      status: 'pending',
      applicant: '李四',
      applyDate: '2024-05-26',
    },
    {
      id: '3',
      type: 'inbound',
      orderNo: 'IB-2024-001',
      title: '入库申请',
      amount: 0,
      status: 'pending',
      applicant: '王五',
      applyDate: '2024-05-25',
    },
  ]);

  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectModalVisible, setRejectModalVisible] = useState(false);

  const handleApprove = (id: string) => {
    Modal.confirm({
      title: '确认批准',
      icon: <ExclamationCircleOutlined />,
      content: '确认批准此申请吗？',
      okText: '批准',
      cancelText: '取消',
      onOk: async () => {
        await onApprove?.(id);
        setItems(items.map(item =>
          item.id === id ? { ...item, status: 'approved' } : item,
        ));
        message.success('已批准');
      },
    });
  };

  const showRejectModal = (item: ApprovalItem) => {
    setSelectedItem(item);
    setRejectReason('');
    setRejectModalVisible(true);
  };

  const handleRejectConfirm = () => {
    if (!rejectReason.trim()) {
      message.warning('请输入拒绝原因');
      return;
    }

    onReject?.(selectedItem!.id, rejectReason);
    setItems(items.map(item =>
      item.id === selectedItem!.id ? { ...item, status: 'rejected' } : item,
    ));
    message.success('已拒绝');
    setRejectModalVisible(false);
    setSelectedItem(null);
  };

  const getStatusTag = (status: ApprovalItem['status']) => {
    const statusMap = {
      pending: { color: 'orange', text: '待审批' },
      approved: { color: 'green', text: '已批准' },
      rejected: { color: 'red', text: '已拒绝' },
    };
    const { color, text } = statusMap[status];
    return <Tag color={color}>{text}</Tag>;
  };

  const getTypeTag = (type: ApprovalItem['type']) => {
    const typeMap = {
      purchase: { color: 'blue', text: '采购' },
      inbound: { color: 'purple', text: '入库' },
      sale: { color: 'cyan', text: '销售' },
      payment: { color: 'gold', text: '付款' },
    };
    const { color, text } = typeMap[type];
    return <Tag color={color}>{text}</Tag>;
  };

  const ApprovalCard = ({ item }: { item: ApprovalItem }) => {
    const { state, touchHandlers } = useSwipeGesture({
      onSwipeLeft: () => {
        if (item.status === 'pending') {
          showRejectModal(item);
        }
      },
      onSwipeRight: () => {
        if (item.status === 'pending') {
          handleApprove(item.id);
        }
      },
    });

    return (
      <div
        className={`mobile-approval-card ${state.isSwiping ? 'swiping' : ''}`}
        style={{
          transform: state.direction === 'left' ? 'translateX(-80px)' :
                    state.direction === 'right' ? 'translateX(80px)' : 'translateX(0)',
        }}
        {...touchHandlers}
      >
        <div className="card-header">
          <div className="header-left">
            {getTypeTag(item.type)}
            <span className="order-no">{item.orderNo}</span>
          </div>
          {getStatusTag(item.status)}
        </div>
        <div className="card-body">
          <div className="card-title">{item.title}</div>
          {item.amount > 0 && (
            <div className="card-amount">¥{item.amount.toLocaleString()}</div>
          )}
          <div className="card-meta">
            <span>申请人: {item.applicant}</span>
            <span>{item.applyDate}</span>
          </div>
          {item.remark && (
            <div className="card-remark">备注: {item.remark}</div>
          )}
        </div>

        {/* Swipe actions (hidden by default, shown on swipe) */}
        <div className="swipe-actions" style={{
          opacity: state.direction ? 1 : 0,
          right: state.direction === 'left' ? '0' : 'auto',
          left: state.direction === 'right' ? '0' : 'auto',
        }}>
          {item.status === 'pending' && (
            <>
              <div
                className="action-btn reject"
                onClick={(e) => {
                  e.stopPropagation();
                  showRejectModal(item);
                }}
              >
                <CloseOutlined />
              </div>
              <div
                className="action-btn approve"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove(item.id);
                }}
              >
                <CheckOutlined />
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mobile-approval">
      <div className="approval-header">
        <h2>审批中心</h2>
        <div className="stats">
          <div className="stat-item">
            <div className="stat-value">{items.filter(i => i.status === 'pending').length}</div>
            <div className="stat-label">待审批</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{items.filter(i => i.status === 'approved').length}</div>
            <div className="stat-label">已批准</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{items.filter(i => i.status === 'rejected').length}</div>
            <div className="stat-label">已拒绝</div>
          </div>
        </div>
      </div>

      <div className="approval-list">
        {items.map(item => (
          <ApprovalCard key={item.id} item={item} />
        ))}
      </div>

      {/* Reject confirmation modal */}
      <Modal
        title="拒绝申请"
        open={rejectModalVisible}
        onOk={handleRejectConfirm}
        onCancel={() => setRejectModalVisible(false)}
        okText="确认"
        cancelText="取消"
      >
        <div className="mobile-approval-modal">
          <div className="modal-title">请输入拒绝原因</div>
          <textarea
            className="modal-textarea"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="请输入拒绝原因..."
            rows={4}
          />
        </div>
      </Modal>
    </div>
  );
};