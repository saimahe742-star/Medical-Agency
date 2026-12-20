import { Clock, MapPin, Phone, ShieldCheck } from 'lucide-react';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

/** Ink utility bar: registered address, licence, wholesale desk hours and phones. */
export default function TopBar() {
  return (
    <div className="no-print bg-nav-bg text-nav-ink">
      <div className="container-x flex h-9 items-center justify-between gap-4 text-[12px] leading-none">
        <div className="flex min-w-0 items-center gap-5">
          <span className="flex min-w-0 items-center gap-1.5 text-nav-muted">
            <MapPin {...icon} className="shrink-0" />
            <span className="truncate">50, 1st Floor, Kamaraj Street, Erode, Tamil Nadu – 638001</span>
          </span>
          <span className="hidden shrink-0 items-center gap-1.5 text-nav-muted lg:flex">
            <ShieldCheck {...icon} className="shrink-0" />
            Drug licence Form 20B &amp; 21B
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <span className="hidden items-center gap-1.5 text-nav-muted md:flex">
            <Clock {...icon} className="shrink-0" />
            Wholesale desk 9 AM – 9 PM
          </span>
          <span className="flex items-center gap-1.5">
            <Phone {...icon} className="shrink-0 text-nav-muted" />
            <a href="tel:+919994446994" className="tnum transition-colors duration-150 hover:text-white">
              9994446994
            </a>
            <span className="hidden text-nav-muted xl:inline">/</span>
            <a href="tel:+919865730150" className="tnum hidden transition-colors duration-150 hover:text-white xl:inline">
              9865730150
            </a>
          </span>
        </div>
      </div>
    </div>
  );
}
