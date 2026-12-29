import { initials } from '../utils/format';

// Drawn portraits inside the hospital's arch shape: invented doctors should not have a real person's photo.
type Look = { skin: string; hair: string; style: 'long' | 'bun' | 'short' | 'bob'; bg: string; glasses?: boolean; beard?: boolean };
const LOOKS: Look[] = [
  { skin: '#b97f5c', hair: '#2a2323', style: 'long', bg: '#dcebe7' }, { skin: '#a56d4a', hair: '#231d1c', style: 'short', bg: '#e8eee6', beard: true },
  { skin: '#c48f6c', hair: '#33261f', style: 'bun', bg: '#efe6d8', glasses: true }, { skin: '#b67d59', hair: '#3b3735', style: 'short', bg: '#dcebe7', glasses: true },
  { skin: '#9c6644', hair: '#1f1a19', style: 'short', bg: '#efe6d8' }, { skin: '#c08a68', hair: '#8b8683', style: 'bob', bg: '#e8eee6', glasses: true },
  { skin: '#a8704d', hair: '#241c1b', style: 'bob', bg: '#dff0f0' }, { skin: '#bd8662', hair: '#2b211e', style: 'bun', bg: '#e8eee6' },
  { skin: '#b67c58', hair: '#211b1a', style: 'short', bg: '#dff0f0', beard: true }, { skin: '#aa7351', hair: '#77726f', style: 'short', bg: '#e8eee6', glasses: true },
  { skin: '#c28d6a', hair: '#30231f', style: 'long', bg: '#efe6d8' },
];
export function Portrait({ name, look, className = 'w-16' }: { name: string; look: number | null; className?: string }) {
  const l = look === null ? null : LOOKS[look % LOOKS.length];
  if (!l) return <span aria-hidden className={`grid aspect-[4/5] shrink-0 place-items-center rounded-t-full rounded-b-lg bg-sage-soft font-display font-semibold text-primary ${className}`}>{initials(name)}</span>;
  return (
    <span aria-hidden className={`block aspect-[4/5] shrink-0 overflow-hidden rounded-t-full rounded-b-lg ${className}`}>
      <svg viewBox="0 0 80 100" className="size-full" style={{ background: l.bg }}>
        {l.style === 'long' && <path d="M21 44c0-16 8-24 19-24s19 8 19 24v30H21z" fill={l.hair} />}
        {l.style === 'bob' && <path d="M20 45c0-17 8-25 20-25s20 8 20 25c0 8-2 14-5 17H25c-3-3-5-9-5-17z" fill={l.hair} />}
        {l.style === 'bun' && <><circle cx="40" cy="17" r="8" fill={l.hair} /><path d="M23 42c0-14 7-20 17-20s17 6 17 20z" fill={l.hair} /></>}
        <path d="M33 55h14v16H33z" fill={l.skin} /><path d="M33 60c4 5 10 5 14 0v5c-4 4-10 4-14 0z" fill="#000" opacity=".12" />
        <path d="M10 100c0-20 10-28 23-31l7 9 7-9c13 3 23 11 23 31z" fill="#fff" /><path d="M33 69l7 9 7-9 2 1-5 14-4-5-4 5-5-14z" fill="#7fa9a4" />
        <path d="M31 70 27 86l9 14M49 70l4 16-9 14" fill="none" stroke="#d5ddd9" strokeWidth="1.5" />
        <ellipse cx="40" cy="45" rx="14" ry="17" fill={l.skin} />
        {l.beard && <path d="M26 46c0 12 6 18 14 18s14-6 14-18c-2 5-5 6-7 6-3-2-11-2-14 0-2 0-5-1-7-6z" fill={l.hair} opacity=".85" />}
        {l.style === 'short' ? <path d="M25 44c-2-15 5-22 15-22s17 7 15 22c-1-6-3-9-5-11-6 1-14 1-20 0-2 2-4 5-5 11z" fill={l.hair} /> : <path d="M25 44c0-13 6-19 15-19s15 6 15 19c-2-6-7-11-13-12-5 4-12 5-17 12z" fill={l.hair} />}
        <g fill="#2a2323"><circle cx="34.5" cy="46" r="1.3" /><circle cx="45.5" cy="46" r="1.3" /></g>
        <path d="M36 54.500c2.5 2 5.5 2 8 0" fill="none" stroke="#6d3f2d" strokeWidth="1.3" strokeLinecap="round" />
        {l.glasses && <g fill="none" stroke="#3d4a49" strokeWidth="1.2"><circle cx="34.5" cy="46" r="4.6" /><circle cx="45.5" cy="46" r="4.6" /><path d="M39 45.500h2" /></g>}
      </svg>
    </span>
  );
}
