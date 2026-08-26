/** A plain solid-color circle, used wherever an account/category color needs
 * to show as a swatch. Deliberately not antd's `Tag` — with a custom hex
 * `color`, Tag defaults to a "filled" variant that renders the background at
 * 95% lightness (a near-white wash, not the actual color) and carries its
 * own padding/line-height, which fights a fixed width/height and comes out
 * lopsided since it wasn't designed to render as an empty color chip.
 */
export function ColorDot({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
      }}
    />
  );
}
