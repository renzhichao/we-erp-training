import { Alert } from 'antd';

export default function AuditLogListPage() {
  return (
    <div>
      <Alert
        message="审计日志模块"
        description="此页面将在 Phase 2 中完整实现。当前为基础占位，后续将支持操作日志的搜索、筛选和导出功能。"
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />
    </div>
  );
}
