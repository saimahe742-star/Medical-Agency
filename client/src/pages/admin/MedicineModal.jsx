import { useEffect, useState } from 'react';
import api from '../../api/client';
import Alert from '../../components/Alert';
import Modal from '../../components/Modal';
import TextField from '../../components/TextField';
import { apiError } from '../../lib/format';

const DEFAULT_DOSAGE_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'Sachet'];

const EMPTY_FORM = {
  brandName: '',
  salt: '',
  manufacturer: '',
  category: '',
  dosageForm: 'Tablet',
  packSize: '',
  wholesaleRate: '',
  mrp: '',
  stock: '',
  batchNumber: '',
  description: '',
};

const LABELS = {
  brandName: 'Brand name',
  salt: 'Active chemical salt',
  manufacturer: 'Manufacturer',
  category: 'Category',
  dosageForm: 'Dosage form',
  packSize: 'Pack size',
};

function toForm(medicine) {
  return {
    brandName: medicine.brandName || '',
    salt: medicine.salt || '',
    manufacturer: medicine.manufacturer || '',
    category: medicine.category || '',
    dosageForm: medicine.dosageForm || 'Tablet',
    packSize: medicine.packSize || '',
    wholesaleRate: String(medicine.wholesaleRate ?? ''),
    mrp: String(medicine.mrp ?? ''),
    stock: String(medicine.stock ?? ''),
    batchNumber: medicine.batchNumber || '',
    description: medicine.description || '',
  };
}

/**
 * Add / edit medicine dialog used from the admin control hub.
 * Client-side checks mirror the server rules; server validation errors are mapped back to fields.
 */
export default function MedicineModal({ open, medicine, categories = [], dosageForms = [], onClose, onSaved }) {
  const isEdit = Boolean(medicine);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(medicine ? toForm(medicine) : EMPTY_FORM);
    setErrors({});
    setFormError('');
    setSaving(false);
  }, [open, medicine]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    Object.keys(LABELS).forEach((key) => {
      if (!String(form[key]).trim()) next[key] = `${LABELS[key]} is required.`;
    });
    const rate = Number(form.wholesaleRate);
    if (form.wholesaleRate.trim() === '' || !Number.isFinite(rate) || rate < 0) {
      next.wholesaleRate = 'Enter a wholesale net rate of 0 or more.';
    }
    const mrp = Number(form.mrp);
    if (form.mrp.trim() === '' || !Number.isFinite(mrp) || mrp < 0) {
      next.mrp = 'Enter an MRP of 0 or more.';
    }
    const stock = Number(form.stock);
    if (form.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) {
      next.stock = 'Stock must be a whole number of packs, 0 or more.';
    }
    return next;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      brandName: form.brandName.trim(),
      salt: form.salt.trim(),
      manufacturer: form.manufacturer.trim(),
      category: form.category.trim(),
      dosageForm: form.dosageForm.trim(),
      packSize: form.packSize.trim(),
      wholesaleRate: Number(form.wholesaleRate),
      mrp: Number(form.mrp),
      stock: Number(form.stock),
      batchNumber: form.batchNumber.trim().toUpperCase(),
      description: form.description.trim(),
    };

    setSaving(true);
    try {
      const response = isEdit
        ? await api.put(`/medicines/${medicine.id}`, payload)
        : await api.post('/medicines', payload);
      onSaved(response.data.medicine, isEdit);
    } catch (error) {
      const parsed = apiError(error, 'The medicine could not be saved.');
      setFormError(parsed.message);
      if (Object.keys(parsed.errors).length > 0) setErrors(parsed.errors);
    } finally {
      setSaving(false);
    }
  };

  const dosageOptions = [...new Set([...DEFAULT_DOSAGE_FORMS, ...dosageForms])];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={isEdit ? `Edit ${medicine.brandName}` : 'Add medicine'}
      description={
        isEdit
          ? 'Update pricing, stock or catalogue details. Changes appear on the storefront immediately.'
          : 'Add a formulation to the wholesale catalogue. Fields marked * appear on the storefront.'
      }
    >
      <form onSubmit={onSubmit} noValidate>
        {formError && (
          <Alert tone="danger" className="mb-5">
            {formError}
          </Alert>
        )}

        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          <TextField
            id="med-brand"
            label="Brand name"
            required
            value={form.brandName}
            onChange={(event) => update('brandName', event.target.value)}
            error={errors.brandName}
            placeholder="e.g. Dolo 650 Tablet"
            className="sm:col-span-2"
          />
          <TextField
            id="med-salt"
            label="Active chemical salt"
            required
            value={form.salt}
            onChange={(event) => update('salt', event.target.value)}
            error={errors.salt}
            placeholder="e.g. Paracetamol (650mg)"
            className="sm:col-span-2"
          />
          <TextField
            id="med-manufacturer"
            label="Manufacturer"
            required
            value={form.manufacturer}
            onChange={(event) => update('manufacturer', event.target.value)}
            error={errors.manufacturer}
            placeholder="e.g. Micro Labs Ltd"
          />
          <TextField
            id="med-category"
            label="Category"
            required
            value={form.category}
            onChange={(event) => update('category', event.target.value)}
            error={errors.category}
            list="medicine-category-options"
            autoComplete="off"
            placeholder="e.g. Analgesics, NSAIDs & Pain Relief"
          />
          <TextField
            id="med-dosage"
            label="Dosage form"
            required
            value={form.dosageForm}
            onChange={(event) => update('dosageForm', event.target.value)}
            error={errors.dosageForm}
            list="medicine-dosage-options"
            autoComplete="off"
            placeholder="e.g. Tablet"
          />
          <TextField
            id="med-pack"
            label="Pack size"
            required
            value={form.packSize}
            onChange={(event) => update('packSize', event.target.value)}
            error={errors.packSize}
            placeholder="e.g. 10x10 Tablets Strip Box"
          />
          <TextField
            id="med-rate"
            label="Wholesale net rate (₹)"
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={form.wholesaleRate}
            onChange={(event) => update('wholesaleRate', event.target.value)}
            error={errors.wholesaleRate}
            placeholder="e.g. 148.00"
            className="tnum"
          />
          <TextField
            id="med-mrp"
            label="MRP (₹)"
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={form.mrp}
            onChange={(event) => update('mrp', event.target.value)}
            error={errors.mrp}
            placeholder="e.g. 188.00"
            className="tnum"
          />
          <TextField
            id="med-stock"
            label="Available stock (packs)"
            required
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={form.stock}
            onChange={(event) => update('stock', event.target.value)}
            error={errors.stock}
            hint={errors.stock ? undefined : 'Whole packs on hand at the Erode warehouse.'}
            placeholder="e.g. 370"
            className="tnum"
          />
          <TextField
            id="med-batch"
            label="Batch number"
            value={form.batchNumber}
            onChange={(event) => update('batchNumber', event.target.value.toUpperCase())}
            error={errors.batchNumber}
            placeholder="e.g. DLO-2651"
            className="tnum"
          />
          <TextField
            id="med-description"
            as="textarea"
            rows={3}
            label="Description / indications"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            error={errors.description}
            placeholder="What the formulation is used for, as shown on the storefront."
            className="sm:col-span-2"
          />
        </div>

        <datalist id="medicine-category-options">
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <datalist id="medicine-dosage-options">
          {dosageOptions.map((form_) => (
            <option key={form_} value={form_} />
          ))}
        </datalist>

        <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
          <button type="button" onClick={onClose} className="btn btn-outline" disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add medicine'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
