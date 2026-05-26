import { PageContainer, ProTable } from '@ant-design/pro-components';
import { Card, Row, Col, Select, Input, Button, Checkbox, Space, message } from 'antd';
import { DownloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useState, useRef } from 'react';
import type { ProColumns, ActionType } from '@ant-design/pro-components';
import { reportService } from '@/services/report.service';
import type { InventoryDetailItem } from '@/services/report.service';

interface ColumnGroup {
  key: string;
  label: string;
  columns: ProColumns<InventoryDetailItem>[];
}

const columnGroups: ColumnGroup[] = [
  {
    key: 'basic',
    label: '基本信息',
    columns: [
      { title: '饰品编码', dataIndex: 'code', width: 130, fixed: 'left' },
      { title: '条码', dataIndex: 'barcode', width: 120 },
      { title: '名称', dataIndex: 'name', width: 120 },
      { title: '大类', dataIndex: 'category', width: 80 },
      { title: '小类', dataIndex: 'subCategory', width: 80 },
      { title: '材质', dataIndex: 'material', width: 80 },
      { title: '成色', dataIndex: 'purity', width: 70 },
      { title: '重量(g)', dataIndex: 'weight', width: 80 },
      { title: '手寸/尺寸', dataIndex: 'size', width: 90 },
      { title: '颜色', dataIndex: 'color', width: 70 },
      { title: '性别', dataIndex: 'gender', width: 60 },
    ],
  },
  {
    key: 'gemstone',
    label: '宝石信息',
    columns: [
      { title: '宝石类型', dataIndex: 'gemType', width: 90 },
      { title: '主石名称', dataIndex: 'mainGemName', width: 100 },
      { title: '主石重量', dataIndex: 'mainGemWeight', width: 90 },
      { title: '主石数量', dataIndex: 'mainGemCount', width: 80 },
      { title: '副石名称', dataIndex: 'subGemName', width: 100 },
      { title: '副石重量', dataIndex: 'subGemWeight', width: 90 },
      { title: '副石数量', dataIndex: 'subGemCount', width: 80 },
      { title: '鉴定机构', dataIndex: 'lab', width: 120 },
    ],
  },
  {
    key: 'pricing',
    label: '价格信息',
    columns: [
      { title: '成本价', dataIndex: 'costPrice', valueType: 'money', width: 100 },
      { title: '零售价', dataIndex: 'retailPrice', valueType: 'money', width: 100 },
      { title: '批发价', dataIndex: 'wholesalePrice', valueType: 'money', width: 100 },
      { title: '金价', dataIndex: 'goldPrice', valueType: 'money', width: 90 },
      { title: '工费', dataIndex: 'laborCost', valueType: 'money', width: 90 },
      { title: '其他费用', dataIndex: 'otherCost', valueType: 'money', width: 90 },
      { title: '总成本', dataIndex: 'totalCost', valueType: 'money', width: 100 },
    ],
  },
  {
    key: 'inventory',
    label: '库存信息',
    columns: [
      { title: '仓库', dataIndex: 'warehouse', width: 90 },
      { title: '库位', dataIndex: 'location', width: 100 },
      { title: '库存数量', dataIndex: 'stockQty', width: 90 },
      { title: '可用数量', dataIndex: 'availableQty', width: 90 },
      { title: '锁定数量', dataIndex: 'lockedQty', width: 90 },
      { title: '在途数量', dataIndex: 'inTransitQty', width: 90 },
      { title: '安全库存', dataIndex: 'safetyStock', width: 90 },
      { title: '库存金额', dataIndex: 'stockAmount', valueType: 'money', width: 110 },
      { title: '盘点差异', dataIndex: 'diffQty', width: 80 },
    ],
  },
  {
    key: 'supplier',
    label: '供应商与采购',
    columns: [
      { title: '供应商', dataIndex: 'supplier', width: 120 },
      { title: '供应商编码', dataIndex: 'supplierCode', width: 110 },
      { title: '采购日期', dataIndex: 'purchaseDate', valueType: 'date', width: 100 },
      { title: '采购单号', dataIndex: 'purchaseOrderNo', width: 130 },
      { title: '采购数量', dataIndex: 'purchaseQty', width: 90 },
      { title: '采购价格', dataIndex: 'purchasePrice', valueType: 'money', width: 100 },
      { title: '入库日期', dataIndex: 'inboundDate', valueType: 'date', width: 100 },
      { title: '入库单号', dataIndex: 'inboundNo', width: 130 },
    ],
  },
  {
    key: 'sales',
    label: '销售信息',
    columns: [
      { title: '最后销售日期', dataIndex: 'lastSaleDate', valueType: 'date', width: 110 },
      { title: '销售次数', dataIndex: 'saleCount', width: 80 },
      { title: '最后售价', dataIndex: 'lastSalePrice', valueType: 'money', width: 100 },
      { title: '累计销售额', dataIndex: 'totalSales', valueType: 'money', width: 110 },
      { title: '客户', dataIndex: 'customer', width: 100 },
      { title: '销售单号', dataIndex: 'saleOrderNo', width: 130 },
      { title: '销售日期', dataIndex: 'saleDate', valueType: 'date', width: 100 },
    ],
  },
  {
    key: 'attr',
    label: '属性与管理',
    columns: [
      { title: '系列', dataIndex: 'series', width: 80 },
      { title: '款式', dataIndex: 'style', width: 80 },
      { title: '风格', dataIndex: 'designStyle', width: 80 },
      { title: '标签', dataIndex: 'tag', width: 80 },
      { title: '镶法', dataIndex: 'setting', width: 70 },
      { title: '链长', dataIndex: 'chainLength', width: 70 },
      { title: '链型', dataIndex: 'chainType', width: 70 },
      { title: '扣型', dataIndex: 'claspType', width: 70 },
      { title: '证书编号', dataIndex: 'certNo', width: 130 },
      { title: '证书类型', dataIndex: 'certType', width: 90 },
    ],
  },
  {
    key: 'status',
    label: '状态信息',
    columns: [
      { title: '状态', dataIndex: 'status', width: 70 },
      { title: '质检状态', dataIndex: 'qcStatus', width: 80 },
      { title: '上架状态', dataIndex: 'shelfStatus', width: 80 },
      { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', width: 160 },
      { title: '更新时间', dataIndex: 'updatedAt', valueType: 'dateTime', width: 160 },
      { title: '操作人', dataIndex: 'operator', width: 80 },
    ],
  },
];

export default function InventoryDetailPage() {
  const actionRef = useRef<ActionType>();
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [visibleGroups, setVisibleGroups] = useState<Set<string>>(new Set(columnGroups.map(g => g.key)));
  const [exporting, setExporting] = useState(false);

  const toggleGroup = (key: string) => {
    setVisibleGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const columns = columnGroups
    .filter(g => visibleGroups.has(g.key))
    .flatMap(g => g.columns);

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExporting(true);
    try {
      const res = await reportService.export('inventory-detail', { ...filters, format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `库存明细_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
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
            <Select
              placeholder="分类"
              allowClear
              style={{ width: 120 }}
              onChange={(val) => setFilters(prev => ({ ...prev, category: val }))}
            />
          </Col>
          <Col>
            <Select
              placeholder="仓库"
              allowClear
              style={{ width: 120 }}
              onChange={(val) => setFilters(prev => ({ ...prev, warehouse: val }))}
            />
          </Col>
          <Col>
            <Select
              placeholder="状态"
              allowClear
              style={{ width: 120 }}
              onChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
            />
          </Col>
          <Col>
            <Input
              placeholder="搜索关键词"
              prefix={<SearchOutlined />}
              style={{ width: 200 }}
              onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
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
        <Row style={{ marginTop: 12 }}>
          <Col>
            <Space size={[0, 8]} wrap>
              <span style={{ fontSize: 13, color: '#8c8c8c', marginRight: 8 }}>列分组:</span>
              {columnGroups.map(g => (
                <Checkbox
                  key={g.key}
                  checked={visibleGroups.has(g.key)}
                  onChange={() => toggleGroup(g.key)}
                >
                  {g.label}
                  <span style={{ color: '#8c8c8c', fontSize: 12, marginLeft: 4 }}>
                    ({g.columns.length}列)
                  </span>
                </Checkbox>
              ))}
            </Space>
          </Col>
        </Row>
      </Card>
      <ProTable<InventoryDetailItem>
        actionRef={actionRef}
        columns={columns}
        request={async (params) => {
          const res = await reportService.getInventoryDetail({ ...filters, ...params });
          return { data: res.data?.items || res.data || [], success: true, total: res.data?.total || 0 };
        }}
        rowKey="id"
        search={false}
        pagination={{ pageSize: 20, showSizeChanger: true }}
        scroll={{ x: columns.length * 100 }}
        toolBarRender={() => []}
      />
    </PageContainer>
  );
}
