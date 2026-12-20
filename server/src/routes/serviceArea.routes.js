import { Router } from 'express';
import mongoose from 'mongoose';
import ServiceArea from '../models/ServiceArea.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, clean, isSixDigitPincode } from '../utils.js';

const router = Router();

const byOrder = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name);

/** GET /api/service-areas — all service regions with their pincode lists. */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const areas = (await ServiceArea.find({})).sort(byOrder);
    res.json({ areas });
  })
);

/** GET /api/service-areas/check?pincode=638001 — is this pincode currently serviceable? */
router.get(
  '/check',
  asyncHandler(async (req, res) => {
    const pincode = String(req.query.pincode || '').trim();
    if (!isSixDigitPincode(pincode)) {
      return res.status(400).json({ serviceable: false, message: 'Enter a valid 6-digit pincode.' });
    }
    const area = await ServiceArea.findServiceable(pincode);

    if (!area) {
      return res.json({
        serviceable: false,
        pincode,
        message: `Delivery is not currently available for pincode ${pincode}.`,
      });
    }

    res.json({
      serviceable: true,
      pincode,
      area: { id: area.id, name: area.name, code: area.code, note: area.note },
      message: `${pincode} is covered under the ${area.name} region.`,
    });
  })
);

/** POST /api/service-areas — create a region (admin). */
router.post(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const name = clean(req.body.name);
    const code = clean(req.body.code || '').toUpperCase();
    const note = clean(req.body.note || '');
    const errors = {};
    if (!name) errors.name = 'Region name is required.';
    if (!code) errors.code = 'Region code is required.';
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Check the highlighted fields.', errors });
    }
    const count = await ServiceArea.countDocuments();
    const area = await ServiceArea.create({
      name,
      code,
      note,
      active: req.body.active !== false,
      sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : count,
      pincodes: [],
    });
    res.status(201).json({ area });
  })
);

/** PUT /api/service-areas/:id — rename / toggle / update note of a region (admin). */
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid service area id.' });
    }
    const update = {};
    if (req.body.name !== undefined) update.name = String(clean(req.body.name) || '');
    if (req.body.code !== undefined) update.code = String(clean(req.body.code) || '').toUpperCase();
    if (req.body.note !== undefined) update.note = String(clean(req.body.note) || '');
    if (req.body.active !== undefined) update.active = Boolean(req.body.active);

    if (update.name !== undefined && !update.name) {
      return res.status(400).json({ message: 'Region name cannot be empty.' });
    }
    if (update.code !== undefined && !update.code) {
      return res.status(400).json({ message: 'Region code cannot be empty.' });
    }

    const area = await ServiceArea.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!area) return res.status(404).json({ message: 'Service area not found.' });
    res.json({ area });
  })
);

/** POST /api/service-areas/:id/pincodes — add a pincode to a region (admin). */
router.post(
  '/:id/pincodes',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid service area id.' });
    }
    const code = String(clean(req.body.code) || '');
    if (!isSixDigitPincode(code)) {
      return res.status(400).json({ message: 'Pincode must be 6 digits.' });
    }
    const area = await ServiceArea.findById(req.params.id);
    if (!area) return res.status(404).json({ message: 'Service area not found.' });
    if (area.pincodes.some((p) => p.code === code)) {
      return res.status(409).json({ message: `${code} is already listed under ${area.name}.` });
    }
    area.pincodes.push({ code, active: true });
    await area.save();
    res.status(201).json({ area });
  })
);

/** PATCH /api/service-areas/:id/pincodes/:code — enable / disable a pincode (admin). */
router.patch(
  '/:id/pincodes/:code',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid service area id.' });
    }
    const area = await ServiceArea.findById(req.params.id);
    if (!area) return res.status(404).json({ message: 'Service area not found.' });
    const entry = area.pincodes.find((p) => p.code === req.params.code);
    if (!entry) return res.status(404).json({ message: 'Pincode not found in this region.' });
    entry.active = req.body.active !== undefined ? Boolean(req.body.active) : !entry.active;
    await area.save();
    res.json({ area });
  })
);

/** DELETE /api/service-areas/:id/pincodes/:code — remove a pincode (admin). */
router.delete(
  '/:id/pincodes/:code',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid service area id.' });
    }
    const area = await ServiceArea.findById(req.params.id);
    if (!area) return res.status(404).json({ message: 'Service area not found.' });
    const before = area.pincodes.length;
    area.pincodes = area.pincodes.filter((p) => p.code !== req.params.code);
    if (area.pincodes.length === before) {
      return res.status(404).json({ message: 'Pincode not found in this region.' });
    }
    await area.save();
    res.json({ area });
  })
);

export default router;
