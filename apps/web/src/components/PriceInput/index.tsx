import { InputNumber, Row, Col } from 'antd';
import { useState, useEffect } from 'react';

export interface PriceInputProps {
  originalPrice?: number;
  discount?: number;
  actualPrice?: number;
  readonly?: boolean;
  onChange?: (values: { originalPrice?: number; discount?: number; actualPrice?: number }) => void;
}

export function PriceInput({ originalPrice = 0, discount = 100, actualPrice = 0, readonly = false, onChange }: PriceInputProps) {
  const [origPrice, setOrigPrice] = useState(originalPrice);
  const [disc, setDisc] = useState(discount);
  const [actPrice, setActPrice] = useState(actualPrice);

  useEffect(() => {
    setOrigPrice(originalPrice);
    setDisc(discount);
    setActPrice(actualPrice);
  }, [originalPrice, discount, actualPrice]);

  const triggerChange = (values: { originalPrice?: number; discount?: number; actualPrice?: number }) => {
    onChange?.(values);
  };

  const handleOrigPriceChange = (value: number | null) => {
    const newOrig = value ?? 0;
    const newAct = newOrig * disc / 100;
    setOrigPrice(newOrig);
    setActPrice(newAct);
    triggerChange({ originalPrice: newOrig, actualPrice: newAct, discount: disc });
  };

  const handleDiscountChange = (value: number | null) => {
    const newDisc = value ?? 100;
    const newAct = origPrice * newDisc / 100;
    setDisc(newDisc);
    setActPrice(newAct);
    triggerChange({ originalPrice: origPrice, discount: newDisc, actualPrice: newAct });
  };

  const handleActualPriceChange = (value: number | null) => {
    const newAct = value ?? 0;
    setActPrice(newAct);
    if (origPrice > 0) {
      const newDisc = Math.round(newAct / origPrice * 100 * 100) / 100;
      setDisc(newDisc);
      triggerChange({ originalPrice: origPrice, discount: newDisc, actualPrice: newAct });
    } else {
      triggerChange({ actualPrice: newAct });
    }
  };

  return (
    <Row gutter={8} align="middle" wrap={false}>
      <Col>
        <InputNumber
          prefix="¥"
          value={origPrice}
          onChange={handleOrigPriceChange}
          precision={2}
          placeholder="原价"
          disabled={readonly}
          style={{ width: 120 }}
        />
      </Col>
      <Col flex="none" style={{ color: '#999' }}>×</Col>
      <Col>
        <InputNumber
          value={disc}
          onChange={handleDiscountChange}
          min={0}
          max={1000}
          precision={2}
          placeholder="折扣"
          disabled={readonly}
          addonAfter="%"
          style={{ width: 110 }}
        />
      </Col>
      <Col flex="none" style={{ color: '#999' }}>=</Col>
      <Col>
        <InputNumber
          prefix="¥"
          value={actPrice}
          onChange={handleActualPriceChange}
          precision={2}
          placeholder="售价"
          disabled={readonly}
          style={{ width: 120 }}
        />
      </Col>
    </Row>
  );
}
