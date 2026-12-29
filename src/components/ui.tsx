import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Activity, Baby, Bone, Brain, ChevronRight, CircleAlert, Ear, Eye, HeartPulse, LoaderCircle, Sparkles, Stethoscope, X, type LucideIcon } from 'lucide-react';
import type { Query } from '../hooks/useApi';
import { STATUS } from '../utils/format';
import type { Status } from '../types';

/* Buttons */
const LOOK = {
  primary: 'bg-primary text-white hover:bg-primary-deep disabled:bg-line',
  secondary: 'border border-edge bg-white text-ink hover:border-primary hover:bg-primary-soft disabled:border-line disabled:bg-ivory',
  quiet: 'text-primary hover:bg-primary-soft disabled:bg-transparent disabled:opacity-50',
  remove: 'text-danger hover:bg-danger-soft disabled:bg-transparent disabled:opacity-50',
  danger: 'bg-danger text-white hover:bg-danger/90 disabled:bg-line',
};
type Look = keyof typeof LOOK;
const shape = (look: Look, small?: boolean) => `inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.985] disabled:text-muted disabled:active:scale-100 ${small ? 'min-h-11 px-4 text-sm' : 'min-h-12 px-5'} ${LOOK[look]}`;
export function Button({ look = 'primary', small, busy, children, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look; small?: boolean; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy || undefined} className={`${shape(look, small)} ${className}`}>{busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}{children}</button>;
}
export const LinkButton = ({ look = 'primary', small, className = '', ...p }: LinkProps & { look?: Look; small?: boolean }) => <Link {...p} className={`${shape(look, small)} ${className}`} />;

/* Form fields: label, hint and error are always tied to the control */
type FieldInfo = { label: string; hint?: string; error?: string; optional?: boolean; className?: string };
function Field({ label, hint, error, optional, className = '', children }: FieldInfo & { children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId(), note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}{optional && <span className="font-normal text-muted"> (optional)</span>}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 flex items-start gap-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{error && <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}{note}</p>}
    </div>
  );
}
type Change = { value: string; onChange: (v: string) => void };
export const TextField = ({ label, hint, error, optional, className, onChange, ...p }: FieldInfo & Change & Omit<ComponentProps<'input'>, 'onChange' | 'value'>) =>
  <Field {...{ label, hint, error, optional, className }}>{f => <input {...p} {...f} onChange={e => onChange(e.target.value)} className="control" />}</Field>;
export const TextArea = ({ label, hint, error, optional, className, onChange, ...p }: FieldInfo & Change & Omit<ComponentProps<'textarea'>, 'onChange' | 'value'>) =>
  <Field {...{ label, hint, error, optional, className }}>{f => <textarea rows={3} {...p} {...f} onChange={e => onChange(e.target.value)} className="control" />}</Field>;
export const SelectField = ({ label, hint, error, optional, className, onChange, children, ...p }: FieldInfo & Change & Omit<ComponentProps<'select'>, 'onChange' | 'value'>) =>
  <Field {...{ label, hint, error, optional, className }}>{f => <select {...p} {...f} onChange={e => onChange(e.target.value)} className="control">{children}</select>}</Field>;
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div><label htmlFor={id} className="font-medium">{label}</label>{hint && <p id={`${id}-h`} className="mt-0.5 text-sm text-muted">{hint}</p>}</div>
      <button type="button" id={id} role="switch" aria-checked={checked} aria-describedby={hint ? `${id}-h` : undefined} disabled={disabled} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-primary' : 'bg-edge'}`}>
        <span className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow-soft transition-transform ${checked ? 'translate-x-6' : ''}`} />
      </button>
    </div>
  );
}
export const FormError = ({ children }: { children?: ReactNode }) => children ? <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{children}</span></p> : null;

/* Status */
const TONE: Record<Status, string> = { requested: 'bg-warning-soft text-warning', confirmed: 'bg-accent-soft text-primary', in_progress: 'bg-primary text-white', completed: 'bg-success-soft text-success', cancelled: 'bg-danger-soft text-danger', no_show: 'bg-line text-ink' };
export const StatusBadge = ({ status }: { status: Status }) => <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap ${TONE[status]}`}>{STATUS[status]}</span>;

/* Department icons */
export const ICONS: Record<string, LucideIcon> = { stethoscope: Stethoscope, heart: HeartPulse, bone: Bone, sparkles: Sparkles, baby: Baby, brain: Brain, ear: Ear, eye: Eye, activity: Activity };
export function DepartmentIcon({ name, className = 'size-6' }: { name: string; className?: string }) { const I = ICONS[name] ?? Activity; return <I className={className} strokeWidth={1.6} aria-hidden />; }

/* Page furniture */
export function PageHeader({ title, intro, action, trail }: { title: string; intro?: ReactNode; action?: ReactNode; trail?: [string, string][] }) {
  return (
    <header className="mb-8">
      {trail && <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted">{trail.map(([to, label]) => <span key={to} className="flex items-center gap-1"><Link to={to} className="py-1 hover:text-primary hover:underline">{label}</Link><ChevronRight className="size-4" aria-hidden /></span>)}<span aria-current="page">{title}</span></nav>}
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl">{title}</h1>{intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}</div>{action}</div>
    </header>
  );
}
export const Skeleton = ({ className = 'h-24' }: { className?: string }) => <div className={`animate-shimmer rounded-xl bg-line ${className}`} />;
export const PageSkeleton = () => <div role="status" aria-label="Loading" className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton /><Skeleton /></div>;
export function Empty({ icon: I, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-sage px-6 py-12 text-center">
      <span className="mb-4 grid h-16 w-14 place-items-center rounded-t-full rounded-b-lg bg-sage-soft text-primary"><I className="size-6" strokeWidth={1.6} aria-hidden /></span>
      <h2 className="text-lg">{title}</h2>{children && <p className="mt-1 max-w-sm text-muted">{children}</p>}{action && <div className="mt-5">{action}</div>}
    </div>
  );
}
/** Shows a skeleton while loading, a retry button on failure, and the content once it is here. */
export function Async<T>({ q, children, skeleton }: { q: Query<T>; children: (data: T) => ReactNode; skeleton?: ReactNode }) {
  if (q.data !== null) return <>{children(q.data)}</>;
  if (q.error) return <Empty icon={CircleAlert} title="We could not load this" action={<Button look="secondary" onClick={() => void q.reload()}>Try again</Button>}>{q.error}</Empty>;
  return <>{skeleton ?? <PageSkeleton />}</>;
}
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-line/60 p-1">
      {items.map(([k, text]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-11 flex-1 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors ${value === k ? 'bg-white text-primary shadow-soft' : 'text-muted hover:text-ink'}`}>{text}</button>)}
    </div>
  );
}

/* Dialog: the native element handles focus trapping, Escape and the backdrop */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal(); }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-white text-ink shadow-float transition-all duration-200 backdrop:bg-primary-deep/45 starting:translate-y-2 starting:opacity-0 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
      <div className="p-6 sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-4"><h2 id={id} className="text-xl">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-primary-soft hover:text-primary"><X className="size-5" /></button></div>
        {children}
      </div>
    </dialog>
  );
}
export const DialogActions = ({ children }: { children: ReactNode }) => <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{children}</div>;
export const Detail = ({ label, children }: { label: string; children: ReactNode }) => <div><dt className="text-sm text-muted">{label}</dt><dd className="mt-0.5 font-medium break-words">{children || <span className="font-normal text-muted">Not added</span>}</dd></div>;
