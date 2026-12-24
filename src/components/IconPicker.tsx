import { useState } from "react";
import { Button, Input, Popover } from "antd";

/** A curated emoji grid plus a manual text input, for whenever a curated
 * option isn't enough (paste any emoji). Deliberately not a full icon
 * library like Wallet's SVG set — this app's categories are a small,
 * fully custom set, so a plain emoji is enough to stay scannable. */
const EMOJI_OPTIONS = [
  "🍔", "🍕", "☕", "🍺", "🛒", "🛍️", "👕", "💊",
  "🏠", "🔧", "⚡", "📱", "💻", "🌐", "🚗", "⛽",
  "🚌", "🚕", "✈️", "🎮", "📚", "🎵", "💿", "🎨",
  "🎬", "⚽", "🏋️", "💅", "🐾", "🎁", "💰", "💳",
  "🏦", "📈", "🧾", "🩺", "🎓", "🧳", "🍿", "🎉",
  "🐶", "🐱", "🌱", "🔥", "❤️", "⭐", "📦", "🧹",
]; // prettier-ignore

export function IconPicker({
  value,
  onChange = () => {},
}: {
  value?: string | null;
  onChange?: (icon: string | null) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomLeft"
      content={
        <div style={{ width: 260 }}>
          <Input
            placeholder="Cole um emoji"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value || null)}
            style={{ marginBottom: 8 }}
            maxLength={4}
          />
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: 4, maxHeight: 180, overflowY: "auto" }}
          >
            {EMOJI_OPTIONS.map((emoji) => (
              <Button
                key={emoji}
                onClick={() => {
                  onChange(emoji);
                  setOpen(false);
                }}
                style={{ fontSize: 18, padding: 0, width: 36, height: 36 }}
              >
                {emoji}
              </Button>
            ))}
          </div>
        </div>
      }
    >
      <Button style={{ fontSize: 18, width: 48 }} aria-label="Escolher ícone">
        {value || "＋"}
      </Button>
    </Popover>
  );
}
