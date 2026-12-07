// FX4 team portal. One portal for the whole team, no passwords: drivers sign in once per phone
// with a texted code, and the office side (/portal/office) signs in with Google. It lives under
// /portal, loads only when someone opens a portal link, and is never linked from the public
// site, indexed or counted in analytics. A phone sees nothing of it until it's signed in and the
// office has OK'd that person: before that, only the sign-in or the waiting screen (useGate). Until the server is switched on it runs as the
// in-browser demo with sample data; see store.ts. The guided tours (tours.ts, Tour.tsx) run on a
// practice copy of it, even on the live portal.
import { lazy, Suspense, useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Sprites } from '../components/Graphics';
import { FX4Mark } from '../components/Logo';
import { actions, boot, personOf, toSign, unseenPosts, useMeta, usePortal, when } from './store';
import { Icon, Page } from './ui';
import { Home, News, Report, SignIn, Team, UnitPage, Units, Waiting, WhoAmI, useGate } from './Driver';
import { GuideList, GuidePage } from './GuideScreens';
import { Rules } from './Rules';
import { AdminHome, Maintenance, OfficeGate, People, Questions, Records, Signoffs, UnitsAdmin } from './Admin';
import StartHere from './Start';
import { PracticeBar, TourLayer } from './Tour';
import './portal.css';

const Stickers = lazy(() => import('./Stickers'));

// Keeps the portal (guides, the shell, David's number) on the phone so it opens with no signal.
// Only the portal registers it, and it only answers for /portal pages and the site's files.
function useOffline() {
  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/portal-sw.js', { scope: '/portal' }).catch(() => {
      /* fine: the portal still works online */
    });
  }, []);
}

export default function PortalApp() {
  const s = usePortal();
  const m = useMeta();
  useEffect(() => void boot(), []);
  useOffline();
  const me = personOf(s, s.me);
  const sign = me ? toSign(s, me.id).length : 0;
  const news = unseenPosts(s).length;
  const office = useLocation().pathname.startsWith('/portal/office');
  // Signed in as the office (Daniel or David): the logo and the first tabs lead back to the office
  // side, with the count of problems not fixed yet, so they never get stuck on the driver screens.
  const isOffice = m.session.kind === 'office';
  const gate = useGate();
  // Not signed in, or waiting for the office's OK: no tabs, no menu, just the one screen.
  const shut = gate !== 'in' && !isOffice;
  const notFixed = isOffice ? s.reports.filter((r) => r.status !== 'Fixed').length : 0;

  if (m.mode === 'loading')
    return (
      <div className="pt">
        <p className="pt-loading">Loading the FX4 team portal…</p>
      </div>
    );

  return (
    <div className="pt">
      <Sprites />
      <a className="pt-skip" href="#pt-main">
        Skip to content
      </a>
      {m.mode === 'demo' && !m.practice && <DemoBar missing={m.missing} />}
      <PracticeBar />
      <header className="pt-head">
        <div className="pt-bar">
          <Link className="pt-brand" to={isOffice ? '/portal/office' : '/portal'} aria-label={isOffice ? 'FX4 team portal: office home' : 'FX4 team portal home'}>
            <FX4Mark className="pt-brand-mark" />
            <span>
              <b>Team portal</b>
              <small>Logistics · Wood Village</small>
            </span>
          </Link>
          {/* On the office sign-in screen the drivers' sign-in link would only mislead. */}
          {(!office || isOffice) && !shut && <Link className="pt-me" to="/portal/me">
            {m.session.kind === 'office' ? (
              <>
                Office
                <small>Signed in · Sign out</small>
              </>
            ) : me ? (
              <>
                {me.name}
                <small>Signed in · Change</small>
              </>
            ) : (
              <>
                Sign in
                <small>Once per phone</small>
              </>
            )}
          </Link>}
        </div>
        {!shut && <nav className="pt-tabs" aria-label="Portal">
          {isOffice ? (
            <>
              <Tab to="/portal/office" end icon="home" label="Office" />
              <Tab to="/portal/office/maintenance" icon="wrench" label="Problems" badge={notFixed} badgeLabel="not fixed" />
            </>
          ) : (
            <Tab to="/portal" end icon="home" label="Home" />
          )}
          <Tab to="/portal/guides" icon="book" label="Guides" />
          <Tab to="/portal/rules" icon="shield" label="Rules" badge={sign} />
          <Tab to="/portal/team" icon="users" label="Team" badge={news} badgeLabel="new announcement" />
        </nav>}
      </header>
      {m.offline && (
        <p className="pt-offline" role="status">
          No signal: showing what this phone saved{m.savedAt ? ` ${when(m.savedAt)}` : ''}. Reports and sign-offs need signal. Call David if it can’t wait.
        </p>
      )}
      {m.error && (
        <p className="pt-errbar" role="alert">
          <span>{m.error}</span>
          <button type="button" onClick={actions.clearError} aria-label="Dismiss">
            OK
          </button>
        </p>
      )}
      <main id="pt-main" className="pt-main">
        {!office && isOffice && (
          <p className="pt-officebar">
            Signed in as the office: this is what drivers see. <Link to="/portal/office">Back to the office</Link>
          </p>
        )}
        {!office && <PullOver />}
        {office ? (
          <OfficeGate>
            <Routes>
              <Route path="/portal/office" element={<AdminHome />} />
              <Route path="/portal/office/team" element={<People />} />
              <Route path="/portal/office/log" element={<Report forOffice />} />
              <Route path="/portal/office/units" element={<UnitsAdmin />} />
              <Route path="/portal/office/sign-offs" element={<Signoffs />} />
              <Route path="/portal/office/maintenance" element={<Maintenance />} />
              <Route path="/portal/office/questions" element={<Questions />} />
              <Route path="/portal/office/records" element={<Records />} />
              <Route
                path="/portal/office/stickers"
                element={
                  <Suspense fallback={<p className="pt-page">Loading stickers…</p>}>
                    <Stickers />
                  </Suspense>
                }
              />
              <Route path="*" element={<Missing />} />
            </Routes>
          </OfficeGate>
        ) : gate === 'waiting' ? (
          <Waiting />
        ) : gate === 'signin' ? (
          <SignIn />
        ) : (
          <Routes>
            <Route path="/portal" element={<Home />} />
            <Route path="/portal/me" element={<WhoAmI />} />
            <Route path="/portal/join" element={<WhoAmI />} />
            <Route path="/portal/start" element={<StartHere />} />
            <Route path="/portal/units" element={<Units />} />
            <Route path="/portal/unit/:id" element={<UnitPage />} />
            <Route path="/portal/guides" element={<GuideList />} />
            <Route path="/portal/guides/:slug" element={<GuidePage />} />
            <Route path="/portal/rules" element={<Rules />} />
            <Route path="/portal/report" element={<Report />} />
            <Route path="/portal/team" element={<Team />} />
            <Route path="/portal/news" element={<News />} />
            <Route path="*" element={<Missing />} />
          </Routes>
        )}
      </main>
      <TourLayer />
    </div>
  );
}

