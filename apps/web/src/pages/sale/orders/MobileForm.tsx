import React, { useState } from 'react';
import { Button, Steps, Card, message } from 'antd';
import { ScanOutlined, UserOutlined, CheckOutlined, PayCircleOutlined } from '@ant-design/icons';
import './MobileForm.css';

const { Step } = Steps;

interface MobileSaleFormProps {
  onSubmit?: (data: any) => void;
  onCancel?: () => void;
}

/**
 * Mobile optimized sales order form with bottom step navigation
 * Features: Scanning, customer selection, confirmation, payment
 */
export const MobileSaleForm: React.FC<MobileSaleFormProps> = ({ onSubmit, onCancel }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [scanning, setScanning] = useState(false);

  const steps = [
    { title: '扫码', icon: <ScanOutlined /> },
    { title: '客户', icon: <UserOutlined /> },
    { title: '确认', icon: <CheckOutlined /> },
    { title: '支付', icon: <PayCircleOutlined /> },
  ];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleScan = () => {
    setScanning(true);
    // TODO: Integrate barcode scanner
    setTimeout(() => {
      setScanning(false);
      message.success('扫描成功: ABC-001-001');
    }, 2000);
  };

  const handleSubmit = () => {
    message.success('订单创建成功！');
    onSubmit?.({});
  };

  return (
    <div className="mobile-sale-form">
      {/* Step indicator at top */}
      <div className="mobile-step-indicator">
        <Steps current={currentStep} size="small">
          {steps.map((step, index) => (
            <Step key={index} title={step.title} icon={step.icon} />
          ))}
        </Steps>
      </div>

      {/* Main content area */}
      <div className="mobile-form-content">
        {currentStep === 0 && (
          <div className="step-content">
            <Card title="扫码添加商品" bordered={false}>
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

              <div className="scanned-items">
                <h4>已扫描商品</h4>
                <p>暂无商品</p>
              </div>
            </Card>
          </div>
        )}

        {currentStep === 1 && (
          <div className="step-content">
            <Card title="选择客户" bordered={false}>
              <Button type="default" size="large" block style={{ height: '48px', marginBottom: '12px' }}>
                选择客户
              </Button>
              <Button type="default" size="large" block style={{ height: '48px' }}>
                散客
              </Button>
            </Card>
          </div>
        )}

        {currentStep === 2 && (
          <div className="step-content">
            <Card title="确认订单" bordered={false}>
              <div className="order-summary">
                <div className="summary-item">
                  <span>商品数量:</span>
                  <span>0</span>
                </div>
                <div className="summary-item">
                  <span>总金额:</span>
                  <span className="total-amount">¥0.00</span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {currentStep === 3 && (
          <div className="step-content">
            <Card title="选择支付方式" bordered={false}>
              <div className="payment-methods">
                <Button type="default" size="large" block style={{ height: '56px', marginBottom: '12px' }}>
                  微信支付
                </Button>
                <Button type="default" size="large" block style={{ height: '56px', marginBottom: '12px' }}>
                  支付宝
                </Button>
                <Button type="default" size="large" block style={{ height: '56px', marginBottom: '12px' }}>
                  银行卡
                </Button>
                <Button type="default" size="large" block style={{ height: '56px' }}>
                  现金
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Bottom step navigation */}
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
          {currentStep === steps.length - 1 ? '完成' : '下一步'}
        </Button>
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
            <Button
              onClick={() => setScanning(false)}
              type="primary"
              shape="circle"
              icon={<CheckOutlined />}
              size="large"
            />
          </div>
        </div>
      )}
    </div>
  );
};