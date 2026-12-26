import type { ComponentProps, ReactElement, Ref } from "react";
import { Select as AntSelect, type RefSelectProps, type SelectProps } from "antd";

function PlainInput(props: ComponentProps<"input">) {
  return <input {...props} autoComplete="off" />;
}

const components = { input: PlainInput };

/**
 * antd's Select, minus the `autocomplete="new-password"` it puts on its input:
 * password managers (Bitwarden) take it for a password field.
 */
export function Select<Value = unknown>(
  props: SelectProps<Value> & { ref?: Ref<RefSelectProps> },
): ReactElement {
  return <AntSelect<Value> components={components} {...props} />;
}
