import { Door } from '../../components/Doors';
import { useTitle } from '../../hooks/useTitle';
import { LinkButton, PageHeader } from '../../components/ui';

const PARTS: [string, string][] = [
  ['What we keep', 'Your name, contact details and date of birth, the medical details you choose to add, your appointments, and the summaries your doctors write.'],
  ['Who can see it', 'You can see all of it. A doctor can open your record only if you have a visit with them that was not cancelled. Administrators see contact details, appointment times and, while a request waits for approval, your answer to the department’s question. They do not see why you are coming. To open medical details they must write down a reason.'],
  ['You can check', 'Each time staff open your record it is logged. You can read that list in your profile, under Privacy.'],
  ['You can choose', 'You can stop doctors from seeing summaries written by other doctors. Allergies and current medicines stay visible to your doctor because they matter for safe treatment.'],
  ['How it is protected', 'Passwords are stored in a scrambled form that cannot be read back. You are signed out after eight hours. Nothing about your health is saved in your browser.'],
  ['This is a prototype', 'The hospital is fictional and this site has not been approved for real medical use. Please do not enter real patient details.'],
];
export function Privacy() {
  useTitle('Privacy');
  return <div className="max-w-3xl pt-10"><PageHeader title="Your privacy" intro="Health information is personal. This is how the portal treats it." /><dl>{PARTS.map(([t, b]) => <div key={t} className="grid gap-1 border-t border-line py-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8"><dt className="font-display text-lg font-semibold">{t}</dt><dd>{b}</dd></div>)}</dl></div>;
}
export function NotFound() {
  useTitle('Page not found');
  return <div className="flex flex-wrap items-end gap-x-14 gap-y-8 py-16"><Door i={3} className="h-72 w-48" /><div className="pb-6"><h1 className="text-3xl">This door leads nowhere</h1><p className="mt-3 text-muted">We could not find that page. The address may be old or mistyped.</p><LinkButton to="/" className="mt-6">Go to the home page</LinkButton></div></div>;
}
