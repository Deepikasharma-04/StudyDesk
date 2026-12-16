export function BarChart({ data = [], height = 160, color = '#0F766E', unit = '' }) {
  if (!data.length) return <p className="small text-secondary mb-0">No data available yet.</p>;
  const max = Math.max(...data.map((d) => Number(d.value) || 0), 1);
  const w = Math.max(data.length * 46, 260);
  const plotH = height - 34;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-100" style={{ minWidth: 240, maxHeight: height }}>
        {data.map((d, idx) => {
          const val = Number(d.value) || 0;
          const barH = Math.max((val / max) * (plotH - 16), val > 0 ? 4 : 0);
          const x = idx * (w / data.length) + (w / data.length - 22) / 2;
          const y = plotH - barH;
          return (
            <g key={d.label + idx}>
              <title>{`${d.label}: ${val}${unit}`}</title>
              <rect x={x} y={y} width={22} height={barH} rx={5} fill={d.color || color} opacity={0.9} />
              <text x={x + 11} y={y - 4} textAnchor="middle" fontSize="10" fill="currentColor" opacity={0.8}>
                {val > 0 ? `${val}${unit}` : ''}
              </text>
              <text x={x + 11} y={height - 10} textAnchor="middle" fontSize="10" fill="currentColor" opacity={0.65}>
                {String(d.label).slice(0, 6)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({ data = [], height = 150, color = '#14B8A6', unit = '%' }) {
  if (!data.length) return <p className="small text-secondary mb-0">No data points yet.</p>;
  const max = Math.max(...data.map((d) => Number(d.value) || 0), 100);
  const w = 360;
  const padX = 24;
  const padY = 18;
  const innerW = w - padX * 2;
  const innerH = height - padY * 2 - 14;

  const pts = data.map((d, i) => {
    const x = data.length === 1 ? w / 2 : padX + (i / (data.length - 1)) * innerW;
    const y = padY + innerH - ((Number(d.value) || 0) / max) * innerH;
    return { x, y, ...d };
  });

  const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-100" style={{ maxHeight: height }}>
      <line x1={padX} y1={padY + innerH} x2={w - padX} y2={padY + innerH} stroke="currentColor" opacity={0.15} />
      {pts.length > 1 && (
        <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={poly} />
      )}
      {pts.map((p, idx) => (
        <g key={p.label + idx}>
          <title>{`${p.label}: ${p.value}${unit}`}</title>
          <circle cx={p.x} cy={p.y} r="4" fill={color} />
          <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity={0.8}>
            {p.value}{unit}
          </text>
          <text x={p.x} y={height - 4} textAnchor="middle" fontSize="9" fill="currentColor" opacity={0.6}>
            {String(p.label).slice(0, 8)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function DonutChart({ percentage = 0, label = '', size = 96, color = '#0F766E' }) {
  const pct = Math.min(Math.max(Number(percentage) || 0, 0), 100);
  return (
    <div className="d-inline-flex flex-column align-items-center">
      <svg width={size} height={size} viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--bs-border-color)" strokeWidth="3.5" />
        <circle
          cx="18"
          cy="18"
          r="15.9"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${pct} 100`}
          transform="rotate(-90 18 18)"
        />
        <text x="18" y="21" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="currentColor">
          {pct}%
        </text>
      </svg>
      {label && <span className="small text-secondary mt-1">{label}</span>}
    </div>
  );
}
