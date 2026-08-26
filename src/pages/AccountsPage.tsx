import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  ColorPicker,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Space,
  Spin,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { accountsApi } from "../api/accounts";
import { useAccounts } from "../context/AccountContext";
import { ColorDot } from "../components/ColorDot";
import { pickRandomAccountColor } from "../utils/colors";
import type { AccountInput } from "../api/types";

export function AccountsPage() {
  const { accounts, isLoading } = useAccounts();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<AccountInput>();

  const openCreateModal = () => {
    form.setFieldValue("color", pickRandomAccountColor(accounts.map((account) => account.color)));
    setModalOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: accountsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      setModalOpen(false);
      form.resetFields();
    },
  });

  const removeMutation = useMutation({
    mutationFn: accountsApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["accounts"] }),
  });

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Contas
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Nova conta
        </Button>
      </Row>

      {isLoading ? (
        <Spin />
      ) : accounts.length === 0 ? (
        <Empty description="Nenhuma conta ainda" />
      ) : (
        <Space orientation="vertical" size={8} style={{ width: "100%" }}>
          {accounts.map((account) => (
            <div key={account.id} className="list-row">
              <ColorDot color={account.color} size={28} />
              <span style={{ flex: 1, fontWeight: 500 }}>{account.name}</span>
              <Popconfirm
                title="Excluir conta?"
                description="Todos os records e parcelas dessa conta serão excluídos junto."
                onConfirm={() => removeMutation.mutate(account.id)}
              >
                <Button danger type="text">
                  Excluir
                </Button>
              </Popconfirm>
            </div>
          ))}
        </Space>
      )}

      <Modal
        title="Nova conta"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Nome" rules={[{ required: true }]}>
            <Input placeholder="Ex: Pessoal" />
          </Form.Item>
          <Form.Item
            name="color"
            label="Cor"
            rules={[{ required: true }]}
            getValueFromEvent={(color) => (typeof color === "string" ? color : color.toHexString())}
          >
            <ColorPicker format="hex" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
