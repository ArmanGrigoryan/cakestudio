// Cake illustration drawn inline (no stock photos). `hue` colours the sponge/icing, `tiers` is 1 or 2.
export function CakeArt({ hue, tiers = 1, drip = false, className = "" }: { hue: number; tiers?: 1 | 2; drip?: boolean; className?: string }) {
  const sponge = `hsl(${hue} 55% 78%)`;
  const icing = `hsl(${hue} 70% 90%)`;
  const dark = `hsl(${hue} 45% 45%)`;
  return (
    <svg viewBox="0 0 240 200" role="img" aria-hidden="true" className={className} width="240" height="200">
      <rect width="240" height="200" fill="#fff0f3" />
      <ellipse cx="120" cy="178" rx="96" ry="10" fill="#e8c9d1" />
      <rect x={tiers === 2 ? 40 : 50} y="110" width={tiers === 2 ? 160 : 140} height="62" rx="8" fill={sponge} />
      <rect x={tiers === 2 ? 40 : 50} y="110" width={tiers === 2 ? 160 : 140} height="16" rx="8" fill={icing} />
      {drip && <path d={`M${tiers === 2 ? 40 : 50} 118h${tiers === 2 ? 160 : 140}v18q-8 14-16 0q-8 20-18 0q-10 12-18 0q-10 22-20 0q-10 14-20 0q-10 16-18 0q-8 10-14 0z`} fill={dark} opacity=".85" />}
      {tiers === 2 && (
        <>
          <rect x="70" y="62" width="100" height="50" rx="8" fill={sponge} />
          <rect x="70" y="62" width="100" height="14" rx="8" fill={icing} />
        </>
      )}
      <g transform={`translate(120 ${tiers === 2 ? 52 : 100})`}>
        <circle r="7" fill="#e63950" />
        <circle cx="-12" cy="6" r="5" fill="#ffd166" />
        <circle cx="12" cy="6" r="5" fill="#7fb069" />
      </g>
    </svg>
  );
}
