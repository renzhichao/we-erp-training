import { Upload, Modal, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useState } from 'react';
import request from '@/services/request';

interface ImageUploadProps {
  entityType: string;
  entityId: string;
  maxCount?: number;
}

const ImageUpload: React.FC<ImageUploadProps> = ({ entityType, entityId, maxCount = 20 }) => {
  const [fileList, setFileList] = useState<any[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');

  const uploadProps = {
    action: '/api/v1/upload',
    data: { entityType, entityId },
    listType: 'picture-card' as const,
    fileList,
    maxCount,
    multiple: true,
    accept: '.jpg,.jpeg,.png,.webp',
    onChange: ({ fileList: newFileList }: { fileList: any[] }) => setFileList(newFileList),
    onPreview: async (file: any) => {
      setPreviewImage(file.url || file.thumbUrl || '');
      setPreviewOpen(true);
    },
    onRemove: async (file: any) => {
      await request.delete(`/api/v1/upload/${file.response?.id || file.uid}`);
    },
    beforeUpload: (file: File) => {
      const isAllowed = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
      if (!isAllowed) {
        message.error('只支持 JPG/PNG/WebP 格式');
        return Upload.LIST_IGNORE;
      }
      const isLt10M = file.size / 1024 / 1024 < 10;
      if (!isLt10M) {
        message.error('文件大小不能超过 10MB');
        return Upload.LIST_IGNORE;
      }
      return true;
    },
  };

  return (
    <>
      <Upload {...uploadProps}>
        {fileList.length >= maxCount ? null : (
          <div><PlusOutlined /><div style={{ marginTop: 8 }}>上传</div></div>
        )}
      </Upload>
      <Modal open={previewOpen} footer={null} onCancel={() => setPreviewOpen(false)}>
        <img alt="preview" style={{ width: '100%' }} src={previewImage} />
      </Modal>
    </>
  );
};

export default ImageUpload;
