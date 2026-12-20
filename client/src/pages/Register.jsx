import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheck } from 'lucide-react';
import api from '../api/client';
import Alert from '../components/Alert';
import TextField from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import { apiError, pad2 } from '../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };

const EMPTY_FORM = {
  businessName: '',
  name: '',
  email: '',
  phone: '',
  gstin: '',
  drugLicense: '',
  region: '',
  pincode: '',
  address: '',
  password: '',
  confirmPassword: '',
};

const NEEDS = [
  'GSTIN of the business (15 characters)',
  'Drug licence number (Form 20B / 21B)',
  'Business address and delivery pincode',
  'Email address and mobile number',
];

const NEXT_STEPS = [
  'An administrator reviews your GSTIN and drug licence details.',
  'Your business account is approved — signing in is blocked while it is pending.',
  'Sign in with your email and password to order at wholesale rates.',
];

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [regions, setRegions] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .get('/service-areas')
      .then(({ data }) => {
        if (!active) return;
        setRegions((data.areas || []).filter((area) => area.active).map((area) => area.name));
      })
      .catch(() => {
        /* no districts to offer until the API answers */
      });
    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    const required = [
      ['businessName', 'Business name is required.'],
      ['name', 'Contact person is required.'],
      ['email', 'Email address is required.'],
      ['phone', 'Phone number is required.'],
      ['gstin', 'GSTIN is required.'],
      ['drugLicense', 'Drug licence number is required.'],
      ['region', 'Select your district.'],
      ['pincode', 'Delivery pincode is required.'],
      ['address', 'Business address is required.'],
    ];
    required.forEach(([key, message]) => {
      if (!String(form[key]).trim()) next[key] = message;
    });

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (form.phone.trim() && !/^[0-9+\-\s]{10,15}$/.test(form.phone.trim())) {
      next.phone = 'Enter a valid phone number (10–15 digits).';
    }
    if (form.gstin && !/^[0-9A-Z]{15}$/.test(form.gstin)) {
      next.gstin = 'GSTIN must be exactly 15 letters or digits.';
    }
    if (form.drugLicense && form.drugLicense.length < 4) {
      next.drugLicense = 'Enter the full drug licence number.';
    }
    if (form.pincode && !/^\d{6}$/.test(form.pincode)) {
      next.pincode = 'Enter a 6-digit delivery pincode.';
    }
    if (form.address.trim() && form.address.trim().length < 8) {
      next.address = 'Enter the full business address.';
    }
    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Passwords do not match.';
    }
    return next;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await register({
        businessName: form.businessName.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        gstin: form.gstin.trim().toUpperCase(),
        drugLicense: form.drugLicense.trim().toUpperCase(),
        address: form.address.trim(),
        region: form.region,
        pincode: form.pincode,
        password: form.password,
      });
      setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
      setSuccess(result.message || 'Business account registered. An admin will verify your details before ordering is enabled.');
      window.scrollTo(0, 0);
    } catch (error) {
      const parsed = apiError(error, 'Registration could not be completed. Please try again.');
      setFormError(parsed.message);
      if (Object.keys(parsed.errors).length > 0) setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  const aside = (
    <aside className="space-y-6 lg:col-span-4">
      <div className="rounded-[4px] border border-line-strong bg-surface p-6">
        <h2 className="text-[15px] font-semibold text-ink">What you need</h2>
        <ul className="mt-4 space-y-3">
          {NEEDS.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink-2">
              <CircleCheck {...icon} className="mt-0.5 shrink-0 text-accent-ink" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[4px] border border-line bg-bg p-6">
        <h2 className="text-[15px] font-semibold text-ink">How approval works</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
          New registrations start as <span className="font-medium text-warn">pending</span>. An administrator
          verifies your GSTIN and drug licence in the control hub, then approves the account. Signing in stays
          blocked until then.
        </p>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-3">
          Questions about your licence? Call the wholesale desk at{' '}
          <a href="tel:+919994446994" className="link tnum">
            9994446994
          </a>
          .
        </p>
      </div>
      <p className="text-[14px] text-ink-2">
        Already registered?{' '}
        <Link to="/login" className="link">
          Sign in
        </Link>
        .
      </p>
    </aside>
  );

  if (success) {
    return (
      <div className="container-x py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <section className="lg:col-span-8">
            <div className="rounded-[4px] border border-line-strong bg-bg p-6 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-[3px] bg-ok-soft text-ok">
                <CircleCheck {...icon} />
              </span>
              <h1 className="mt-5 text-[28px] font-semibold tracking-[-0.025em] text-ink sm:text-[32px]">
                Application received
              </h1>
              <p className="mt-3 max-w-[58ch] text-[15px] leading-relaxed text-ink-2">{success}</p>

              <h2 className="mt-8 text-[16px] font-semibold tracking-[-0.01em] text-ink">What happens next</h2>
              <ol className="mt-4 space-y-3 border-t border-line pt-4">
                {NEXT_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-3 text-[14px] leading-relaxed text-ink-2">
                    <span className="tnum font-semibold text-accent-ink">{pad2(index + 1)}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/login" className="btn btn-primary">
                  Go to sign in
                  <ArrowRight {...icon} />
                </Link>
                <Link to="/" className="btn btn-outline">
                  Back to home
                </Link>
              </div>
            </div>
          </section>
          {aside}
        </div>
      </div>
    );
  }

  return (
    <div className="container-x py-10 lg:py-14">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <section className="lg:col-span-8">
          <div className="rounded-[4px] border border-line bg-bg p-6 sm:p-8">
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-ink sm:text-[32px]">
              Register as a business client
            </h1>
            <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">
              Wholesale accounts are for licensed pharmacies, medical shops and registered business buyers.
              Details are verified by an administrator before ordering opens.
            </p>

            {formError && (
              <Alert tone="danger" className="mt-6">
                {formError}
              </Alert>
            )}

            <form onSubmit={onSubmit} noValidate className="mt-7 space-y-7">
              <div role="group" aria-labelledby="reg-business-heading">
                <h2 id="reg-business-heading" className="text-[15px] font-semibold text-ink">
                  Business details
                </h2>
                <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <TextField
                    id="reg-business"
                    label="Business name"
                    required
                    value={form.businessName}
                    onChange={(event) => update('businessName', event.target.value)}
                    error={errors.businessName}
                    autoComplete="organization"
                    placeholder="e.g. Murugan Super Speciality Pharmacy"
                    className="sm:col-span-2"
                  />
                  <TextField
                    id="reg-name"
                    label="Contact person"
                    required
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                    error={errors.name}
                    autoComplete="name"
                    placeholder="Full name"
                  />
                  <TextField
                    id="reg-phone"
                    label="Phone"
                    required
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value.replace(/[^\d+\-\s]/g, '').slice(0, 15))}
                    error={errors.phone}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    className="tnum"
                  />
                  <TextField
                    id="reg-email"
                    label="Email address"
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) => update('email', event.target.value)}
                    error={errors.email}
                    autoComplete="email"
                    placeholder="you@pharmacy.in"
                  />
                  <TextField
                    id="reg-gstin"
                    label="GSTIN"
                    required
                    value={form.gstin}
                    onChange={(event) => update('gstin', event.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
                    error={errors.gstin}
                    hint={errors.gstin ? undefined : '15 characters, as printed on your GST certificate.'}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="e.g. 33ABCDE1234F1Z5"
                    className="tnum"
                  />
                  <TextField
                    id="reg-licence"
                    label="Drug licence number"
                    required
                    value={form.drugLicense}
                    onChange={(event) => update('drugLicense', event.target.value.toUpperCase().slice(0, 40))}
                    error={errors.drugLicense}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="e.g. TN/ERD/20B/1042"
                    className="tnum"
                  />
                  <div>
                    <label htmlFor="reg-region" className="label">
                      District{' '}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="reg-region"
                      value={form.region}
                      onChange={(event) => update('region', event.target.value)}
                      className="input pr-8"
                      aria-required="true"
                    >
                      {regions.length === 0 && <option value="">No service districts configured yet</option>}
                      {regions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <p className="hint">Your business district. Delivery is checked against your pincode.</p>
                  </div>
                  <TextField
                    id="reg-pincode"
                    label="Delivery pincode"
                    required
                    value={form.pincode}
                    onChange={(event) => update('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))}
                    error={errors.pincode}
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={6}
                    placeholder="6 digits"
                    className="tnum"
                  />
                  <TextField
                    id="reg-address"
                    as="textarea"
                    rows={2}
                    label="Business address"
                    required
                    value={form.address}
                    onChange={(event) => update('address', event.target.value)}
                    error={errors.address}
                    autoComplete="street-address"
                    placeholder="Shop or hospital name, street, landmark, town"
                    className="sm:col-span-2"
                  />
                </div>
              </div>

              <div role="group" aria-labelledby="reg-password-heading" className="border-t border-line pt-6">
                <h2 id="reg-password-heading" className="text-[15px] font-semibold text-ink">
                  Create a password
                </h2>
                <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <TextField
                    id="reg-password"
                    label="Password"
                    required
                    type="password"
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    error={errors.password}
                    hint={errors.password ? undefined : 'At least 8 characters.'}
                    autoComplete="new-password"
                  />
                  <TextField
                    id="reg-confirm"
                    label="Confirm password"
                    required
                    type="password"
                    value={form.confirmPassword}
                    onChange={(event) => update('confirmPassword', event.target.value)}
                    error={errors.confirmPassword}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <div className="border-t border-line pt-6">
                <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full sm:w-auto">
                  {submitting ? 'Submitting application…' : 'Create business account'}
                  <ArrowRight {...icon} />
                </button>
                <p className="mt-3 max-w-[62ch] text-[13px] leading-relaxed text-ink-3">
                  By registering you confirm the GSTIN and drug licence details belong to your business. Accounts
                  with incomplete or mismatched details are rejected by the administrator.
                </p>
              </div>
            </form>
          </div>
        </section>
        {aside}
      </div>
    </div>
  );
}
