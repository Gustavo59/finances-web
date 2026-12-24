import { Button, message } from "antd";

/** "Excluída · Desfazer": what was just done, with a few seconds to take it back. */
export function undoMessage(text: string, undo: () => void) {
  const key = `undo-${Date.now()}`;
  void message.open({
    key,
    type: "success",
    duration: 8,
    content: (
      <>
        {text} ·{" "}
        <Button
          type="link"
          size="small"
          style={{ padding: 0 }}
          onClick={() => {
            message.destroy(key);
            undo();
          }}
        >
          Desfazer
        </Button>
      </>
    ),
  });
}
