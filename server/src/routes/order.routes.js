import { Router } from 'express';
import { randomBytes, randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Medicine from '../models/Medicine.js';
import ServiceArea from '../models/ServiceArea.js';
import { protect, authorize } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { asyncHandler, clean, GST_RATE, isSixDigitPincode, round2 } from '../utils.js';

const router = Router();

const CLIENT_FIELDS = 'businessName name email phone gstin drugLicense address region pincode';

function dateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

// 10 characters from 32 symbols ≈ 50 bits, drawn from a CSPRNG so the reference
// cannot be predicted or feasibly enumerated as the public tracking key.
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REF_LENGTH = 10;
const randomRefSuffix = () =>
  Array.from({ length: REF_LENGTH }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join('');

async function generateReference() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const reference = `SMA-${dateStamp()}-${randomRefSuffix()}`;
    const exists = await Order.exists({ reference });
    if (!exists) return reference;
  }
  return `SMA-${dateStamp()}-${randomBytes(7).toString('hex').toUpperCase()}`;
}

// Public tracking shows customer details, so cap lookups per IP.
const trackLimiter = rateLimit({
  name: 'track',
  windowMs: 10 * 60 * 1000,
  max: 100,
  key: (req) => req.ip,
  message: 'Too many tracking requests. Please wait a few minutes and try again.',
});

function generateInvoiceNumber() {
  const yy = String(new Date().getFullYear()).slice(-2);
  return `INV-SMA-${yy}-${Math.floor(10000 + Math.random() * 90000)}`;
}

/** POST /api/orders — a signed-in, approved client places a wholesale order. */
router.post(
  '/',
  protect,
  authorize('client'),
  asyncHandler(async (req, res) => {
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const delivery = req.body.delivery || {};

    if (rawItems.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }

    // Merge duplicate lines and validate quantities.
    const quantityById = new Map();
    for (const line of rawItems) {
      const id = String(line.medicineId || line.medicine || line.id || '');
      const quantity = Number(line.quantity);
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'One or more items in your cart are invalid.' });
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: 'Quantities must be whole numbers of at least 1.' });
      }
      quantityById.set(id, (quantityById.get(id) || 0) + quantity);
    }

    const medicineIds = [...quantityById.keys()];
    const medicines = await Medicine.find({ _id: { $in: medicineIds } });
    const byId = new Map(medicines.map((m) => [m._id.toString(), m]));

    for (const id of medicineIds) {
      if (!byId.has(id)) {
        return res.status(400).json({ message: 'One or more medicines in your cart are no longer in the catalogue.' });
      }
    }

    // Validate delivery fields and pincode serviceability.
    const pincode = clean(delivery.pincode);
    const address = clean(delivery.address);
    const contactName = clean(delivery.contactName);
    const phone = clean(delivery.phone);
    const errors = {};

    if (!isSixDigitPincode(pincode)) errors.pincode = 'Enter a valid 6-digit delivery pincode.';
    if (!address || address.length < 8) errors.address = 'Enter the full delivery address.';
    if (!contactName) errors.contactName = 'Enter the contact person for delivery.';
    if (!phone) errors.phone = 'Enter a contact phone number.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Check the delivery details.', errors });
    }

    const area = await ServiceArea.findServiceable(pincode);
    if (!area) {
      return res.status(400).json({
        message: `Delivery is not currently available for pincode ${pincode}.`,
        errors: { pincode: 'This pincode is not in an active delivery area.' },
      });
    }

    // Stock validation, pricing snapshot and GST (12%).
    let subtotal = 0;
    let gstAmount = 0;
    const items = [];

    for (const [id, quantity] of quantityById) {
      const med = byId.get(id);
      if (med.stock < quantity) {
        return res.status(400).json({
          message: `Only ${med.stock} pack(s) of ${med.brandName} are in stock.`,
        });
      }
      const lineTotal = round2(med.wholesaleRate * quantity);
      subtotal = round2(subtotal + lineTotal);
      gstAmount = round2(gstAmount + round2((lineTotal * GST_RATE) / 100));
      items.push({
        medicine: med._id,
        name: med.brandName,
        salt: med.salt,
        manufacturer: med.manufacturer,
        dosageForm: med.dosageForm,
        packSize: med.packSize,
        batchNumber: med.batchNumber,
        wholesaleRate: med.wholesaleRate,
        mrp: med.mrp,
        gstRate: GST_RATE,
        quantity,
        lineTotal,
      });
    }
    const total = round2(subtotal + gstAmount);

    const order = await Order.create({
      reference: await generateReference(),
      invoiceNumber: generateInvoiceNumber(),
      client: req.user._id,
      items,
      subtotal,
      gstAmount,
      total,
      delivery: {
        region: area.name,
        pincode,
        address,
        contactName,
        phone,
        notes: clean(delivery.notes || ''),
      },
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          at: new Date(),
          note: 'Order placed by client and waiting for confirmation',
          byRole: 'client',
        },
      ],
    });

    await order.populate('client', CLIENT_FIELDS);
    res.status(201).json({ order });
  })
);

