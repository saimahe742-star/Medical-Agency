import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import api from '../api/client';
import { apiError } from '../lib/format';
import Alert from './Alert';
import Modal from './Modal';

function PincodePanel() {
  const [pincode, setPincode] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const [areas, setAreas] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/service-areas')
      .then(({ data }) => {
        if (!cancelled) setAreas(data.areas || []);
      })
      .catch(() => {
        if (!cancelled) setAreas([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const onChange = (event) => {
    setPincode(event.target.value.replace(/\D/g, '').slice(0, 6));
    if (result) setResult(null);
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(pincode)) {
      setResult({ kind: 'invalid', message: 'Enter a valid 6-digit pincode.' });
      return;
    }
    setChecking(true);
    setResult(null);
    try {
      const { data } = await api.get('/service-areas/check', { params: { pincode } });
      setResult(
        data.serviceable
          ? { kind: 'ok', message: data.message, note: data.area?.note || '', region: data.area?.name || '' }
          : { kind: 'none', message: data.message }
      );
    } catch (error) {
      setResult({ kind: 'invalid', message: apiError(error, 'Could not check this pincode.').message });
    } finally {
      setChecking(false);
    }
  };

  const activeAreas = (areas || []).filter((a) => a.active);

  return (
    <div>
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="pincode-check" className="label">
          Delivery pincode
        </label>
        <div className="flex gap-2.5">
          <input
            id="pincode-check"
            name="pincode"
            value={pincode}
            onChange={onChange}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            placeholder="e.g. 638001"
            autoFocus
            aria-invalid={result?.kind === 'invalid' ? 'true' : undefined}
            aria-describedby={result ? 'pincode-check-result' : 'pincode-check-hint'}
            className="input tnum h-11 text-[16px] tracking-[0.06em]"
          />
          <button type="submit" className="btn btn-primary h-11 shrink-0 px-5" disabled={checking}>
            {checking ? 'Checking…' : 'Check pincode'}
          </button>
        </div>
        <p id="pincode-check-hint" className="hint">
          Delivery is enabled pincode by pincode across our active service regions.
        </p>
      </form>

      <div id="pincode-check-result" aria-live="polite" className="mt-4">
        {result?.kind === 'ok' && (
          <Alert tone="ok">
            <p className="font-medium">{result.region ? `Delivery available · ${result.region} region` : 'Delivery available'}</p>
            <p className="mt-0.5">{result.message}</p>
            {result.note && <p className="mt-1 text-ink-2">Route: {result.note}.</p>}
          </Alert>
        )}
        {result?.kind === 'none' && (
          <div className="flex items-start gap-2.5 rounded-[3px] border-l-2 border-line-strong bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">
            <MapPin size={18} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0 text-ink-3" />
            <div>
              <p className="font-medium text-ink">Not serviceable yet</p>
              <p className="mt-0.5">{result.message}</p>
              <p className="mt-1">Checkout accepts only pincodes that are active below.</p>
            </div>
          </div>
        )}
        {result?.kind === 'invalid' && <Alert tone="danger">{result.message}</Alert>}
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <p className="text-[13px] font-medium text-ink">Active service regions</p>
        {areas === null && <p className="mt-3 text-[13px] text-ink-3">Loading regions…</p>}
        {areas !== null && activeAreas.length === 0 && (
          <p className="mt-3 text-[13px] text-ink-3">No service regions are switched on right now.</p>
        )}
        <ul className="mt-3 space-y-4">
          {activeAreas.map((area) => {
            const pins = area.pincodes.filter((p) => p.active).map((p) => p.code);
            return (
              <li key={area.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium text-ink">
                    {area.name} <span className="ml-1 text-[12px] font-normal text-ink-3">{area.code}</span>
                  </p>
                  <span className="tnum text-[12px] text-ink-3">
                    {pins.length} active pincode{pins.length === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="tnum mt-1 text-[13px] leading-relaxed text-ink-2">
                  {pins.length > 0 ? pins.join(', ') : 'No pincodes switched on yet.'}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Modal wrapper for the public delivery-availability check. */
export default function PincodeModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Check delivery availability"
      description="Enter the delivery pincode to see whether our wholesale routes cover it."
      size="md"
    >
      <PincodePanel />
    </Modal>
  );
}
