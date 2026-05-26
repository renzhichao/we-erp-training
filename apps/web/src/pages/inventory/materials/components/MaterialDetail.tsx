import { useEffect, useState } from 'react';
import { Descriptions, Divider, Modal, Spin } from 'antd';
import * as inventoryService from '@/services/inventory.service';
import type { Material } from '@/services/inventory.service';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';
import TraceTimeline from './TraceTimeline';

interface MaterialDetailProps {
  visible: boolean;
  materialId: string | null;
  onCancel: () => void;
}

export default function MaterialDetail({ visible, materialId, onCancel }: MaterialDetailProps) {
  const [loading, setLoading] = useState(false);
  const [material, setMaterial] = useState<Material | null>(null);

  useEffect(() => {
    if (visible && materialId) {
      setLoading(true);
      inventoryService.getMaterial(materialId)
        .then(setMaterial)
        .finally(() => setLoading(false));
    }
  }, [visible, materialId]);

  return (
    <Modal
      title="饰品详情"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={800}
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : material ? (
        <>
          <Descriptions bordered column={2} size="small">
            <Descriptions.Item label="编码">{material.code}</Descriptions.Item>
            <Descriptions.Item label="名称">{material.name}</Descriptions.Item>
            <Descriptions.Item label="条码">{material.barcode || '-'}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <StatusTag status={material.status as StatusType} />
            </Descriptions.Item>
            <Descriptions.Item label="大类">{material.bigCate?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="小类">{material.smallCate?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="款式">{material.style?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="仓库">{material.warehouse?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="成本价">{material.costPrice?.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="销售价">{material.salePrice?.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="重量(g)">{material.weight?.toFixed(3) || '-'}</Descriptions.Item>
            <Descriptions.Item label="金重(g)">{material.goldWeight?.toFixed(3) || '-'}</Descriptions.Item>
            <Descriptions.Item label="石重(g)">{material.stoneWeight?.toFixed(3) || '-'}</Descriptions.Item>
            <Descriptions.Item label="证书号">{material.certNo || '-'}</Descriptions.Item>
            <Descriptions.Item label="证书类型">{material.certType || '-'}</Descriptions.Item>
            <Descriptions.Item label="供应商">{material.supplier?.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="入库时间">{material.inboundAt || '-'}</Descriptions.Item>
            <Descriptions.Item label="创建时间">{material.createdAt}</Descriptions.Item>
            <Descriptions.Item label="更新时间">{material.updatedAt}</Descriptions.Item>
            <Descriptions.Item label="备注" span={2}>{material.remark || '-'}</Descriptions.Item>
          </Descriptions>

          <Divider orientation="left">追踪记录</Divider>

          <TraceTimeline materialId={material.id} />
        </>
      ) : null}
    </Modal>
  );
}
