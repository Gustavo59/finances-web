import { Button, Tag } from "antd";

export interface ActiveFilter {
  key: string;
  label: string;
  onRemove: () => void;
}

/** What a list is narrowed by, right above it: each filter has its own "x". */
export function ActiveFilters({
  filters,
  onClear,
}: {
  filters: (ActiveFilter | false)[];
  onClear: () => void;
}) {
  const on = filters.filter((f) => f !== false);
  if (on.length === 0) return null;
  return (
    <div className="active-filters" role="group" aria-label="Filtros ligados">
      {on.map(({ key, label, onRemove }) => (
        <Tag
          key={key}
          closable={{ "aria-label": `Tirar o filtro ${label}` }}
          onClose={(e) => {
            e.preventDefault();
            onRemove();
          }}
        >
          {label}
        </Tag>
      ))}
      <Button type="text" size="small" onClick={onClear}>
        Limpar
      </Button>
    </div>
  );
}
