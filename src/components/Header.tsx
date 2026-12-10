import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DRAFT, BUSINESS, DRIVERS } from '../data/business';
import { NAV } from '../data/pages';
import { PhoneIcon } from './Graphics';
import { FX4Mark } from './Logo';

export default function Header() {
  const { pathname } = useLocation();
  const listRef = useRef<HTMLUListElement>(null);
  // "Now hiring" in the top bar on every page but Driver Jobs itself.
  const hire = DRIVERS.hiring && pathname !== '/driver-jobs';
  // On phones the menu scrolls sideways: keep the current page's item in view.
  useEffect(() => {
    const ul = listRef.current;
    const on = ul?.querySelector<HTMLElement>('a.on');
    if (!ul || !on) return;
    const right = on.offsetLeft + on.offsetWidth;
    if (on.offsetLeft < ul.scrollLeft || right > ul.scrollLeft + ul.clientWidth) ul.scrollLeft = Math.max(0, on.offsetLeft - 20);
  }, [pathname]);
  return (
    <header>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {DRAFT && (
        <div className="draft" role="note">
          <div className="wrap">
            <span>
              <b>Draft preview</b> by Golden Boy Productions.{' '}
              <span className="why-txt">Gray frames and drawings are stand-ins until there are photos for them.</span>
            </span>
          </div>
        </div>
      )}

      <div className="topbar">
        <div className="wrap">
          {/* On phones the hiring link takes the address's place (it's in the footer and on Contact). */}
          <span className={hire ? 'hide-sm' : undefined}>
            {BUSINESS.street} · {BUSINESS.city}, {BUSINESS.region} {BUSINESS.zip}
          </span>
          <span className="hide-sm">
            Office: {BUSINESS.days} {BUSINESS.hours}
          </span>
          {hire && (
            <Link className="hire" to="/driver-jobs">
              Now hiring Class A CDL drivers <span aria-hidden="true">›</span>
            </Link>
          )}
          <span className="mono">
            USDOT {BUSINESS.usdot} · MC {BUSINESS.mc}
          </span>
        </div>
      </div>

      <div className="head">
        <div className="wrap">
          <Link className="brand" to="/" aria-label="FX4 Logistics home">
            <FX4Mark className="brand-mark" />
            <span>
              <span className="name">Logistics</span>
              <span className="sub">
                Trucking &amp; Warehousing<span className="sub-x"> · {BUSINESS.city}, {BUSINESS.region}</span>
              </span>
            </span>
          </Link>
          <div className="callbox">
            <div className="lbl">
              Call for a quote
              <a className="num" href={BUSINESS.phoneHref}>
                {BUSINESS.phoneDisplay}
              </a>
            </div>
            <a className="ph-icon" href={BUSINESS.phoneHref} aria-label={`Call FX4 at ${BUSINESS.phoneDisplay}`}>
              <PhoneIcon />
            </a>
            <Link className="btn btn-red magnetic" to="/contact">
              Request a Quote
            </Link>
          </div>
        </div>
      </div>

      <nav className="main" aria-label="Main">
        <ul ref={listRef}>
          {NAV.map((n) => {
            const on = pathname === n.path;
            return (
              <li key={n.path}>
                <Link className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} to={n.path}>
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
