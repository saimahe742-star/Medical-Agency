import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const LINKS = [
  ['/catalog', 'Browse the wholesale catalogue'],
  ['/track', 'Track a wholesale order'],
  ['/login', 'Sign in to your account'],
  ['/register', 'Register a business'],
];

export default function NotFound() {
  return (
    <div className="container-x py-16 lg:py-24">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="eyebrow">
            <span className="eyebrow-index">404</span>
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>Page not on the ledger</span>
          </p>
          <h1 className="mt-5 max-w-[18ch] text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[48px]">
            This page is not in the register.
          </h1>
          <p className="mt-5 max-w-[56ch] text-[16px] leading-relaxed text-ink-2">
            The address may have been mistyped, or the formulation you were looking for has been removed from the
            catalogue. Use one of the recorded routes below.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/" className="btn btn-primary btn-lg">
              Back to home
              <ArrowRight {...icon} />
            </Link>
            <Link to="/catalog" className="btn btn-outline btn-lg">
              Browse medicines
            </Link>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="rounded-[4px] border border-line bg-bg">
            <p className="border-b border-line px-5 py-4 text-[13px] font-semibold text-ink">Common destinations</p>
            <ul>
              {LINKS.map(([to, label], index) => (
                <li key={to} className="border-b border-line last:border-b-0">
                  <Link
                    to={to}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 text-[14px] font-medium text-ink transition-colors duration-150 hover:bg-surface hover:text-accent-ink"
                  >
                    <span>
                      <span className="tnum mr-3 text-[12px] font-semibold text-accent-ink">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {label}
                    </span>
                    <ArrowRight {...icon} className="shrink-0 text-ink-3" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2.5 border-t border-line bg-surface px-5 py-4 text-[13px] leading-relaxed text-ink-2">
              <MapPin {...icon} className="mt-0.5 shrink-0 text-ink-3" />
              <span>
                Sakthimurugan Medical Agency, 50, 1st Floor, Kamaraj Street, Erode – 638001 · Wholesale desk{' '}
                <a href="tel:+919994446994" className="tnum link">
                  9994446994
                </a>
              </span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
