import { useState } from 'react';
import { message } from 'antd';
import request from '@/services/request';

interface ImportResult {
  total: number;
  successCount: number;
  failCount: number;
  results: Array<{
    row: number;
    success: boolean;
    errors?: string[];
  }>;
}

export function useImport(url: string) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const doImport = async (file: File) => {
    setLoading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await request.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      const data = res.data as ImportResult;
      setResult(data);
      if (data.failCount === 0) {
        message.success(`导入成功: ${data.successCount} 条记录`);
      } else {
        message.warning(`导入完成: ${data.successCount} 成功, ${data.failCount} 失败`);
      }
      return data;
    } catch (err: any) {
      message.error(err.message || '导入失败');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setLoading(false);
  };

  return { loading, result, doImport, reset };
}
