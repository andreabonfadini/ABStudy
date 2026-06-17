type ProgressBarProps = {
  percent: number;
  label?: string;
  size?: "sm" | "md";
};

export function ProgressBar({ percent, label, size = "md" }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  const height = size === "sm" ? "h-1.5" : "h-2.5";

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1 flex justify-between type-ui-meta">
          <span>{label}</span>
          <span>{clamped}%</span>
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-zinc-200 ${height}`}>
        <div
          className={`${height} rounded-full bg-blue-600 transition-all duration-300`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
