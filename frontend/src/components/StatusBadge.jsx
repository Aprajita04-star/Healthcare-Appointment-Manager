export default function StatusBadge({ value }) {
  if (!value) return null;
  return <span className={`badge ${value}`}>{value.replace(/_/g, " ")}</span>;
}
