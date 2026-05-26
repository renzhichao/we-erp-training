import { useState } from 'react';
import { message } from 'antd';
import request from '@/services/request';

export function useExport() {
  const [exporting, setExporting] = useState(false);

  const doExport = async (url: string, params: Record<string, any> = {}, filename?: string) => {
    setExporting(true);
    try {
      const res = await request.get(url, {
        params: { ...params, format: 'excel' },
        responseType: 'blob',
      });

      const blob = new Blob([res as unknown as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || `export_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      message.success('导出成功');
    } catch (err: any) {
      message.error(err.message || '导出失败');
      throw err;
    } finally {
      setExporting(false);
    }
  };

  return { exporting, doExport };
}