/** GET /api/orders/my — order history of the signed-in client. */
router.get(
  '/my',
  protect,
  authorize('client'),
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ client: req.user._id }).sort({ createdAt: -1 });
    res.json({ orders });
  })
);

/** GET /api/orders/track/:reference — public tracking timeline built only from stored status history. */
router.get(
  '/track/:reference',
  trackLimiter,
  asyncHandler(async (req, res) => {
    const reference = String(req.params.reference || '').trim().toUpperCase();
    const order = await Order.findOne({ reference }).populate('client', 'businessName name gstin drugLicense');
    if (!order) {
      return res.status(404).json({ message: 'No order was found for that reference.' });
    }

    res.json({
      order: {
        reference: order.reference,
        invoiceNumber: order.invoiceNumber,
        status: order.status,
        createdAt: order.createdAt,
        statusHistory: order.statusHistory,
        deliveryDetails: order.deliveryDetails,
        delivery: {
          region: order.delivery.region,
          pincode: order.delivery.pincode,
          address: order.delivery.address,
          contactName: order.delivery.contactName,
          phone: order.delivery.phone,
        },
        client: {
          businessName: order.client?.businessName || '',
          name: order.client?.name || '',
          gstin: order.client?.gstin || '',
          drugLicense: order.client?.drugLicense || '',
        },
        items: order.items.map((i) => ({
          name: i.name,
          salt: i.salt,
          manufacturer: i.manufacturer,
          dosageForm: i.dosageForm,
          packSize: i.packSize,
          wholesaleRate: i.wholesaleRate,
          mrp: i.mrp,
          gstRate: i.gstRate,
          quantity: i.quantity,
          lineTotal: i.lineTotal,
        })),
        subtotal: order.subtotal,
        gstAmount: order.gstAmount,
        total: order.total,
      },
    });
  })
);

/** PATCH /api/orders/:id/cancel — a client may cancel their own order while it is still Pending. */
router.patch(
  '/:id/cancel',
  protect,
  authorize('client'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id.' });
    }
    const order = await Order.findOne({ _id: req.params.id, client: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.status !== 'Pending') {
      return res.status(400).json({ message: 'Only orders that are still pending can be cancelled.' });
    }
    // Conditional on Pending so a desk confirmation that lands first is not overwritten.
    const cancelled = await Order.findOneAndUpdate(
      { _id: order._id, client: req.user._id, status: 'Pending' },
      {
        $set: { status: 'Cancelled' },
        $push: {
          statusHistory: {
            status: 'Cancelled',
            at: new Date(),
            note: clean(req.body?.note) || 'Cancelled by client before confirmation',
            byRole: 'client',
          },
        },
      },
      { new: true }
    );
    if (!cancelled) {
      return res.status(409).json({ message: 'This order was just updated by the wholesale desk. Refresh and check its status.' });
    }
    res.json({ order: cancelled });
  })
);

export default router;