function Tab({ to, icon, label, badge = 0, badgeLabel = 'to sign', end }: { to: string; icon: Parameters<typeof Icon>[0]['name']; label: string; badge?: number; badgeLabel?: string; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'pt-on' : undefined)}>
      <Icon name={icon} size={22} />
      <span>{label}</span>
      {badge > 0 && (
        <b className="pt-badge">
          {badge}
          <span className="sr"> {badgeLabel}</span>
        </b>
      )}
    </NavLink>
  );
}

// On every driver screen: federal rules bar hand-held phone use and texting while driving,
// even stopped in traffic (49 CFR 392.80, 392.82), and FX4 may not allow it.
function PullOver() {
  return (
    <p className="pt-safe">
      <Icon name="phone" size={16} /> Driving? Pull over before you use the portal.
    </p>
  );
}

// The yellow strip that makes the demo obvious: sample data, a way into the office side for
// the walkthrough, and start over. On a deploy that isn't switched on yet it also says what
// the server still needs (the names of settings, never their values).
function DemoBar({ missing }: { missing: string[] }) {
  return (
    <aside className="pt-demo" aria-label="Demo controls">
      <div className="pt-demo-in">
        <span>
          <b>Demo</b> with sample data. Nothing leaves this browser.
          {missing.length > 0 && <small className="pt-demo-need"> To switch on: {missing.join(', ')}.</small>}
        </span>
        <span className="pt-demo-tools">
          <Link to="/portal/office">Office side</Link>
          <button type="button" onClick={actions.reset}>
            Reset demo
          </button>
        </span>
      </div>
    </aside>
  );
}

function Missing() {
  return (
    <Page title="Page not found">
      <p>That page isn’t in the portal.</p>
      <Link className="pt-btn" to="/portal">
        Back to home
      </Link>
    </Page>
  );
}
