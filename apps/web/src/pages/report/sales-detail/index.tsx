import { PageContainer, ProTable, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, DatePicker, Select, Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useState, useRef } from 'react';
import type { ProColumns, ActionType } from '@ant-design/pro-components';
import { reportService } from '@/services/report.service';
import type { SalesDetailItem } from '@/services/report.service';

const { RangePicker } = DatePicker;

const columns: ProColumns<SalesDetailItem>[] = [
  { title: '日期', dataIndex: 'date', valueType: 'date', width: 100 },
  { title: '单据编号', dataIndex: 'code', width: 140 },
  { title: '饰品名称', dataIndex: 'name', width: 120 },
  { title: '大类', dataIndex: 'category', width: 80 },
  { title: '小类', dataIndex: 'subCategory', width: 80 },
  { title: '客商', dataIndex: 'vendor', width: 120 },
  { title: '数量', dataIndex: 'quantity', width: 60 },
  { title: '单价', dataIndex: 'unitPrice', valueType: 'money', width: 100 },
  { title: '金额', dataIndex: 'totalPrice', valueType: 'money', width: 110 },
  { title: '成本', dataIndex: 'cost', valueType: 'money', width: 100 },
  { title: '利润', dataIndex: 'profit', valueType: 'money', width: 100 },
  { title: '材质', dataIndex: 'material', width: 80 },
  { title: '重量(g)', dataIndex: 'weight', width: 80 },
  { title: '成色', dataIndex: 'purity', width: 70 },
  { title: '手寸/尺寸', dataIndex: 'size', width: 90 },
  { title: '颜色', dataIndex: 'color', width: 70 },
  { title: '证书编号', dataIndex: 'certificate', width: 130 },
  { title: '销售人员', dataIndex: 'salesMan', width: 90 },
  { title: '仓库', dataIndex: 'warehouse', width: 90 },
  { title: '状态', dataIndex: 'status', width: 70 },
  { title: '备注', dataIndex: 'remark', width: 150, ellipsis: true },
  { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', width: 160 },
];

export default function SalesDetailPage() {
  const actionRef = useRef<ActionType>();
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [exporting, setExporting] = useState(false);

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExporting(true);
    try {
      const res = await reportService.export('sales-detail', { ...filters, format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `销售明细_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    } finally {
      setExporting(false);
    }
  };

  return (
    <PageContainer>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          <Col>
            <RangePicker
              onChange={(dates) => setFilters(prev => ({
                ...prev,
                startDate: dates?.[0]?.format('YYYY-MM-DD'),
                endDate: dates?.[1]?.format('YYYY-MM-DD'),
              }))}
            />
          </Col>
          <Col>
            <Select
              placeholder="客商"
              allowClear
              style={{ width: 150 }}
              onChange={(val) => setFilters(prev => ({ ...prev, vendor: val }))}
            />
          </Col>
          <Col>
            <Select
              placeholder="分类"
              allowClear
              style={{ width: 150 }}
              onChange={(val) => setFilters(prev => ({ ...prev, category: val }))}
            />
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={() => handleExport('excel')}
              loading={exporting}
            >
              导出 Excel
            </Button>
          </Col>
          <Col>
            <Button
              icon={<DownloadOutlined />}
              onClick={() => handleExport('pdf')}
              loading={exporting}
            >
              导出 PDF
            </Button>
          </Col>
        </Row>
      </Card>
      <ProCard>
        <ProTable<SalesDetailItem>
          actionRef={actionRef}
          columns={columns}
          request={async (params) => {
            const res = await reportService.getSalesDetail({ ...filters, ...params });
            return { data: res.data?.items || res.data || [], success: true, total: res.data?.total || 0 };
          }}
          rowKey="id"
          search={false}
          pagination={{ pageSize: 20, showSizeChanger: true }}
          scroll={{ x: 2000 }}
          toolBarRender={() => []}
        />
      </ProCard>
    </PageContainer>
  );
}
