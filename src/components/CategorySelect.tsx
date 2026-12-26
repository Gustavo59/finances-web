import { useQuery } from "@tanstack/react-query";
import { type SelectProps } from "antd";
import { Select } from "./Select";
import { categoriesApi } from "../api/categories";
import { matchesSearch } from "../utils/text";

/** Picks a category by typing part of its name, accents aside. */
export function CategorySelect(props: Omit<SelectProps<string>, "options">) {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
    throwOnError: false,
  }).data;
  return (
    <Select<string>
      allowClear
      showSearch={{
        filterOption: (input, option) => matchesSearch(String(option?.label ?? ""), input),
      }}
      placeholder="Digite para buscar"
      options={categories?.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
      optionRender={(option) => (
        <span>
          <span className="dot" style={{ background: option.data.color, marginRight: 8 }} />
          {option.label}
        </span>
      )}
      {...props}
    />
  );
}
