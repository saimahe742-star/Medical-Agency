import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Moon, Search, ShoppingCart, Sun, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { homeFor } from '../lib/format';
import Brand from './Brand';
import PincodeModal from './PincodeModal';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

export default function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const { theme, toggleTheme } = useTheme();
  const [pinOpen, setPinOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Keep the header search in step with the catalogue URL.
  useEffect(() => {
    if (location.pathname === '/catalog') {
      setQuery(new URLSearchParams(location.search).get('search') || '');
    }
  }, [location.pathname, location.search]);

  const onSubmit = (event) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/catalog?search=${encodeURIComponent(q)}` : '/catalog');
  };

  const accountHref = user ? (user.role === 'client' ? '/orders' : homeFor(user)) : '/login';
  const accountLabel = user ? (user.role === 'client' ? 'Your orders' : 'Control hub') : 'Sign in';

  return (
    <header className="no-print border-b border-line bg-bg">
      <div className="container-x flex h-[68px] items-center gap-3 sm:gap-5">
        <Brand />

        <form onSubmit={onSubmit} role="search" className="hidden min-w-0 flex-1 lg:block">
          <div className="relative mx-auto flex max-w-[460px] items-center">
            <label htmlFor="header-search" className="sr-only">
              Search medicines
            </label>
            <Search {...icon} className="pointer-events-none absolute left-3 text-ink-3" />
            <input
              id="header-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search brand, salt, manufacturer or category"
              className="input h-10 pl-10 pr-[92px]"
            />
            <button type="submit" className="btn btn-primary btn-sm absolute right-1 h-8">
              Search
            </button>
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setPinOpen(true)}
            className="btn btn-outline btn-sm hidden h-9 sm:inline-flex"
          >
            <MapPin {...icon} />
            <span className="hidden xl:inline">Check pincode</span>
            <span className="xl:hidden">Pincode</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="btn btn-quiet h-9 w-9 px-0"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun {...icon} /> : <Moon {...icon} />}
          </button>

          <Link
            to="/cart"
            className="btn btn-quiet relative h-9 w-9 px-0"
            aria-label={`Cart, ${count} pack${count === 1 ? '' : 's'}`}
            title="Cart"
          >
            <ShoppingCart {...icon} />
            {count > 0 && (
              <span className="tnum absolute right-0 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] bg-accent px-1 text-[11px] font-semibold leading-none text-accent-fg">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>

          {user ? (
            <>
              <Link
                to={accountHref}
                className="btn btn-quiet h-9 gap-1.5 px-2 sm:px-3"
                title={accountLabel}
                aria-label={`${user.name} — ${accountLabel}`}
              >
                <UserRound {...icon} />
                <span className="hidden max-w-[130px] truncate text-[13px] sm:inline">{user.name.split(' ')[0] || user.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="btn btn-outline btn-sm h-9 w-9 px-0 md:w-auto md:px-3"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut {...icon} />
                <span className="hidden md:inline">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-quiet h-9 px-2.5 sm:px-3">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary hidden h-9 px-3.5 sm:inline-flex">
                B2B register
              </Link>
            </>
          )}
        </div>
      </div>

      <PincodeModal open={pinOpen} onClose={() => setPinOpen(false)} />
    </header>
  );
}
