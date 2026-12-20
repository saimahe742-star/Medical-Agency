import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import CartNotice from './CartNotice';
import Footer from './Footer';
import Header from './Header';
import SubNav from './SubNav';
import TopBar from './TopBar';

/** Shell for every page, plus scroll behaviour for route and hash changes. */
export default function Layout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const timer = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-[3px] focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-accent-fg"
      >
        Skip to main content
      </a>
      <TopBar />
      <Header />
      <SubNav />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartNotice />
    </div>
  );
}
