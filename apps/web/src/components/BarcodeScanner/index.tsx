import { ScanOutlined } from '@ant-design/icons';
import { Input, Button } from 'antd';
import { useEffect, useRef } from 'react';
import type { InputRef } from 'antd';

const SCAN_INTERVAL_THRESHOLD = 50;

export interface BarcodeScannerProps {
  onScan?: (barcode: string) => void;
  placeholder?: string;
  showManualInput?: boolean;
  disabled?: boolean;
  defaultValue?: string;
}

export function BarcodeScanner({ onScan, placeholder = '扫描条码或手动输入', showManualInput = true, disabled = false, defaultValue = '' }: BarcodeScannerProps) {
  const barcodeBuffer = useRef<string[]>([]);
  const lastKeyTime = useRef<number>(0);
  const inputRef = useRef<InputRef>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const now = Date.now();
      const elapsed = now - lastKeyTime.current;
      lastKeyTime.current = now;

      if (e.key === 'Enter') {
        const barcode = barcodeBuffer.current.join('');
        if (barcodeBuffer.current.length > 0) {
          onScan?.(barcode);
          barcodeBuffer.current = [];
          if (inputRef.current) {
            inputRef.current.focus();
          }
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (elapsed <= SCAN_INTERVAL_THRESHOLD || barcodeBuffer.current.length > 0) {
          barcodeBuffer.current.push(e.key);
        }
      } else if (elapsed > SCAN_INTERVAL_THRESHOLD) {
        barcodeBuffer.current = [];
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onScan, disabled]);

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <Button icon={<ScanOutlined />} disabled={disabled} />
      {showManualInput && (
        <Input
          ref={inputRef}
          placeholder={placeholder}
          disabled={disabled}
          defaultValue={defaultValue}
          onPressEnter={(e) => {
            const value = (e.target as HTMLInputElement).value.trim();
            if (value) {
              onScan?.(value);
              (e.target as HTMLInputElement).value = '';
            }
          }}
          style={{ flex: 1 }}
          allowClear
        />
      )}
    </div>
  );
}
