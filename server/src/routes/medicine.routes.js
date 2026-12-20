import { Router } from 'express';
import mongoose from 'mongoose';
import Medicine from '../models/Medicine.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, clean, escapeRegex, round2 } from '../utils.js';

const router = Router();

const SORTS = {
  popular: { stock: -1, brandName: 1 },
  name: { brandName: 1 },
  priceAsc: { wholesaleRate: 1 },
  priceDesc: { wholesaleRate: -1 },
};

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function validateMedicinePayload(payload, { partial = false } = {}) {
  const errors = {};
  const stringFields = [
    ['brandName', 'Brand name'],
    ['salt', 'Active chemical salt'],
    ['manufacturer', 'Manufacturer'],
    ['category', 'Category'],
    ['dosageForm', 'Dosage form'],
    ['packSize', 'Pack size'],
  ];

  for (const [key, label] of stringFields) {
    const provided = payload[key] !== undefined;
    if ((!partial || provided) && !String(clean(payload[key]) || '').trim()) {
      errors[key] = `${label} is required.`;
    }
  }

  const numberFields = [
    ['wholesaleRate', 'Wholesale net rate', 0],
    ['mrp', 'MRP', 0],
    ['stock', 'Available stock', 0],
  ];
  for (const [key, label, min] of numberFields) {
    const provided = payload[key] !== undefined;
    if (!partial || provided) {
      const num = Number(payload[key]);
      if (payload[key] === '' || payload[key] === null || !Number.isFinite(num)) {
        errors[key] = `${label} must be a number.`;
      } else if (num < min) {
        errors[key] = `${label} cannot be negative.`;
      } else if (key === 'stock' && !Number.isInteger(num)) {
        errors[key] = 'Stock must be a whole number of units.';
      }
    }
  }

  return errors;
}

function buildMedicineUpdate(body) {
  const out = {};
  const stringFields = ['brandName', 'salt', 'manufacturer', 'category', 'dosageForm', 'packSize', 'batchNumber', 'description'];
  for (const key of stringFields) {
    if (body[key] !== undefined) out[key] = String(clean(body[key]) ?? '').trim();
  }
  out.batchNumber = out.batchNumber ? out.batchNumber.toUpperCase() : out.batchNumber;
  const numberFields = ['wholesaleRate', 'mrp', 'stock'];
  for (const key of numberFields) {
    if (body[key] !== undefined) out[key] = Number(body[key]);
  }
  if (out.mrp !== undefined) out.mrp = round2(out.mrp);
  if (out.wholesaleRate !== undefined) out.wholesaleRate = round2(out.wholesaleRate);
  if (out.stock !== undefined) out.stock = Math.trunc(out.stock);
  return out;
}

/** GET /api/medicines — public catalogue with search, filters, sorting and facets. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, category, manufacturer, dosageForm, inStock } = req.query;
    const sortParam = typeof req.query.sort === 'string' ? req.query.sort : '';
    const sortKey = Object.hasOwn(SORTS, sortParam) ? sortParam : 'popular';

    const filter = {};
    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ brandName: rx }, { salt: rx }, { manufacturer: rx }, { category: rx }];
    }
    if (category) filter.category = String(category);
    if (manufacturer) filter.manufacturer = String(manufacturer);
    if (dosageForm) filter.dosageForm = String(dosageForm);
    if (inStock === '1' || inStock === 'true') filter.stock = { $gt: 0 };

    const [items, totalAll, categories, manufacturers, dosageForms] = await Promise.all([
      Medicine.find(filter).sort(SORTS[sortKey]),
      Medicine.countDocuments({}),
      Medicine.distinct('category'),
      Medicine.distinct('manufacturer'),
      Medicine.distinct('dosageForm'),
    ]);

    res.json({
      items,
      total: items.length,
      totalAll,
      facets: {
        categories: uniqueSorted(categories),
        manufacturers: uniqueSorted(manufacturers),
        dosageForms: uniqueSorted(dosageForms),
      },
    });
  })
);

/** GET /api/medicines/:id — single medicine. */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid medicine id.' });
    }
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ message: 'Medicine not found.' });
    res.json({ medicine });
  })
);

/** POST /api/medicines — add a medicine formulation (admin / staff). */
router.post(
  '/',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    const errors = validateMedicinePayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Check the highlighted fields.', errors });
    }
    const medicine = await Medicine.create(buildMedicineUpdate(req.body));
    res.status(201).json({ medicine });
  })
);

/** PUT /api/medicines/:id — update a medicine (admin / staff). */
router.put(
  '/:id',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid medicine id.' });
    }
    const errors = validateMedicinePayload(req.body, { partial: true });
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Check the highlighted fields.', errors });
    }
    const medicine = await Medicine.findByIdAndUpdate(req.params.id, buildMedicineUpdate(req.body), {
      new: true,
      runValidators: true,
    });
    if (!medicine) return res.status(404).json({ message: 'Medicine not found.' });
    res.json({ medicine });
  })
);

/** DELETE /api/medicines/:id — remove a medicine (admin / staff). */
router.delete(
  '/:id',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid medicine id.' });
    }
    const medicine = await Medicine.findByIdAndDelete(req.params.id);
    if (!medicine) return res.status(404).json({ message: 'Medicine not found.' });
    res.json({ message: 'Medicine removed from the catalogue.' });
  })
);

export default router;
