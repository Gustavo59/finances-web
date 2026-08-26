import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  ColorPicker,
  Empty,
  Form,
  Input,
  Listy,
  Modal,
  Popconfirm,
  Row,
  Spin,
  Tag,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { accountsApi } from "../api/accounts";
import { useAccounts } from "../context/AccountContext";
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
        <Listy
          items={accounts}
          rowKey="id"
          itemRender={(account) => (
            <Row
              justify="space-between"
              align="middle"
              style={{ padding: "12px 0", borderBottom: "1px solid #f0f0f0" }}
            >
              <Row align="middle" gutter={12}>
                <Tag color={account.color} style={{ width: 24, height: 24 }}>
                  &nbsp;
                </Tag>
                <span>{account.name}</span>
              </Row>
              <Popconfirm
                title="Excluir conta?"
                description="Todos os records e parcelas dessa conta serão excluídos junto."
                onConfirm={() => removeMutation.mutate(account.id)}
              >
                <Button danger type="link">
                  Excluir
                </Button>
              </Popconfirm>
            </Row>
          )}
        />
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
