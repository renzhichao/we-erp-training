import { useState, useEffect } from 'react';
import { Modal, Steps, Button, Space, message } from 'antd';
import StepBasicInfo from './StepBasicInfo';
import StepItemEntry from './StepItemEntry';
import StepConfirm from './StepConfirm';
import type { Vendor, Warehouse, Category } from '@/types/base';
import * as baseService from '@/services/base.service';
import * as purchaseService from '@/services/purchase.service';

export interface InboundWizardProps {
  visible: boolean;
  vendors: Vendor[];
  warehouses: Warehouse[];
  purchaseOrders: any[];
  onCancel: () => void;
  onSuccess: () => void;
}

export interface WizardData {
  vendorId: string;
  purchaseOrderId: string;
  warehouseId: string;
  inboundType: string;
  currency: string;
  exchangeRate: number;
  remark: string;
  items: Array<{
    key: string;
    purchaseOrderItemId?: string;
    styleId?: string;
    bigCateId: string;
    smallCateId: string;
    quantity: number;
    weight?: number;
    costPrice: number;
    certNo?: string;
    attributes?: Record<string, any>;
    remark?: string;
  }>;
}

const STEPS = [
  { title: '基本信息' },
  { title: '明细录入' },
  { title: '确认预览' },
];

export default function InboundWizard({ visible, vendors, warehouses, purchaseOrders, onCancel, onSuccess }: InboundWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<WizardData>({
    vendorId: '',
    purchaseOrderId: '',
    warehouseId: '',
    inboundType: 'purchase',
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [],
  });

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const result = await baseService.getCategories({ page: 1, pageSize: 1000 });
        setCategories(result.items || []);
      } catch (error) {
        console.error('Failed to load categories:', error);
      }
    };
    if (visible) {
      loadCategories();
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setCurrentStep(0);
      setData({
        vendorId: '',
        purchaseOrderId: '',
        warehouseId: '',
        inboundType: 'purchase',
        currency: 'CNY',
        exchangeRate: 1,
        remark: '',
        items: [],
      });
    }
  }, [visible]);

  const handleNext = () => {
    if (currentStep === 0) {
      if (!data.vendorId) {
        message.warning('请选择供应商');
        return;
      }
      if (!data.warehouseId) {
        message.warning('请选择仓库');
        return;
      }
    }
    if (currentStep === 1) {
      if (data.items.length === 0) {
        message.warning('请至少添加一条明细');
        return;
      }
      const hasIncomplete = data.items.some(
        item => !item.bigCateId || !item.smallCateId || item.quantity <= 0 || item.costPrice <= 0
      );
      if (hasIncomplete) {
        message.warning('请完善所有明细信息（分类、数量、单价不能为空）');
        return;
      }
    }
    setCurrentStep(prev => Math.min(prev + 1, STEPS.length - 1));
  };

  const handlePrev = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const orderData = {
        vendorId: data.vendorId,
        purchaseOrderId: data.purchaseOrderId || undefined,
        warehouseId: data.warehouseId,
        inboundType: data.inboundType,
        currency: data.currency,
        exchangeRate: data.exchangeRate,
        remark: data.remark || undefined,
        items: data.items.map(item => ({
          purchaseOrderItemId: item.purchaseOrderItemId || undefined,
          styleId: item.styleId || undefined,
          bigCateId: item.bigCateId,
          smallCateId: item.smallCateId,
          quantity: item.quantity,
          weight: item.weight || undefined,
          costPrice: item.costPrice,
          certNo: item.certNo || undefined,
          attributes: item.attributes || undefined,
          remark: item.remark || undefined,
        })),
      };

      await purchaseService.createInboundOrder(orderData);
      message.success('入库单创建成功');
      onSuccess();
    } catch (error: any) {
      message.error(error.message || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const updateData = (updates: Partial<WizardData>) => {
    setData(prev => ({ ...prev, ...updates }));
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <StepBasicInfo
            data={data}
            vendors={vendors}
            warehouses={warehouses}
            purchaseOrders={purchaseOrders}
            onChange={updateData}
          />
        );
      case 1:
        return (
          <StepItemEntry
            data={data}
            purchaseOrders={purchaseOrders}
            onChange={updateData}
          />
        );
      case 2:
        return (
          <StepConfirm
            data={data}
            vendors={vendors}
            warehouses={warehouses}
            categories={categories}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Modal
      title="新增入库单"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={900}
      maskClosable={false}
    >
      <Steps current={currentStep} items={STEPS} style={{ marginBottom: 24 }} />

      <div style={{ minHeight: 400, padding: '0 8px' }}>
        {renderStepContent()}
      </div>

      <div style={{ marginTop: 24, textAlign: 'right', borderTop: '1px solid #f0f0f0', paddingTop: 16 }}>
        <Space>
          {currentStep > 0 && (
            <Button onClick={handlePrev}>
              上一步
            </Button>
          )}
          {currentStep < STEPS.length - 1 && (
            <Button type="primary" onClick={handleNext}>
              下一步
            </Button>
          )}
          {currentStep === STEPS.length - 1 && (
            <Button type="primary" loading={loading} onClick={handleSubmit}>
              确认创建
            </Button>
          )}
          <Button onClick={onCancel}>
            取消
          </Button>
        </Space>
      </div>
    </Modal>
  );
}
