import { useEffect, useState } from 'react';
import { Pencil, Plus, Power, X } from 'lucide-react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import TextField from '../../components/TextField';
import { apiError, cx, pad2 } from '../../lib/format';

const icon = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true' };
const EMPTY_AREA = { name: '', code: '', note: '' };

function sortAreas(list) {
  return [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
}

function AreaModal({ open, area, onClose, onSaved }) {
  const isEdit = Boolean(area);
  const [form, setForm] = useState(EMPTY_AREA);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(area ? { name: area.name || '', code: area.code || '', note: area.note || '' } : EMPTY_AREA);
    setErrors({});
    setFormError('');
    setSaving(false);
  }, [open, area]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const next = {};
    if (!form.name.trim()) next.name = 'Region name is required.';
    if (!form.code.trim()) next.code = 'Region code is required.';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length > 0) return;

    const payload = { name: form.name.trim(), code: form.code.trim().toUpperCase(), note: form.note.trim() };
    setSaving(true);
    try {
      const response = isEdit
        ? await api.put(`/service-areas/${area.id}`, payload)
        : await api.post('/service-areas', payload);
      onSaved(response.data.area, isEdit);
    } catch (err) {
      const parsed = apiError(err, 'The region could not be saved.');
      setFormError(parsed.message);
      if (Object.keys(parsed.errors).length > 0) setErrors(parsed.errors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isEdit ? `Edit ${area.name}` : 'Add a service region'}
      description={
        isEdit
          ? 'Rename the district, change its route note or code. Pincodes are managed on the region card.'
          : 'Regions group the delivery pincodes the agency serves. Add pincodes after creating the region.'
      }
    >
      <form onSubmit={onSubmit} noValidate>
        {formError && (
          <Alert tone="danger" className="mb-5">
            {formError}
          </Alert>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="area-name"
            label="District / region name"
            required
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            error={errors.name}
            placeholder="e.g. Tiruppur"
          />
          <TextField
            id="area-code"
            label="Region code"
            required
            value={form.code}
            onChange={(event) => update('code', event.target.value.toUpperCase().slice(0, 12))}
            error={errors.code}
            hint={errors.code ? undefined : 'Short code shown in the ledger, e.g. TPR.'}
            placeholder="e.g. TPR"
            className="tnum"
          />
          <TextField
            id="area-note"
            label="Route note"
            value={form.note}
            onChange={(event) => update('note', event.target.value)}
            error={errors.note}
            hint={errors.note ? undefined : 'Shown on the home page next to this district.'}
            placeholder="e.g. Weekly route — Tuesdays and Fridays"
            className="sm:col-span-2"
          />
        </div>
        <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
          <button type="button" onClick={onClose} disabled={saving} className="btn btn-outline">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save region' : 'Add region'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AreasTab({ onChanged }) {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(null);
  const [areaModal, setAreaModal] = useState({ open: false, area: null });
  const [pinInputs, setPinInputs] = useState({});
  const [pinErrors, setPinErrors] = useState({});
  const [areaErrors, setAreaErrors] = useState({});
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/service-areas')
      .then(({ data }) => {
        if (active) setAreas(sortAreas(data.areas || []));
      })
      .catch((err) => {
        if (active) setError(apiError(err, 'Service regions could not be loaded.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const replaceArea = (updated) => {
    setAreas((current) => sortAreas(current.map((area) => (area.id === updated.id ? updated : area))));
  };

  const setAreaError = (areaId, message) => {
    setAreaErrors((current) => {
      const next = { ...current };
      if (message) next[areaId] = message;
      else delete next[areaId];
      return next;
    });
  };

  const handleAreaSaved = (area, wasEdit) => {
    if (wasEdit) replaceArea(area);
    else setAreas((current) => sortAreas([...current, area]));
    setAreaModal({ open: false, area: null });
    setNotice({
      tone: 'ok',
      message: wasEdit
        ? `${area.name} updated.`
        : `${area.name} added. Add at least one delivery pincode so clients can order to this district.`,
    });
    onChanged?.();
  };

  const toggleArea = async (area) => {
    const key = `area:${area.id}`;
    if (busy) return;
    setBusy(key);
    setAreaError(area.id, '');
    setNotice(null);
    try {
      const { data } = await api.put(`/service-areas/${area.id}`, { active: !area.active });
      replaceArea(data.area);
      setNotice({
        tone: data.area.active ? 'ok' : 'info',
        message: data.area.active
          ? `${data.area.name} is active again. Its enabled pincodes can receive orders.`
          : `${data.area.name} is paused. Checkout now rejects every pincode in this district.`,
      });
      onChanged?.();
    } catch (err) {
      setAreaError(area.id, apiError(err, 'The region could not be updated.').message);
    } finally {
      setBusy(null);
    }
  };

  const addPincode = async (event, area) => {
    event.preventDefault();
    const code = (pinInputs[area.id] || '').trim();
    if (!/^\d{6}$/.test(code)) {
      setPinErrors((current) => ({ ...current, [area.id]: 'Enter a 6-digit pincode.' }));
      return;
    }
    if (busy) return;
    setBusy(`add:${area.id}`);
    setPinErrors((current) => ({ ...current, [area.id]: '' }));
    setAreaError(area.id, '');
    setNotice(null);
    try {
      const { data } = await api.post(`/service-areas/${area.id}/pincodes`, { code });
      replaceArea(data.area);
      setPinInputs((current) => ({ ...current, [area.id]: '' }));
      setNotice({ tone: 'ok', message: `Pincode ${code} added to ${area.name} and enabled for delivery.` });
      onChanged?.();
    } catch (err) {
      setPinErrors((current) => ({ ...current, [area.id]: apiError(err, 'The pincode could not be added.').message }));
    } finally {
      setBusy(null);
    }
  };

  const togglePincode = async (area, pincode) => {
    const key = `pin:${area.id}:${pincode.code}`;
    if (busy) return;
    setBusy(key);
    setAreaError(area.id, '');
    setNotice(null);
    try {
      const { data } = await api.patch(`/service-areas/${area.id}/pincodes/${pincode.code}`, {
        active: !pincode.active,
      });
      replaceArea(data.area);
      setNotice({
        tone: pincode.active ? 'info' : 'ok',
        message: pincode.active
          ? `Pincode ${pincode.code} disabled — orders to this pincode will be rejected at checkout.`
          : `Pincode ${pincode.code} enabled — ${area.name} orders can be delivered here.`,
      });
      onChanged?.();
    } catch (err) {
      setAreaError(area.id, apiError(err, 'The pincode could not be updated.').message);
    } finally {
      setBusy(null);
    }
  };

  const removePincode = async (area, pincode) => {
    const key = `pin:${area.id}:${pincode.code}`;
    if (busy) return;
    setBusy(key);
    setAreaError(area.id, '');
    setNotice(null);
    try {
      const { data } = await api.delete(`/service-areas/${area.id}/pincodes/${pincode.code}`);
      replaceArea(data.area);
      setNotice({ tone: 'info', message: `Pincode ${pincode.code} removed from ${area.name}.` });
      onChanged?.();
    } catch (err) {
      setAreaError(area.id, apiError(err, 'The pincode could not be removed.').message);
    } finally {
      setBusy(null);
    }
  };

  const totalPins = areas.reduce((sum, area) => sum + area.pincodes.length, 0);
  const activePins = areas.reduce(
    (sum, area) => sum + (area.active ? area.pincodes.filter((p) => p.active).length : 0),
    0
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Service areas &amp; PIN codes</h2>
          <p className="mt-1 max-w-[72ch] text-[14px] leading-relaxed text-ink-2">
            Checkout accepts an order only when its delivery pincode is enabled inside an active region. Pausing a
            region disables every pincode in it without deleting the list.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setAreaModal({ open: true, area: null })}
            className="btn btn-primary btn-sm"
          >
            <Plus {...icon} />
            Add region
          </button>
        </div>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-5">
          {notice.message}
        </Alert>
      )}

      {loading && areas.length === 0 && (
        <p className="mt-8 text-sm text-ink-3" role="status" aria-live="polite">
          Loading service regions…
        </p>
      )}

      {!loading && error && (
        <Alert tone="danger" className="mt-5">
          {error}{' '}
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="font-medium underline underline-offset-2"
          >
            Try again
          </button>
        </Alert>
      )}

      {!loading && !error && (
        <>
          <dl className="mt-6 grid gap-px overflow-hidden rounded-[4px] border border-line bg-line sm:grid-cols-3">
            <div className="bg-bg px-5 py-4">
              <dt className="text-[13px] text-ink-3">Regions configured</dt>
              <dd className="tnum mt-2 text-[26px] font-semibold leading-none tracking-[-0.025em] text-ink">
                {areas.length}
                <span className="ml-2 text-[13px] font-normal text-ink-3">
                  {areas.filter((area) => area.active).length} active
                </span>
              </dd>
            </div>
            <div className="bg-bg px-5 py-4">
              <dt className="text-[13px] text-ink-3">Pincodes listed</dt>
              <dd className="tnum mt-2 text-[26px] font-semibold leading-none tracking-[-0.025em] text-ink">
                {totalPins}
              </dd>
            </div>
            <div className="bg-bg px-5 py-4">
              <dt className="text-[13px] text-ink-3">Accepting orders</dt>
              <dd className="tnum mt-2 text-[26px] font-semibold leading-none tracking-[-0.025em] text-ink">
                {activePins}
                <span className="ml-2 text-[13px] font-normal text-ink-3">enabled pincodes</span>
              </dd>
            </div>
          </dl>

          {areas.length === 0 && (
            <div className="mt-6 rounded-[4px] border border-line px-6 py-12 text-center">
              <p className="text-[16px] font-medium text-ink">No service regions yet.</p>
              <p className="mx-auto mt-1.5 max-w-[50ch] text-[14px] leading-relaxed text-ink-2">
                Add the first district and its delivery pincodes so business clients can check out.
              </p>
              <button type="button" onClick={() => setAreaModal({ open: true, area: null })} className="btn btn-primary btn-sm mt-5">
                <Plus {...icon} />
                Add region
              </button>
            </div>
          )}

          <ul className="mt-6 grid gap-5 xl:grid-cols-2">
            {areas.map((area, index) => {
              const enabled = area.pincodes.filter((p) => p.active).length;
              const inputId = `pin-input-${area.id}`;
              const pinError = pinErrors[area.id];
              const areaError = areaErrors[area.id];
              const addBusy = busy === `add:${area.id}`;
              const areaBusy = busy === `area:${area.id}`;
              const sortedPins = [...area.pincodes].sort((a, b) => a.code.localeCompare(b.code));

              return (
                <li key={area.id} className="rounded-[4px] border border-line bg-bg">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="flex min-w-0 gap-3">
                      <span className="tnum pt-0.5 text-[13px] font-semibold text-accent-ink">{pad2(index + 1)}</span>
                      <div className="min-w-0">
                        <h3 className="flex flex-wrap items-baseline gap-x-2 text-[17px] font-semibold tracking-[-0.015em] text-ink">
                          {area.name}
                          <span className="tnum text-[12px] font-normal text-ink-3">{area.code}</span>
                        </h3>
                        <p className="mt-1 text-[13px] leading-snug text-ink-2">
                          {area.note || 'No route note recorded.'}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2.5">
                          <StatusBadge tone={area.active ? 'ok' : 'warn'}>
                            {area.active ? 'Active' : 'Paused'}
                          </StatusBadge>
                          <span className="tnum text-[12px] text-ink-3">
                            {enabled} of {area.pincodes.length} pincodes enabled
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setAreaModal({ open: true, area })}
                        className="btn btn-outline btn-sm"
                      >
                        <Pencil {...icon} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArea(area)}
                        disabled={Boolean(busy)}
                        className={cx('btn btn-sm', area.active ? 'btn-danger' : 'btn-primary')}
                      >
                        <Power {...icon} />
                        {areaBusy ? 'Saving…' : area.active ? 'Pause region' : 'Activate region'}
                      </button>
                    </div>
                  </div>

                  <div className="px-5 py-4">
                    {areaError && (
                      <Alert tone="danger" className="mb-4">
                        {areaError}
                      </Alert>
                    )}

                    {sortedPins.length === 0 ? (
                      <p className="text-[13px] leading-relaxed text-ink-3">
                        No pincodes in this region yet. Add the first delivery pincode below.
                      </p>
                    ) : (
                      <ul className="grid gap-2 sm:grid-cols-2" aria-label={`Pincodes in ${area.name}`}>
                        {sortedPins.map((pincode) => {
                          const key = `pin:${area.id}:${pincode.code}`;
                          const pinBusy = busy === key;
                          return (
                            <li
                              key={pincode.code}
                              className={cx(
                                'flex items-center justify-between gap-2 rounded-[3px] border px-2.5 py-1.5',
                                pincode.active ? 'border-line bg-surface' : 'border-line bg-bg'
                              )}
                            >
                              <span className="flex min-w-0 items-baseline gap-2">
                                <span
                                  className={cx(
                                    'tnum text-[14px] font-medium tracking-[0.02em]',
                                    pincode.active ? 'text-ink' : 'text-ink-3 line-through'
                                  )}
                                >
                                  {pincode.code}
                                </span>
                                <span className={cx('text-[12px]', pincode.active ? 'text-ok' : 'text-ink-3')}>
                                  {pincode.active ? 'Enabled' : 'Disabled'}
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => togglePincode(area, pincode)}
                                  disabled={Boolean(busy)}
                                  className="rounded-[3px] px-2 py-1 text-[12px] font-medium text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink disabled:opacity-45"
                                  aria-label={`${pincode.active ? 'Disable' : 'Enable'} pincode ${pincode.code} in ${area.name}`}
                                >
                                  {pinBusy ? '…' : pincode.active ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removePincode(area, pincode)}
                                  disabled={Boolean(busy)}
                                  className="flex h-7 w-7 items-center justify-center rounded-[3px] text-ink-3 transition-colors duration-150 hover:bg-surface-2 hover:text-danger disabled:opacity-45"
                                  aria-label={`Remove pincode ${pincode.code} from ${area.name}`}
                                  title="Remove pincode"
                                >
                                  <X {...icon} />
                                </button>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <form onSubmit={(event) => addPincode(event, area)} noValidate className="mt-4 border-t border-line pt-4">
                      <label htmlFor={inputId} className="label">
                        Add a delivery pincode to {area.name}
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          id={inputId}
                          value={pinInputs[area.id] || ''}
                          onChange={(event) => {
                            const value = event.target.value.replace(/\D/g, '').slice(0, 6);
                            setPinInputs((current) => ({ ...current, [area.id]: value }));
                            if (pinErrors[area.id]) setPinErrors((current) => ({ ...current, [area.id]: '' }));
                          }}
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete="off"
                          placeholder="6-digit pincode"
                          aria-invalid={pinError ? 'true' : undefined}
                          className={cx('input tnum h-9 max-w-[220px] text-[13px]', pinError && 'input-invalid')}
                        />
                        <button
                          type="submit"
                          disabled={addBusy || Boolean(busy)}
                          className="btn btn-outline btn-sm h-9"
                        >
                          <Plus {...icon} />
                          {addBusy ? 'Adding…' : 'Add pincode'}
                        </button>
                      </div>
                      {pinError && (
                        <p className="field-error" role="alert">
                          {pinError}
                        </p>
                      )}
                      {!pinError && (
                        <p className="hint">
                          New pincodes start enabled. Disable one temporarily instead of removing it when a route
                          pauses.
                        </p>
                      )}
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <AreaModal
        open={areaModal.open}
        area={areaModal.area}
        onClose={() => setAreaModal({ open: false, area: null })}
        onSaved={handleAreaSaved}
      />
    </div>
  );
}
