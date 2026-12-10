// Driver Jobs: why drive for FX4, the job in short, the full job sheet, how to apply, and the
// apply buttons, which open the contact form set to "Driver job". Everything on the job sheet is
// a real answer from Daniel (src/data/business.ts); the same facts make up the job listing
// Google reads (the JobPosting in src/seo.ts), so change them together.
import { Link } from 'react-router-dom';
import { BUSINESS, DRIVERS, HAULS, LANES, LOCAL_TOWNS, SAFETY, STATES, TRAILERS } from '../data/business';
import { quoteFor } from '../data/quote';
import { PageHero, QuoteBand } from '../components/PageParts';
import { Shield } from '../components/Graphics';
import { PHOTOS } from '../data/photos';
import { Pic } from '../components/Pic';

const trailers = TRAILERS.filter((t) => t !== 'Not sure');
const nearby = LOCAL_TOWNS.filter((t) => t !== BUSINESS.city);
// A list as one sentence: "Flatbed, step deck, dry van".
const asLine = (items: readonly string[]) => items.map((t, i) => (i ? t.toLowerCase() : t)).join(', ');

export default function DriverJobs() {
  const apply = quoteFor('Driver job');
  return (
    <>
      <PageHero
        crumb="Driver Jobs"
        kicker={`Now hiring · ${BUSINESS.city}, ${BUSINESS.region}`}
        title="Class A CDL driver jobs near Portland."
        lede={
          <>
            Drive our own flatbeds, step decks and dry vans out of {BUSINESS.city}, off I-84 exit 16. <span className="nw">{DRIVERS.payWeek}</span> and home on weekends.
          </>
        }
        slot="Photo slot: one of our drivers with their truck"
      >
        <Link className="btn btn-red magnetic" to="/contact" state={apply}>
          Apply to drive <span aria-hidden="true">›</span>
        </Link>
        <a className="btn btn-ghost" href={BUSINESS.phoneHref}>
          Call {BUSINESS.phoneDisplay}
        </a>
      </PageHero>

      <section>
        <div className="wrap two">
          <div>
            <p className="eyebrow">Why drive for FX4</p>
            <h2>Good equipment, no crashes, a local home base.</h2>
            <ul className="checks">
              <li>
                <b>Our own trucks and trailers.</b> Flatbed, step deck and dry van, owned and run by FX4.
              </li>
              <li>
                <b>Kept up by our own shop.</b> Our sister company, {BUSINESS.sister}, repairs heavy trucks and trailers at the same address.
              </li>
              <li>
                <b>No crashes, no driver out-of-service orders.</b> None in {SAFETY.inspections} roadside inspections over the last two years.*
              </li>
              <li>
                <b>A local home base.</b> Right off I-84 at exit 16 in {BUSINESS.city}, next to {nearby.slice(0, -1).join(', ')} and {nearby[nearby.length - 1]}.
              </li>
            </ul>
            <p className="foot">*{SAFETY.source}</p>
          </div>
          <div className="photo">
            <Pic photo={PHOTOS.driver} sizes="(max-width: 980px) 100vw, 50vw" />
          </div>
        </div>
      </section>

      {/* THE JOB */}
      <div className="hiring">
        <div className="wrap">
          <div>
            <p className="eyebrow">The job</p>
            <h2>Class A CDL driver.</h2>
          </div>
          <dl>
            <div>
              <dt>Pay</dt>
              <dd>
                {DRIVERS.payMile}
                <small>{DRIVERS.payWeek}</small>
              </dd>
            </div>
            <div>
              <dt>Home time</dt>
              <dd>{DRIVERS.home}</dd>
            </div>
            <div>
              <dt>Equipment</dt>
              <dd>Kept up by our own shop</dd>
            </div>
          </dl>
          <Link className="btn btn-white magnetic" to="/contact" state={apply}>
            Apply to drive
          </Link>
        </div>
      </div>

      {/* JOB SHEET + HOW TO APPLY */}
      <section className="cream">
        <div className="wrap two top">
          <div>
            <p className="eyebrow">The details</p>
            <h2>Job sheet.</h2>
            <div className="sheet">
              <div className="hd">
                <span>Class A CDL driver</span>
                <span>MC {BUSINESS.mc}</span>
              </div>
              <dl>
                <dt>Pay</dt>
                <dd>
                  {DRIVERS.payMile}, {DRIVERS.payWeek}
                </dd>
                <dt>Home time</dt>
                <dd>{DRIVERS.home}</dd>
                <dt>Trailers</dt>
                <dd>{asLine(trailers)}</dd>
                <dt>Freight</dt>
                <dd>{asLine(HAULS)}</dd>
                <dt>Regular lanes</dt>
                <dd>{LANES.join(' · ')}</dd>
                <dt>States we run</dt>
                <dd>{STATES.map((s) => s.name).join(', ')}</dd>
                <dt>Yard</dt>
                <dd>
                  {BUSINESS.street}, {BUSINESS.city}, {BUSINESS.region} {BUSINESS.zip}
                </dd>
                <dt>Directions</dt>
                <dd className="exitline">
                  <Shield num="84" size={24} /> Right off I-84 at exit 16
                </dd>
                <dt>Shop</dt>
                <dd>{BUSINESS.sister}, heavy truck &amp; trailer repair, same address</dd>
                <dt>You'll need</dt>
                <dd>A Class A CDL</dd>
              </dl>
            </div>
          </div>
          <div>
            <p className="eyebrow">How to apply</p>
            <h2>Send a short form. We'll get back to you.</h2>
            <ol className="apply">
              <li>
                <b>Tap Apply to drive.</b> Your name, phone, CDL class and years driving. That's it.
              </li>
              <li>
                <b>We get back to you.</b> Usually {BUSINESS.reply}, to talk about the job.
              </li>
              <li>
                <b>Rather talk first?</b> Call <a className="nw" href={BUSINESS.phoneHref}>{BUSINESS.phoneDisplay}</a>, {BUSINESS.days} {BUSINESS.hours}.
              </li>
            </ol>
            <Link className="btn btn-red magnetic" to="/contact" state={apply}>
              Apply to drive <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>
      </section>

      <QuoteBand
        eyebrow="Now hiring"
        title="Ready to drive for FX4?"
        text={
          <>
            Send the short form or call <span className="nw">{BUSINESS.phoneDisplay}</span>.
          </>
        }
        cta="Apply to drive"
        state={apply}
      />
    </>
  );
}
