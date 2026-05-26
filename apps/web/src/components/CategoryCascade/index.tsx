import { Cascader, Spin } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { DefaultOptionType } from 'antd/es/cascader';
import request from '@/services/request';

export interface CategoryNode {
  id: string;
  name: string;
  code: string;
  level: number;
  children?: CategoryNode[];
}

export interface CategoryCascadeProps {
  value?: string[];
  onChange?: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowParentOnly?: boolean;
}

function toOptions(nodes: CategoryNode[]): DefaultOptionType[] {
  return nodes.map((node) => ({
    value: node.id,
    label: `${node.name} (${node.code})`,
    children: node.children ? toOptions(node.children) : undefined,
  }));
}

export function CategoryCascade({ value, onChange, placeholder = '选择分类', disabled = false, allowParentOnly = false }: CategoryCascadeProps) {
  const [options, setOptions] = useState<DefaultOptionType[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await request.get<CategoryNode[]>('/base/categories/tree');
      setOptions(toOptions(res.data));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  if (loading) {
    return <Spin size="small" />;
  }

  return (
    <Cascader
      value={value}
      onChange={(val) => onChange?.(val as string[])}
      options={options}
      placeholder={error ? '加载失败' : placeholder}
      disabled={disabled}
      changeOnSelect={allowParentOnly}
      style={{ width: '100%' }}
      showSearch={{
        filter: (inputValue, path) =>
          path.some((option) => (option.label as string).toLowerCase().includes(inputValue.toLowerCase())),
      }}
    />
  );
}
