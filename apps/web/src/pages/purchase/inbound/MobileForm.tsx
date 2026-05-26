import React, { useState } from 'react';
import { Steps, Form, Input, Button, Card, Select, message, List, SwipeAction } from 'antd';
import { ScanOutlined, PlusOutlined, MinusCircleOutlined } from '@ant-design/icons';
import './MobileForm.css';

const { Step } = Steps;
const { TextArea } = Input;

interface MobileInboundFormProps {
  onSubmit?: (data: any) => void;
  onCancel?: () => void;
}

/**
 * Mobile optimized inbound order form with step-by-step workflow
 * Features: Scanning, batch number input, quantity entry, warehouse selection
 */
export const MobileInboundForm: React.FC<MobileInboundFormProps> = ({ onSubmit, onCancel }) => {
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState(0);
  const [scannedItems, setScannedItems] = useState<any[]>([]);

  const steps = [
    { title: '基本信息' },
    { title: '扫码入库' },
    { title: '明细确认' },
    { title: '提交' },
  ];

  const handleNext = async () => {
    try {
      if (currentStep === 0) {
        await form.validateFields(['purchaseOrderId', 'warehouseId']);
      }
      if (currentStep < steps.length - 1) {
        setCurrentStep(currentStep + 1);
      } else {
        handleSubmit();
      }
    } catch (error) {
      message.error('请填写必填项');
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleScan = () => {
    // TODO: Integrate barcode scanner
    message.success('扫描成功: ABC-001-001');
    const newItem = {
      id: Date.now(),
      materialCode: 'ABC-001-001',
      name: '钻石戒指',
      quantity: 1,
    };
    setScannedItems([...scannedItems, newItem]);
  };

  const handleRemoveItem = (id: number) => {
    setScannedItems(scannedItems.filter(item => item.id !== id));
  };

  const handleSubmit = () => {
    message.success('入库单创建成功！');
    onSubmit?.({ ...form.getFieldsValue(), items: scannedItems });
  };

  return (
    <div className="mobile-inbound-form mobile-step-form">
      {/* Step indicator */}
      <div className="step-indicator">
        {steps.map((step, index) => (
          <div
            key={index}
            className={`step-item ${index === currentStep ? 'active' : ''} ${index < currentStep ? 'completed' : ''}`}
          >
            <div className="step-number">{index + 1}</div>
            <div className="step-label">{step.title}</div>
          </div>
        ))}
      </div>

      {/* Form content */}
      <Form form={form} layout="vertical">
        {currentStep === 0 && (
          <div className="step-content">
            <Card title="基本信息" bordered={false}>
              <Form.Item
                name="purchaseOrderId"
                label="关联采购单"
                rules={[{ required: true, message: '请选择采购单' }]}
              >
                <Select placeholder="选择采购单" size="large">
                  <Select.Option value="1">PO-2024-001</Select.Option>
                  <Select.Option value="2">PO-2024-002</Select.Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="warehouseId"
                label="入库仓库"
                rules={[{ required: true, message: '请选择仓库' }]}
              >
                <Select placeholder="选择仓库" size="large">
                  <Select.Option value="1">主仓库</Select.Option>
                  <Select.Option value="2">分仓库A</Select.Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="remark"
                label="备注"
              >
                <TextArea placeholder="请输入备注" rows={3} />
              </Form.Item>
            </Card>
          </div>
        )}

        {currentStep === 1 && (
          <div className="step-content">
            <Card title="扫码入库" bordered={false}>
              <Button
                type="primary"
                size="large"
                icon={<ScanOutlined />}
                onClick={handleScan}
                block
                style={{ height: '120px', fontSize: '18px', marginBottom: '16px' }}
              >
                点击扫描
              </Button>
            </Card>
          </div>
        )}

        {currentStep === 2 && (
          <div className="step-content">
            <Card title="明细确认" bordered={false}>
              {scannedItems.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#8c8c8c', padding: '24px' }}>
                  暂无商品
                </p>
              ) : (
                <List
                  dataSource={scannedItems}
                  renderItem={(item, index) => (
                    <SwipeAction
                      key={item.id}
                      rightActions={[
                        <Button
                          type="link"
                          danger
                          icon={<MinusCircleOutlined />}
                          onClick={() => handleRemoveItem(item.id)}
                        >
                          删除
                        </Button>,
                      ]}
                    >
                      <List.Item>
                        <List.Item.Meta
                          title={item.materialCode}
                          description={item.name}
                        />
                        <div>{item.quantity}</div>
                      </List.Item>
                    </SwipeAction>
                  )}
                />
              )}
            </Card>
          </div>
        )}

        {currentStep === 3 && (
          <div className="step-content">
            <Card title="提交确认" bordered={false}>
              <div className="summary-section">
                <h4>入库信息</h4>
                <p>采购单: PO-2024-001</p>
                <p>仓库: 主仓库</p>
                <p>商品数量: {scannedItems.length}</p>
              </div>
            </Card>
          </div>
        )}
      </Form>

      {/* Bottom navigation */}
      <div className="mobile-step-nav">
        <Button
          onClick={handlePrev}
          disabled={currentStep === 0}
          size="large"
        >
          上一步
        </Button>
        <Button
          type="primary"
          onClick={handleNext}
          size="large"
        >
          {currentStep === steps.length - 1 ? '提交' : '下一步'}
        </Button>
      </div>
    </div>
  );
};