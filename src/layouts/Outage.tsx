import { useState } from 'react';
import { Phone } from 'lucide-react';
import { useTitle } from '../hooks/useTitle';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/ui';

export function Outage() {
  useTitle('Online services are down');
  const { checkStatus } = useAuth(), [busy, setBusy] = useState(false);
  return (
    <section className="mx-auto max-w-2xl py-10 sm:py-16">
      <h1 className="text-3xl sm:text-4xl">Online services are down. Emergency care is open.</h1>
      <p className="mt-4 text-lg">In an emergency, come straight to the Emergency entrance or call 112 or 108. You do not need an appointment.</p>
      <div className="mt-7 grid gap-3 sm:grid-cols-2">{['112', '108'].map(n => <a key={n} href={`tel:${n}`} className="flex min-h-16 items-center justify-center gap-3 rounded-lg bg-danger font-display text-xl font-bold text-white hover:bg-danger/90"><Phone className="size-5" aria-hidden />Call {n}</a>)}</div>
      <div className="mt-10 border-t border-line pt-6 text-muted"><p>Emergency entrance (Gate 2), 14 Hill View Road, Bengaluru.</p><p className="mt-3">For planned visits, please try again later. Appointments you already booked still stand. We check for the service every few seconds.</p>
        <Button look="secondary" className="mt-5" busy={busy} onClick={async () => { setBusy(true); await checkStatus(); setBusy(false); }}>Check again</Button></div>
    </section>
  );
}
