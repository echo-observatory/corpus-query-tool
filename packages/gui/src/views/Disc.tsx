// A colored disc, as claims are drawn on the map
export function Disc({
  color,
  borderColor = color,
  size = 8,
  opacity = 1,
}: {
  color: string;
  borderColor?: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <span
      className="d-inline-block rounded-circle"
      style={{ background: color, border: `1px solid ${borderColor}`, width: size, height: size, opacity }}
    />
  );
}
