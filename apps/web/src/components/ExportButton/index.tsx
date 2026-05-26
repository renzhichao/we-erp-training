import { Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useExport } from '@/hooks/useExport';

interface ExportButtonProps {
  url: string;
  params?: Record<string, any>;
  filename?: string;
  type?: 'primary' | 'default' | 'dashed';
  children?: React.ReactNode;
}

const ExportButton: React.FC<ExportButtonProps> = ({ url, params, filename, type = 'default', children }) => {
  const { exporting, doExport } = useExport();
  return (
    <Button
      icon={<DownloadOutlined />}
      type={type}
      loading={exporting}
      onClick={() => doExport(url, params, filename)}
    >
      {children || '导出'}
    </Button>
  );
};

export default ExportButton;
