import { Select, Spin } from 'antd';
import { useState, useRef, useCallback, useEffect } from 'react';
import type { DefaultOptionType } from 'antd/es/select';
import request from '@/services/request';

export interface MaterialOption {
  value: string;
  label: string;
  code: string;
  name: string;
  price?: number;
  status?: string;
}

export interface MaterialSearchSelectProps {
  value?: string;
  onChange?: (value: string, option?: MaterialOption) => void;
  placeholder?: string;
  disabled?: boolean;
  debounceMs?: number;
  materialData?: MaterialOption;
}

export function MaterialSearchSelect({ value, onChange, placeholder = '搜索饰品（编码/名称）', disabled = false, debounceMs = 300, materialData }: MaterialSearchSelectProps) {
  const [options, setOptions] = useState<MaterialOption[]>([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchMaterials = useCallback(async (keyword: string) => {
    if (!keyword || keyword.length < 1) {
      setOptions([]);
      return;
    }
    setLoading(true);
    try {
      const res = await request.get('/inventory/materials', {
        params: { keyword, pageSize: 20 },
      });
      const items: MaterialOption[] = (res.data.items || []).map((item: Record<string, unknown>) => ({
        value: item.id,
        label: `${item.code} - ${item.name}`,
        code: item.code,
        name: item.name,
        price: item.price,
        status: item.status,
      }));
      setOptions(items);
    } catch {
      setOptions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSearch = (keyword: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      searchMaterials(keyword);
    }, debounceMs);
  };

  const handleChange = (val: string, option?: DefaultOptionType | DefaultOptionType[]) => {
    const opt = Array.isArray(option) ? option[0] : option;
    const materialOpt: MaterialOption | undefined = opt
      ? {
          value: opt.value as string,
          label: opt.label as string,
          code: (opt as unknown as Record<string, unknown>).code as string,
          name: (opt as unknown as Record<string, unknown>).name as string,
          price: (opt as unknown as Record<string, unknown>).price as number,
          status: (opt as unknown as Record<string, unknown>).status as string,
        }
      : undefined;
    onChange?.(val, materialOpt);
  };

  const mergedOptions = materialData && !options.some((o) => o.value === materialData.value)
    ? [materialData, ...options]
    : options;

  return (
    <Select
      value={value}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      showSearch
      filterOption={false}
      onSearch={handleSearch}
      notFoundContent={loading ? <Spin size="small" /> : null}
      options={mergedOptions}
      style={{ width: '100%' }}
      allowClear
    />
  );
}
