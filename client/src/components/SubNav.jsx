import { Link, useLocation } from 'react-router-dom';
import { FileText, MapPin, Pill, Truck } from 'lucide-react';
import { cx } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

function Item({ to, icon: Icon, label, active }) {
  return (
    <Link
      to={to}
      className={cx(
        'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors duration-150',
        active ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'
      )}
      aria-current={active ? 'page' : undefined}
    >
      <Icon {...icon} className={active ? 'text-accent-ink' : 'text-ink-3'} />
      {label}
    </Link>
  );
}

/** Secondary navigation: catalogue, service regions, credentials and tracking. */
export default function SubNav() {
  const { pathname, hash } = useLocation();
  const onHome = pathname === '/';

  return (
    <nav aria-label="Section navigation" className="no-print border-b border-line bg-bg">
      <div className="container-x flex h-11 items-center justify-between gap-6">
        <div className="no-scrollbar -mx-2.5 flex h-11 min-w-0 items-center gap-1 overflow-x-auto">
          <Item to="/catalog" icon={Pill} label="All medicines" active={pathname.startsWith('/catalog')} />
          <Item
            to="/#regions"
            icon={MapPin}
            label="Service regions"
            active={onHome && hash === '#regions'}
          />
          <Item
            to="/#credentials"
            icon={FileText}
            label="Business credentials & contact"
            active={onHome && hash === '#credentials'}
          />
          <Item to="/track" icon={Truck} label="Track an order" active={pathname.startsWith('/track')} />
        </div>
        <p className="hidden shrink-0 text-[13px] text-ink-3 xl:block">
          Erode · Karur · Namakkal · Salem
        </p>
      </div>
    </nav>
  );
}
