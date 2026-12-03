// Shows a rating as stars, like ★★★★☆, with an accessible label.
export default function RatingStars({ value, size }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span className="rt-stars" style={size ? { fontSize: size } : undefined} role="img" aria-label={`${n} / 5`}>
      {"★".repeat(n)}
      <span className="rt-stars__off">{"★".repeat(5 - n)}</span>
    </span>
  );
}
