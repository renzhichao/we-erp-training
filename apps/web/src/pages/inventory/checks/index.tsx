import {
  PlusOutlined, SearchOutlined, ArrowLeftOutlined,
  ScanOutlined, CheckCircleOutlined, EyeOutlined,
} from '@ant-design/icons';
import {
  Card, Table, Button, Select, Space, Input,
  Popconfirm, message, Modal, Row, Col, Statistic,
  InputNumber, Descriptions, Tag,
} from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { PaginatedResult } from '@/types/system';
import * as inventoryService from '@/services/inventory.service';
import type { StockCheck, StockCheckItem } from '@/services/inventory.service';
import * as baseService from '@/services/base.service';
import type { Warehouse } from '@/types/base';
import { StatusTag, BarcodeScanner } from '@/components';
import type { StatusType } from '@/components/StatusTag';

const STATUS_OPTIONS = [
  { value: 'draft', label: '草稿' },
  { value: 'counting', label: '盘点中' },
  { value: 'comparing', label: '对比中' },
  { value: 'completed', label: '已完成' },
];

export default function StockCheckListPage() {
  const [viewMode, setViewMode] = useState<'list' | 'counting' | 'comparing'>('list');
  const [currentCheck, setCurrentCheck] = useState<StockCheck | null>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<StockCheck>>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({ keyword: '', status: '', warehouseId: '' });
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [createWarehouseId, setCreateWarehouseId] = useState('');
  const [createRemark, setCreateRemark] = useState('');
  const [creating, setCreating] = useState(false);
  const [checkDetail, setCheckDetail] = useState<StockCheck | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [scanBarcode, setScanBarcode] = useState('');
  const [scanQuantity, setScanQuantity] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [comparingAction, setComparingAction] = useState(false);
  const [completing, setCompleting] = useState(false);

  const fetchData = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await inventoryService.stockCheckService.getList({
        page, pageSize,
        keyword: filters.keyword || undefined,
        status: filters.status || undefined,
        warehouseId: filters.warehouseId || undefined,
      });
      setData(result);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const whRes = await baseService.getWarehouses({ page: 1, pageSize: 100 });
        setWarehouses(whRes.items || []);
      } catch (error) {
        console.error('Failed to load warehouses:', error);
      }
    };
    loadOptions();
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const loadDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await inventoryService.stockCheckService.getDetail(id);
      setCheckDetail(detail);
      return detail;
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!createWarehouseId) {
      message.warning('请选择仓库');
      return;
    }
    setCreating(true);
    try {
      const result = await inventoryService.stockCheckService.create({
        warehouseId: createWarehouseId,
        remark: createRemark || undefined,
      });
      message.success('盘点单创建成功');
      setCreateModalVisible(false);
      setCreateWarehouseId('');
      setCreateRemark('');
      setCurrentCheck(result);
      setCheckDetail(result);
      setViewMode('counting');
      fetchData();
    } finally {
      setCreating(false);
    }
  };

  const handleStartCounting = async (id: string) => {
    try {
      await inventoryService.stockCheckService.startCounting(id);
      message.success('已开始盘点');
      const detail = await loadDetail(id);
      setCurrentCheck(detail);
      setViewMode('counting');
      fetchData();
    } catch {
      // handled by interceptor
    }
  };

  const handleScan = async () => {
    if (!currentCheck || !scanBarcode || scanQuantity === null) {
      message.warning('请扫描条码并输入实际数量');
      return;
    }
    if (scanQuantity < 0) {
      message.warning('实际数量不能为负数');
      return;
    }
    setScanning(true);
    try {
      await inventoryService.stockCheckService.scanItem(currentCheck.id, {
        barcode: scanBarcode,
        actualQuantity: scanQuantity,
      });
      message.success('盘点记录已保存');
      setScanBarcode('');
      setScanQuantity(null);
      const detail = await loadDetail(currentCheck.id);
      setCurrentCheck(detail);
    } finally {
      setScanning(false);
    }
  };

  const handleCompare = async (id: string) => {
    setComparingAction(true);
    try {
      await inventoryService.stockCheckService.compare(id);
      message.success('差异对比完成');
      const detail = await loadDetail(id);
      setCurrentCheck(detail);
      setViewMode('comparing');
      fetchData();
    } finally {
      setComparingAction(false);
    }
  };

  const handleComplete = async () => {
    if (!currentCheck) return;
    Modal.confirm({
      title: '完成盘点',
      content: '确认完成盘点后，系统将根据盘点结果自动调整库存（盘盈增加库存、盘亏减少库存）。是否继续？',
      onOk: async () => {
        setCompleting(true);
        try {
          await inventoryService.stockCheckService.complete(currentCheck.id);
          message.success('盘点已完成，库存已自动调整');
          setViewMode('list');
          setCurrentCheck(null);
          setCheckDetail(null);
          fetchData();
        } finally {
          setCompleting(false);
        }
      },
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await inventoryService.stockCheckService.delete(id);
      message.success('删除成功');
      fetchData(data.page, data.pageSize);
    } catch {
      // handled by interceptor
    }
  };

  const enterCountingMode = async (record: StockCheck) => {
    const detail = await loadDetail(record.id);
    setCurrentCheck(detail);
    setViewMode('counting');
  };

  const enterComparingMode = async (record: StockCheck) => {
    const detail = await loadDetail(record.id);
    setCurrentCheck(detail);
    setViewMode('comparing');
  };

  const handleBack = () => {
    setViewMode('list');
    setCurrentCheck(null);
    setCheckDetail(null);
    setScanBarcode('');
    setScanQuantity(null);
  };

  const onBarcodeScan = (barcode: string) => {
    setScanBarcode(barcode);
  };

  const scannedItem = checkDetail?.items?.find(
    item => item.material?.barcode === scanBarcode || item.material?.code === scanBarcode,
  );

  const listColumns = [
    { title: '盘点单号', dataIndex: 'checkNo', width: 160 },
    {
      title: '仓库', key: 'warehouseName', width: 130,
      render: (_: unknown, record: StockCheck) => record.warehouse?.name || '-',
    },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (status: string) => <StatusTag status={status as StatusType} />,
    },
    { title: '总物料数', dataIndex: 'totalItems', width: 100 },
    { title: '已盘数', dataIndex: 'countedItems', width: 100 },
    {
      title: '盘盈', dataIndex: 'excessCount', width: 80,
      render: (v: number) => v > 0 ? <span style={{ color: '#52c41a' }}>{v}</span> : v,
    },
    {
      title: '盘亏', dataIndex: 'shortageCount', width: 80,
      render: (v: number) => v > 0 ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v,
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作', key: 'action', width: 340, fixed: 'right' as const,
      render: (_: unknown, record: StockCheck) => (
        <Space size={4}>
          {record.status === 'draft' && (
            <>
              <Button type="link" size="small" onClick={() => handleStartCounting(record.id)}>
                开始盘点
              </Button>
              <Popconfirm title="确定删除此盘点单吗？" onConfirm={() => handleDelete(record.id)}>
                <Button danger type="link" size="small">删除</Button>
              </Popconfirm>
            </>
          )}
          {record.status === 'counting' && (
            <>
              <Button type="link" size="small" icon={<ScanOutlined />} onClick={() => enterCountingMode(record)}>
                扫码盘点
              </Button>
              <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleCompare(record.id)}>
                差异对比
              </Button>
            </>
          )}
          {record.status === 'comparing' && (
            <Button type="link" size="small" icon={<CheckCircleOutlined />} onClick={() => enterComparingMode(record)}>
              完成盘点
            </Button>
          )}
          {record.status === 'completed' && (
            <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => enterComparingMode(record)}>
              查看
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const diffColumns = [
    { title: '条码', key: 'barcode', width: 130, render: (_: unknown, item: StockCheckItem) => item.material?.barcode || '-' },
    { title: '饰品编码', key: 'code', width: 130, render: (_: unknown, item: StockCheckItem) => item.material?.code || '-' },
    { title: '饰品名称', key: 'name', width: 150, render: (_: unknown, item: StockCheckItem) => item.material?.name || '-' },
    { title: '系统数量', dataIndex: 'systemQuantity', width: 100 },
    { title: '实际数量', dataIndex: 'actualQuantity', width: 100, render: (v: number | null) => v ?? '-' },
    {
      title: '差异', dataIndex: 'difference', width: 100,
      render: (v: number | null) => {
        if (v === null || v === 0) return <span>{v ?? '-'}</span>;
        const color = v > 0 ? '#52c41a' : '#ff4d4f';
        const prefix = v > 0 ? '+' : '';
        return <span style={{ color, fontWeight: 600 }}>{prefix}{v}</span>;
      },
    },
    {
      title: '结果', dataIndex: 'status', width: 100,
      render: (status: string) => {
        if (status === 'matched') return <Tag color="default">匹配</Tag>;
        if (status === 'excess') return <Tag color="green">盘盈</Tag>;
        if (status === 'shortage') return <Tag color="red">盘亏</Tag>;
        return <Tag color="orange">待盘</Tag>;
      },
    },
  ];

  if (viewMode === 'counting' || viewMode === 'comparing') {
    const check = currentCheck || checkDetail;
    if (!check) return null;

    const isCompleted = check.status === 'completed';
    const counted = check.countedItems || 0;
    const total = check.totalItems || 0;
    const pending = total - counted;
    const progressPct = total > 0 ? Math.round((counted / total) * 100) : 0;

    return (
      <Card
        title={
          <Space>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBack} />
            <span>{viewMode === 'counting' ? '扫码盘点' : '差异对比'}</span>
            <StatusTag status={check.status as StatusType} />
            <span style={{ fontSize: 14, fontWeight: 400, color: '#666' }}>
              {check.checkNo} - {check.warehouse?.name}
            </span>
          </Space>
        }
      >
        {viewMode === 'counting' && !isCompleted && (
          <>
            <Row gutter={16} style={{ marginBottom: 24 }}>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="总物料数" value={total} suffix={`(${progressPct}%)`} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="已盘点" value={counted} valueStyle={{ color: '#1890ff' }} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="未盘点" value={pending} valueStyle={{ color: pending > 0 ? '#faad14' : undefined }} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="差异数" value={(check.excessCount || 0) + (check.shortageCount || 0)} valueStyle={{ color: (check.excessCount || 0) + (check.shortageCount || 0) > 0 ? '#ff4d4f' : undefined }} />
                </Card>
              </Col>
            </Row>
            <Card size="small" title="条码扫描" style={{ marginBottom: 24 }}>
              <Row gutter={16} align="middle">
                <Col flex="auto">
                  <BarcodeScanner onScan={onBarcodeScan} />
                </Col>
                <Col>
                  {scannedItem && (
                    <Descriptions size="small" column={4} style={{ marginTop: 12 }}>
                      <Descriptions.Item label="饰品名称">{scannedItem.material?.name}</Descriptions.Item>
                      <Descriptions.Item label="系统数量">{scannedItem.systemQuantity}</Descriptions.Item>
                      <Descriptions.Item label="实际数量">
                        <InputNumber
                          min={0}
                          value={scanQuantity}
                          onChange={(v) => setScanQuantity(v)}
                          style={{ width: 100 }}
                        />
                      </Descriptions.Item>
                      <Descriptions.Item label="操作">
                        <Button type="primary" size="small" loading={scanning} onClick={handleScan}>
                          确认盘点
                        </Button>
                      </Descriptions.Item>
                    </Descriptions>
                  )}
                  {!scannedItem && scanBarcode && (
                    <div style={{ marginTop: 12, color: '#ff4d4f' }}>未找到该条码对应的物料</div>
                  )}
                </Col>
              </Row>
            </Card>
            <Card size="small" title="已盘点物料" extra={
              <Space>
                <Button type="primary" loading={comparingAction} onClick={() => handleCompare(check.id)}>
                  差异对比
                </Button>
              </Space>
            }>
              <Table<StockCheckItem>
                columns={[
                  { title: '条码', key: 'barcode', width: 130, render: (_: unknown, item: StockCheckItem) => item.material?.barcode || '-' },
                  { title: '饰品编码', key: 'code', width: 130, render: (_: unknown, item: StockCheckItem) => item.material?.code || '-' },
                  { title: '饰品名称', key: 'name', width: 150, render: (_: unknown, item: StockCheckItem) => item.material?.name || '-' },
                  { title: '系统数量', dataIndex: 'systemQuantity', width: 100 },
                  { title: '实际数量', dataIndex: 'actualQuantity', width: 100, render: (v: number | null) => v ?? '-' },
                  {
                    title: '状态', dataIndex: 'status', width: 100,
                    render: (status: string) => {
                      if (status === 'pending') return <Tag color="orange">待盘</Tag>;
                      if (status === 'matched') return <Tag color="default">匹配</Tag>;
                      if (status === 'excess') return <Tag color="green">盘盈</Tag>;
                      return <Tag color="red">盘亏</Tag>;
                    },
                  },
                ]}
                dataSource={check.items || []}
                rowKey="id"
                loading={detailLoading}
                size="small"
                pagination={false}
                scroll={{ x: 800 }}
              />
            </Card>
          </>
        )}

        {viewMode === 'counting' && isCompleted && (
          <Card title="盘点已结束" extra={<Button onClick={handleBack}>返回列表</Button>}>
            <Table<StockCheckItem>
              columns={diffColumns}
              dataSource={check.items || []}
              rowKey="id"
              loading={detailLoading}
              size="small"
              pagination={false}
              scroll={{ x: 900 }}
            />
          </Card>
        )}

        {viewMode === 'comparing' && (
          <>
            <Row gutter={16} style={{ marginBottom: 24 }}>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="总物料数" value={total} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="匹配" value={counted - (check.excessCount || 0) - (check.shortageCount || 0)} valueStyle={{ color: '#52c41a' }} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="盘盈" value={check.excessCount || 0} valueStyle={{ color: '#52c41a' }} />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="盘亏" value={check.shortageCount || 0} valueStyle={{ color: '#ff4d4f' }} />
                </Card>
              </Col>
            </Row>
            <Card size="small" title="差异明细" extra={
              !isCompleted ? (
                <Button type="primary" icon={<CheckCircleOutlined />} loading={completing} onClick={handleComplete}>
                  完成盘点
                </Button>
              ) : undefined
            }>
              <Table<StockCheckItem>
                columns={diffColumns}
                dataSource={check.items || []}
                rowKey="id"
                loading={detailLoading}
                size="small"
                pagination={false}
                scroll={{ x: 900 }}
                rowClassName={(item) => {
                  if (item.status === 'excess') return 'row-excess';
                  if (item.status === 'shortage') return 'row-shortage';
                  return '';
                }}
              />
            </Card>
            <style>{`
              .row-excess { background-color: #f6ffed !important; }
              .row-excess:hover > td { background-color: #d9f7be !important; }
              .row-shortage { background-color: #fff2f0 !important; }
              .row-shortage:hover > td { background-color: #ffd8d2 !important; }
            `}</style>
          </>
        )}
      </Card>
    );
  }

  return (
    <>
      <Card
        title="盘点管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
            创建盘点单
          </Button>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索盘点单号"
            allowClear
            style={{ width: 240 }}
            value={filters.keyword}
            onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
            onSearch={() => fetchData(1)}
            enterButton={<SearchOutlined />}
          />
          <Select
            placeholder="状态"
            allowClear
            style={{ width: 120 }}
            value={filters.status || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, status: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={STATUS_OPTIONS}
          />
          <Select
            placeholder="仓库"
            allowClear
            showSearch
            optionFilterProp="children"
            style={{ width: 130 }}
            value={filters.warehouseId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, warehouseId: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={warehouses.map(w => ({ value: w.id, label: w.name }))}
          />
        </div>

        <Table<StockCheck>
          columns={listColumns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            current: data.page,
            pageSize: data.pageSize,
            total: data.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => fetchData(page, pageSize),
          }}
        />
      </Card>

      <Modal
        title="创建盘点单"
        open={createModalVisible}
        onCancel={() => {
          setCreateModalVisible(false);
          setCreateWarehouseId('');
          setCreateRemark('');
        }}
        onOk={handleCreate}
        confirmLoading={creating}
        okText="创建"
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8 }}>选择仓库</div>
          <Select
            placeholder="请选择盘点仓库"
            showSearch
            optionFilterProp="children"
            style={{ width: '100%' }}
            value={createWarehouseId || undefined}
            onChange={(value) => setCreateWarehouseId(value)}
            options={warehouses.map(w => ({ value: w.id, label: w.name }))}
          />
        </div>
        <div>
          <div style={{ marginBottom: 8 }}>备注</div>
          <Input.TextArea
            placeholder="盘点备注（可选）"
            rows={3}
            value={createRemark}
            onChange={(e) => setCreateRemark(e.target.value)}
          />
        </div>
      </Modal>
    </>
  );
}
