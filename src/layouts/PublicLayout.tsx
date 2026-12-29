import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Menu } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Brand, EmergencyBar } from '../components/Brand';
import { Button, Dialog, LinkButton } from '../components/ui';
import { homeFor } from '../utils/format';
import { Outage } from './Outage';
import { PageFade, SkipLink } from './PageFade';

const LINKS: [string, string][] = [['/doctors', 'Find a doctor'], ['/book', 'Book a visit'], ['/privacy', 'Privacy']];
/** The licences of the two landing photos ask for these. */
const CREDITS = [
  ['Nandi Hills sunrise', 'Sri Chakra Pranav, edited by UnpetitproleX', 'https://commons.wikimedia.org/wiki/File:Sun_rising_over_a_blanket_of_clouds,_Nandi_Hills,_Karnataka_(edit).jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'],
  ['The Streets of Bangalore', 'Eirik Refsdal', 'https://commons.wikimedia.org/wiki/File:The_Streets_of_Bangalore.jpg', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0'],
];

export function PublicLayout({ staffOk }: { staffOk?: boolean }) {
  const { user, online } = useAuth(), [menu, setMenu] = useState(false), front = useLocation().pathname === '/';
  const account = user ? <LinkButton to={homeFor[user.role]} small onClick={() => setMenu(false)}>My account</LinkButton>
    : <><LinkButton to="/login" look="quiet" small onClick={() => setMenu(false)}>Sign in</LinkButton><LinkButton to="/register" small onClick={() => setMenu(false)}>Register</LinkButton></>;
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink /><EmergencyBar />
      <header className="sticky top-0 z-30 border-b border-line bg-ivory">
        <div className="mx-auto flex h-18 max-w-7xl items-center gap-6 px-4 sm:px-8">
          <Brand area="Patient portal" />
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">{LINKS.map(([to, t]) => <NavLink key={to} to={to} className={({ isActive }) => `rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'text-primary' : 'text-muted hover:text-ink'}`}>{t}</NavLink>)}</nav>
          <div className="ml-auto hidden items-center gap-2 lg:flex">{account}</div>
          <Button look="quiet" small className="ml-auto lg:hidden" onClick={() => setMenu(true)}><Menu className="size-5" aria-hidden />Menu</Button>
        </div>
      </header>
      <Dialog open={menu} onClose={() => setMenu(false)} title="Menu">
        <nav aria-label="Menu" className="flex flex-col">{LINKS.map(([to, t]) => <Link key={to} to={to} onClick={() => setMenu(false)} className="border-b border-line py-3.5 text-lg font-medium">{t}</Link>)}</nav><div className="mt-6 grid gap-3">{account}</div>
      </Dialog>
      <main id="main" className={`mx-auto w-full max-w-7xl flex-1 px-4 sm:px-8 ${front ? '' : 'pb-20'}`}>{online || staffOk ? <PageFade /> : <Outage />}</main>
      {!front ? <footer className="border-t border-line text-sm text-muted"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-1 px-4 py-6 sm:px-8"><p>Nandi Hospital, 14 Hill View Road, Bengaluru</p><p>Student prototype. The hospital and all people are fictional. Do not enter real patient details.</p></div></footer> : <footer className="bg-primary-deep text-sm text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div><Brand light /><p className="mt-4 max-w-xs text-sage-soft">A fictional hospital for a software engineering case study.</p></div>
          <div><h2 className="mb-3 text-base">Visit us</h2><p className="text-sage-soft">14 Hill View Road<br />Bengaluru</p><p className="mt-3 text-sage-soft">Outpatients: Monday to Saturday, 9 am to 6 pm<br />Emergency: always open</p></div>
          <div><h2 className="mb-3 text-base">Online services</h2><ul>{[...LINKS, ['/login', 'Sign in']].map(([to, t]) => <li key={to}><Link to={to} className="inline-block py-1.5 text-sage-soft hover:text-white hover:underline">{t}</Link></li>)}</ul></div>
          <div><h2 className="mb-3 text-base">About this project</h2><p className="text-sage-soft">BCS501 Software Engineering and Project Management. Dept. of CSE (AI &amp; ML), SVIT.</p><p className="mt-3 text-sage-soft">Student prototype. The hospital and all people are fictional. Do not enter real patient details.</p></div>
        </div>
        <p className="mx-auto max-w-7xl px-4 pb-10 text-sage-soft sm:px-8">Photos, cropped and resized: {CREDITS.map(([title, by, page, licence, terms], i) => <span key={page}>{i > 0 && '; '}<a href={page} className="underline underline-offset-4 hover:text-white">{title}</a> by {by}, <a href={terms} className="underline underline-offset-4 hover:text-white">{licence}</a></span>)}. Hands and stethoscope, colours softened: public domain (CC0).</p>
      </footer>}
    </div>
  );
}
