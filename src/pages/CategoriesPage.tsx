import { useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  ColorPicker,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { categoriesApi } from "../api/categories";
import { subcategoriesApi } from "../api/subcategories";
import { ColorDot } from "../components/ColorDot";
import { IconPicker } from "../components/IconPicker";
import { pickRandomAccountColor } from "../utils/colors";
import type { Category, CategoryInput, Subcategory, SubcategoryInput } from "../api/types";

/** Categories management: a Category (e.g. "Hobby") is the color + top
 * group; each Subcategory (e.g. "Mangás", "Vinil") is a distinct leaf under
 * it, sharing the category's color but free to have its own icon.
 * Transactions pick a subcategory when they want that level of detail, or
 * the bare category when they don't — see the API's `resolve_category_id`.
 */
export function CategoriesPage() {
  const queryClient = useQueryClient();

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryForm] = Form.useForm<CategoryInput>();

  const [subcategoryModalOpen, setSubcategoryModalOpen] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState<Subcategory | null>(null);
  const [subcategoryForm] = Form.useForm<SubcategoryInput>();

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list });
  const subcategoriesQuery = useQuery({
    queryKey: ["subcategories"],
    queryFn: () => subcategoriesApi.list(),
  });

  const subcategoriesByCategory = useMemo(() => {
    const map = new Map<string, Subcategory[]>();
    for (const sub of subcategoriesQuery.data ?? []) {
      if (!map.has(sub.category_id)) map.set(sub.category_id, []);
      map.get(sub.category_id)!.push(sub);
    }
    return map;
  }, [subcategoriesQuery.data]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["subcategories"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const saveCategoryMutation = useMutation({
    mutationFn: (values: CategoryInput) =>
      editingCategory
        ? categoriesApi.update(editingCategory.id, values)
        : categoriesApi.create(values),
    onSuccess: () => {
      invalidateAll();
      setCategoryModalOpen(false);
    },
  });

  const removeCategoryMutation = useMutation({
    mutationFn: categoriesApi.remove,
    onSuccess: invalidateAll,
  });

  const saveSubcategoryMutation = useMutation({
    mutationFn: (values: SubcategoryInput) =>
      editingSubcategory
        ? subcategoriesApi.update(editingSubcategory.id, values)
        : subcategoriesApi.create(values),
    onSuccess: () => {
      invalidateAll();
      setSubcategoryModalOpen(false);
    },
  });

  const removeSubcategoryMutation = useMutation({
    mutationFn: subcategoriesApi.remove,
    onSuccess: invalidateAll,
  });

  function openCreateCategory() {
    setEditingCategory(null);
    categoryForm.resetFields();
    categoryForm.setFieldValue(
      "color",
      pickRandomAccountColor((categoriesQuery.data ?? []).map((c) => c.color)),
    );
    setCategoryModalOpen(true);
  }

  function openEditCategory(category: Category) {
    setEditingCategory(category);
    categoryForm.setFieldsValue(category);
    setCategoryModalOpen(true);
  }

  function openCreateSubcategory(categoryId: string) {
    setEditingSubcategory(null);
    subcategoryForm.resetFields();
    subcategoryForm.setFieldsValue({ category_id: categoryId });
    setSubcategoryModalOpen(true);
  }

  function openEditSubcategory(subcategory: Subcategory) {
    setEditingSubcategory(subcategory);
    subcategoryForm.setFieldsValue(subcategory);
    setSubcategoryModalOpen(true);
  }

  const isLoading = categoriesQuery.isLoading || subcategoriesQuery.isLoading;

  return (
    <div>
      <PageHeader
        title="Categorias"
        subtitle="Organize os gastos em categorias e subcategorias, com cor e ícone."
        actions={
          <>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateCategory}>
              Nova categoria
            </Button>
          </>
        }
      />

      {isLoading ? (
        <Spin />
      ) : (categoriesQuery.data?.length ?? 0) === 0 ? (
        <Empty description="Nenhuma categoria ainda" />
      ) : (
        <Space orientation="vertical" size={16} style={{ width: "100%" }}>
          {categoriesQuery.data!.map((category) => (
            <div key={category.id}>
              <div className="list-row">
                {category.icon ? (
                  <span style={{ fontSize: 20, width: 28, textAlign: "center" }}>
                    {category.icon}
                  </span>
                ) : (
                  <ColorDot color={category.color} size={24} />
                )}
                <span style={{ flex: 1, fontWeight: 600 }}>{category.name}</span>
                <Button size="small" onClick={() => openCreateSubcategory(category.id)}>
                  + Subcategoria
                </Button>
                <Button size="small" onClick={() => openEditCategory(category)}>
                  Editar
                </Button>
                <Popconfirm
                  title="Excluir categoria?"
                  description="As subcategorias dela também são excluídas. Transações que usavam essa categoria ou suas subcategorias ficam sem categoria — não são apagadas."
                  onConfirm={() => removeCategoryMutation.mutate(category.id)}
                >
                  <Button size="small" danger>
                    Excluir
                  </Button>
                </Popconfirm>
              </div>

              <Space
                orientation="vertical"
                size={4}
                style={{ width: "100%", marginTop: 4, paddingLeft: 40 }}
              >
                {(subcategoriesByCategory.get(category.id) ?? []).map((sub) => (
                  <div key={sub.id} className="list-row" style={{ background: "#fafafa" }}>
                    <ColorDot color={category.color} size={10} />
                    {sub.icon && <span style={{ fontSize: 16 }}>{sub.icon}</span>}
                    <span style={{ flex: 1 }}>{sub.name}</span>
                    <Button size="small" onClick={() => openEditSubcategory(sub)}>
                      Editar
                    </Button>
                    <Popconfirm
                      title="Excluir subcategoria?"
                      description="Transações que a usavam ficam só com a categoria — não são apagadas."
                      onConfirm={() => removeSubcategoryMutation.mutate(sub.id)}
                    >
                      <Button size="small" danger>
                        Excluir
                      </Button>
                    </Popconfirm>
                  </div>
                ))}
              </Space>
            </div>
          ))}
        </Space>
      )}

      <Modal
        title={editingCategory ? "Editar categoria" : "Nova categoria"}
        open={categoryModalOpen}
        onCancel={() => setCategoryModalOpen(false)}
        onOk={() => categoryForm.submit()}
        confirmLoading={saveCategoryMutation.isPending}
      >
        <Form
          form={categoryForm}
          layout="vertical"
          onFinish={(values) => saveCategoryMutation.mutate(values)}
        >
          <Form.Item name="name" label="Nome" rules={[{ required: true }]}>
            <Input placeholder="Ex: Hobby" />
          </Form.Item>
          <Form.Item
            name="color"
            label="Cor"
            rules={[{ required: true }]}
            getValueFromEvent={(color) => (typeof color === "string" ? color : color.toHexString())}
          >
            <ColorPicker format="hex" />
          </Form.Item>
          <Form.Item name="icon" label="Ícone (opcional)">
            <IconPicker />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingSubcategory ? "Editar subcategoria" : "Nova subcategoria"}
        open={subcategoryModalOpen}
        onCancel={() => setSubcategoryModalOpen(false)}
        onOk={() => subcategoryForm.submit()}
        confirmLoading={saveSubcategoryMutation.isPending}
      >
        <Form
          form={subcategoryForm}
          layout="vertical"
          onFinish={(values) => saveSubcategoryMutation.mutate(values)}
        >
          <Form.Item name="category_id" label="Categoria" rules={[{ required: true }]}>
            <Select
              placeholder="Selecione a categoria"
              options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Form.Item>
          <Form.Item name="name" label="Nome" rules={[{ required: true }]}>
            <Input placeholder="Ex: Mangás" />
          </Form.Item>
          <Form.Item name="icon" label="Ícone (opcional)">
            <IconPicker />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
