import { Modal, Tree, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import type { Role } from '@/types/system';
import type { DataNode } from 'antd/es/tree';
import { getPermissionTree, assignPermissions } from '@/services/system.service';

interface PermissionAssignProps {
  visible: boolean;
  role: Role | null;
  onCancel: () => void;
  onSuccess: () => void;
}

function toTreeData(
  nodes: { id: string; name: string; children?: any[] }[],
): DataNode[] {
  return nodes.map((node) => ({
    title: node.name,
    key: node.id,
    children: node.children ? toTreeData(node.children) : [],
  }));
}

export default function PermissionAssign({
  visible,
  role,
  onCancel,
  onSuccess,
}: PermissionAssignProps) {
  const [treeData, setTreeData] = useState<DataNode[]>([]);
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && role) {
      setLoading(true);
      getPermissionTree()
        .then((nodes) => {
          setTreeData(toTreeData(nodes));
          setCheckedKeys(role.permissions.map((p) => p.id));
        })
        .finally(() => setLoading(false));
    }
  }, [visible, role]);

  const handleSave = async () => {
    if (!role) return;
    setSaving(true);
    try {
      await assignPermissions(role.id, checkedKeys);
      message.success('权限分配成功');
      onSuccess();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`权限分配 - ${role?.name}`}
      open={visible}
      onOk={handleSave}
      onCancel={onCancel}
      confirmLoading={saving}
      width={500}
      destroyOnClose
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : (
        <Tree
          checkable
          defaultExpandAll
          treeData={treeData}
          checkedKeys={checkedKeys}
          onCheck={(keys) => setCheckedKeys(keys as string[])}
        />
      )}
    </Modal>
  );
}
