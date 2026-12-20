import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import Alert from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiError, homeFor, ROLE_LABEL } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const FACTS = [
  ['Erode', 'Registered wholesale office'],
  ['12%', 'GST on medicines'],
  ['9–9', 'Wholesale desk hours'],
  ['20B / 21B', 'Drug licence forms'],
];

export default function Login() {
  const { user, login, logout } = useAuth();
  const { notify } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from;
  const returnTo = typeof from === 'string' && from.startsWith('/') && !from.startsWith('/login') ? from : null;

  const onSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      notify(`Signed in as ${signedIn.name}.`, 'ok');
      navigate(returnTo || homeFor(signedIn), { replace: true });
    } catch (err) {
      setError(apiError(err, 'Sign in failed. Please try again.').message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-x py-10 lg:py-14">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <section className="flex flex-col justify-between rounded-[4px] bg-nav-bg p-7 text-nav-ink sm:p-9 lg:col-span-5">
          <div>
            <p className="flex items-center gap-2.5 text-[13px] font-medium text-nav-muted">
              <span className="h-2 w-2 shrink-0 bg-accent" aria-hidden="true" />
              Sakthimurugan Medical Agency · Erode
            </p>
            <h2 className="mt-8 max-w-[15ch] text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">
              Sign in to order at wholesale rates.
            </h2>
            <p className="mt-4 max-w-[40ch] text-[15px] leading-relaxed text-nav-muted">
              Follow dispatches, reorder stock and keep every GST tax invoice against your business account.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-nav-line pt-6">
            {FACTS.map(([value, label]) => (
              <div key={label}>
                <p className="tnum text-[22px] font-semibold leading-none tracking-[-0.02em] text-nav-ink">{value}</p>
                <p className="mt-1.5 text-[12px] text-nav-muted">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7">
          <div className="rounded-[4px] border border-line bg-bg p-6 sm:p-8">
            {user ? (
              <>
                <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">
                  You are already signed in.
                </h1>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
                  Signed in as <span className="font-medium text-ink">{user.name}</span>{' '}
                  <span className="text-ink-3">({ROLE_LABEL[user.role] || user.role})</span>.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to={homeFor(user)} className="btn btn-primary">
                    Continue to {user.role === 'client' ? 'catalogue' : 'control hub'}
                    <ArrowRight {...icon} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      notify('Signed out.', 'info');
                    }}
                    className="btn btn-outline"
                  >
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">Sign in</h1>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
                  Use the email and password registered with your business account.
                </p>

                {returnTo && (
                  <Alert tone="info" className="mt-5">
                    Sign in to continue to that page.
                  </Alert>
                )}
                {error && (
                  <Alert tone="danger" className="mt-5">
                    {error}
                  </Alert>
                )}

                <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
                  <div>
                    <label htmlFor="login-email" className="label">
                      Email address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@pharmacy.in"
                      className="input h-11"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="label">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Your password"
                        className="input h-11 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[3px] text-ink-3 transition-colors duration-150 hover:bg-surface hover:text-ink"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOff {...icon} /> : <Eye {...icon} />}
                      </button>
                    </div>
                  </div>
                  <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
                    {submitting ? 'Signing in…' : 'Sign in'}
                    <ArrowRight {...icon} />
                  </button>
                </form>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
                  <Link to="/register" className="link">
                    New business? Register for wholesale access
                  </Link>
                  <Link to="/track" className="link">
                    Track an order without signing in
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
