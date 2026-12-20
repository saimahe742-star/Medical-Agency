import { Link } from 'react-router-dom';
import { Clock, MapPin, Phone } from 'lucide-react';
import Brand from './Brand';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };
const linkClass = 'text-[14px] text-ink-2 transition-colors duration-150 hover:text-accent-ink';

const ORDER_LINKS = [
  ['/catalog', 'Medicine catalogue'],
  ['/cart', 'Cart & checkout'],
  ['/track', 'Track an order'],
  ['/orders', 'Order history'],
  ['/register', 'B2B registration'],
];

const ACCOUNT_LINKS = [
  ['/login', 'Sign in'],
  ['/admin', 'Control hub'],
  ['/#regions', 'Service regions'],
  ['/#credentials', 'Credentials & contact'],
];

export default function Footer() {
  return (
    <footer className="no-print border-t border-line bg-surface">
      <div className="container-x grid gap-10 py-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <Brand />
          <p className="mt-4 max-w-[44ch] text-[14px] leading-relaxed text-ink-2">
            Wholesale medicine supply and delivery for registered pharmacies, medical shops and licensed
            business buyers across western Tamil Nadu.
          </p>
          <p className="mt-5 flex items-start gap-2 text-[13px] leading-relaxed text-ink-2">
            <MapPin {...icon} className="mt-0.5 shrink-0 text-ink-3" />
            <span>
              50, 1st Floor, Kamaraj Street,
              <br />
              Erode, Tamil Nadu – 638001
            </span>
          </p>
        </div>

        <div className="md:col-span-2">
          <p className="text-[13px] font-semibold text-ink">Order</p>
          <ul className="mt-4 space-y-2.5">
            {ORDER_LINKS.map(([to, label]) => (
              <li key={to}>
                <Link to={to} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-2">
          <p className="text-[13px] font-semibold text-ink">Account</p>
          <ul className="mt-4 space-y-2.5">
            {ACCOUNT_LINKS.map(([to, label]) => (
              <li key={to}>
                <Link to={to} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3">
          <p className="text-[13px] font-semibold text-ink">Wholesale desk</p>
          <ul className="mt-4 space-y-2.5 text-[14px] text-ink-2">
            <li>
              <a href="tel:+919994446994" className="tnum inline-flex items-center gap-2 transition-colors duration-150 hover:text-accent-ink">
                <Phone {...icon} className="text-ink-3" />
                9994446994
              </a>
            </li>
            <li>
              <a href="tel:+919865730150" className="tnum inline-flex items-center gap-2 transition-colors duration-150 hover:text-accent-ink">
                <Phone {...icon} className="text-ink-3" />
                9865730150
              </a>
            </li>
            <li className="flex items-start gap-2">
              <Clock {...icon} className="mt-0.5 shrink-0 text-ink-3" />
              <span>9:00 AM – 9:00 PM</span>
            </li>
            <li className="text-[13px] text-ink-3">Drug licence Form 20B &amp; 21B</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-x flex flex-col gap-2 py-5 text-[12px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Sakthimurugan Medical Agency, Erode. All rights reserved.</p>
          <p>Wholesale supply only to licensed business buyers.</p>
        </div>
      </div>
    </footer>
  );
}
