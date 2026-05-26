import React, { useState, useEffect, useRef } from 'react';
import { Card, Progress, List, Tag, message } from 'antd';
import { ScanOutlined } from '@ant-design/icons';
import './MobileScan.css';

interface MaterialItem {
  id: string;
  materialCode: string;
  name: string;
  expectedQty: number;
  actualQty?: number;
  diff?: number;
}

interface MobileStocktakingScanProps {
  stocktakingId?: string;
  onComplete?: (data: any) => void;
}

/**
 * Mobile optimized stocktaking with centered scanning workflow
 * Features: Real-time progress, diff highlighting, batch scanning
 */
export const MobileStocktakingScan: React.FC<MobileStocktakingScanProps> = ({
  stocktakingId,
  onComplete,
}) => {
  const [scanning, setScanning] = useState(false);
  const [items, setItems] = useState<MaterialItem[]>([
    { id: '1', materialCode: 'ABC-001-001', name: '钻石戒指', expectedQty: 10 },
    { id: '2', materialCode: 'ABC-002-001', name: '黄金项链', expectedQty: 5 },
    { id: '3', materialCode: 'ABC-003-001', name: '翡翠手镯', expectedQty: 8 },
  ]);

  const progress = items.filter(item => item.actualQty !== undefined).length;
  const total = items.length;
  const percentage = Math.round((progress / total) * 100);

  const handleScan = () => {
    setScanning(true);
    // TODO: Integrate barcode scanner
    setTimeout(() => {
      const code = 'ABC-001-001';
      handleItemScanned(code);
      setScanning(false);
    }, 1500);
  };

  const handleItemScanned = (code: string) => {
    setItems(items.map(item => {
      if (item.materialCode === code) {
        const actualQty = item.actualQty ?? 0;
        return {
          ...item,
          actualQty: actualQty + 1,
          diff: (actualQty + 1) - item.expectedQty,
        };
      }
      return item;
    }));
    message.success(`扫描成功: ${code}`);
  };

  const handleManualInput = (itemId: string, value: number) => {
    setItems(items.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          actualQty: value,
          diff: value - item.expectedQty,
        };
      }
      return item;
    }));
  };

  const getDiffClass = (diff?: number) => {
    if (diff === undefined) return '';
    if (diff > 0) return 'diff-positive';
    if (diff < 0) return 'diff-negative';
    return 'diff-zero';
  };

  const getDiffText = (diff?: number) => {
    if (diff === undefined) return '';
    if (diff > 0) return `+${diff}`;
    if (diff < 0) return `${diff}`;
    return '0';
  };

  const handleComplete = () => {
    if (progress < total) {
      message.warning('请完成所有商品盘点');
      return;
    }
    message.success('盘点完成！');
    onComplete?.({ items });
  };

  return (
    <div className="mobile-stocktaking-scan">
      {/* Progress header */}
      <div className="mobile-stocktaking-progress">
        <div className="progress-title">
          盘点进度: {progress} / {total}
        </div>
        <div className="progress-bar-container">
          <Progress
            percent={percentage}
            showInfo={false}
            strokeColor="#52c41a"
            trailColor="rgba(255, 255, 255, 0.3)"
          />
        </div>
        <div className="progress-stats">
          <span>盘盈: {items.filter(i => i.diff && i.diff > 0).length}</span>
          <span>盘亏: {items.filter(i => i.diff && i.diff < 0).length}</span>
          <span>正常: {items.filter(i => i.diff === 0).length}</span>
        </div>
      </div>

      {/* Scan button */}
      <div className="scan-trigger">
        <Card bordered={false}>
          <button
            className="scan-btn"
            onClick={handleScan}
          >
            <ScanOutlined style={{ fontSize: '48px' }} />
            <span>点击扫码</span>
          </button>
        </Card>
      </div>

      {/* Items list */}
      <div className="items-list">
        <Card title="盘点明细" bordered={false}>
          <List
            dataSource={items}
            renderItem={item => (
              <List.Item key={item.id}>
                <div className="item-info">
                  <div className="item-code">{item.materialCode}</div>
                  <div className="item-name">{item.name}</div>
                </div>
                <div className="item-qty">
                  <div className="qty-row">
                    <span className="qty-label">预期:</span>
                    <span className="qty-value">{item.expectedQty}</span>
                  </div>
                  <div className="qty-row">
                    <span className="qty-label">实际:</span>
                    <span className="qty-value">{item.actualQty ?? '-'}</span>
                  </div>
                  {item.diff !== undefined && (
                    <div className={`qty-row ${getDiffClass(item.diff)}`}>
                      <span className="qty-label">差异:</span>
                      <span className="qty-value">{getDiffText(item.diff)}</span>
                    </div>
                  )}
                </div>
              </List.Item>
            )}
          />
        </Card>
      </div>

      {/* Fullscreen scan overlay */}
      {scanning && (
        <div className="mobile-scan-fullscreen">
          <div className="scan-camera">
            <div className="scan-overlay">
              <div className="scan-corner tl" />
              <div className="scan-corner tr" />
              <div className="scan-corner bl" />
              <div className="scan-corner br" />
            </div>
          </div>
          <div className="scan-controls">
            <button
              className="scan-cancel-btn"
              onClick={() => setScanning(false)}
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Complete button */}
      <div className="complete-action">
        <button
          className="complete-btn"
          onClick={handleComplete}
          disabled={progress < total}
        >
          完成盘点
        </button>
      </div>
    </div>
  );
};