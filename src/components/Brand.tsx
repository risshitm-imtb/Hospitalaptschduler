import { Link } from 'react-router';
import { Phone } from 'lucide-react';

export const Brand = ({ to = '/', light, area }: { to?: string; light?: boolean; area?: string }) => (
  <Link to={to} className={`flex items-center gap-2.5 rounded-md font-display text-lg font-bold tracking-tight whitespace-nowrap ${light ? 'text-white' : 'text-primary'}`}>
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden><path d="M4 30V15a12 12 0 0 1 24 0v15z" className={light ? 'fill-white' : 'fill-primary'} /><path d="M14 11h4v5h5v4h-5v5h-4v-5H9v-4h5z" className={light ? 'fill-primary' : 'fill-white'} /></svg>
    <span className="leading-tight">Nandi Hospital{area && <span className={`block font-sans text-sm font-normal tracking-normal ${light ? 'text-sage-soft' : 'text-muted'}`}>{area}</span>}</span>
  </Link>
);

/** Written into the page itself: no sign-in and no server call, so it shows whatever the portal is doing. */
export const EmergencyBar = ({ className = '' }: { className?: string }) => (
  <aside aria-label="Emergency" className={`bg-primary-deep text-sm text-white print:hidden ${className}`}>
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-0.5 px-4 py-1.5 sm:px-8">
      <span className="flex items-center gap-2 font-semibold"><Phone className="size-4" aria-hidden />Emergency <a href="tel:112" className="py-1 underline underline-offset-4">112</a> or <a href="tel:108" className="py-1 underline underline-offset-4">108</a></span>
      <span className="hidden text-sage-soft md:inline">Open day and night. No appointment needed.</span>
      <a href="/emergency.html" className="ml-auto py-1 font-medium underline underline-offset-4">Emergency help</a>
    </div>
  </aside>
);
