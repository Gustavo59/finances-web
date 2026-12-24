import { Component, type ReactNode } from "react";
import { Button, Result } from "antd";
import { errorText } from "../api/errors";

/** Shown instead of a page that broke or whose data never came (see
 * queryClient.ts), so a failure never reads as "nothing here" or R$ 0,00.
 * Reloading is the retry: it also covers a chunk that failed to download,
 * which React.lazy never asks for again. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <Result
        status="warning"
        title="Não deu para carregar"
        subTitle={errorText(this.state.error)}
        extra={
          <Button type="primary" onClick={() => window.location.reload()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }
}
