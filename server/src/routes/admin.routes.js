import { Router } from 'express';
import mongoose from 'mongoose';
import Order, { ALLOWED_TRANSITIONS } from '../models/Order.js';
import Medicine from '../models/Medicine.js';
import User from '../models/User.js';
import { protect, authorize } from '../middleware/auth.js';
import { asyncHandler, clean, LOW_STOCK_THRESHOLD } from '../utils.js';

const router = Router();

const CLIENT_FIELDS = 'businessName name email phone gstin drugLicense address region pincode status createdAt';

const DEFAULT_NOTES = {
  Confirmed: 'Order confirmed by the agency',
  Processing: 'Order is being packed at the dispatch hub',
  Dispatched: 'Handed over to the delivery route',
  Delivered: 'Delivered to the client',
  Cancelled: 'Order cancelled',
};

async function populatedOrder(id) {
  return Order.findById(id).populate('client', CLIENT_FIELDS);
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

/** GET /api/admin/summary — dashboard metrics (admin / staff). */
router.get(
  '/summary',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (_req, res) => {
    const [pendingClientApprovals, totalOrders, catalogMedicines, lowStockList, byStatus, revenueAgg, recentOrders] =
      await Promise.all([
        User.countDocuments({ role: 'client', status: 'pending' }),
        Order.countDocuments({}),
        Medicine.countDocuments({}),
        Medicine.find({ stock: { $lte: LOW_STOCK_THRESHOLD } }).sort({ stock: 1 }).limit(8),
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.aggregate([
          { $match: { status: { $ne: 'Cancelled' } } },
          { $group: { _id: null, total: { $sum: '$total' } } },
        ]),
        Order.find({}).sort({ createdAt: -1 }).limit(6).populate('client', 'businessName name'),
      ]);

    const ordersByStatus = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));

    res.json({
      pendingClientApprovals,
      totalOrders,
      catalogMedicines,
      lowStockMedicines: await Medicine.countDocuments({ stock: { $lte: LOW_STOCK_THRESHOLD } }),
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      revenue: revenueAgg[0] ? Math.round(revenueAgg[0].total * 100) / 100 : 0,
      ordersByStatus,
      lowStockList,
      recentOrders,
    });
  })
);

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

/** GET /api/admin/orders?status=Pending — all wholesale orders. */
router.get(
  '/orders',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    const orders = await Order.find(filter).sort({ createdAt: -1 }).populate('client', CLIENT_FIELDS);
    res.json({ orders });
  })
);

/** GET /api/admin/orders/:id */
router.get(
  '/orders/:id',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id.' });
    }
    const order = await populatedOrder(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json({ order });
  })
);

/**
 * PATCH /api/admin/orders/:id/status
 * body: { status, note?, deliveryDetails?: { assignedTo, vehicle, phone } }
 * Enforces the lifecycle: Pending → Confirmed → Processing → Dispatched → Delivered
 * (Cancelled is allowed from Pending, Confirmed or Processing).
 * Stock is deducted when the order is Confirmed and restored if a deducted order is cancelled.
 */
router.patch(
  '/orders/:id/status',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const nextStatus = clean(req.body.status || '');
    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        message: `An order that is ${order.status} cannot be moved to ${nextStatus || 'that status'}.`,
      });
    }

    // Delivery details can be supplied together with the dispatch step.
    const d = req.body.deliveryDetails;
    const deliveryDetails =
      d && typeof d === 'object'
        ? {
            assignedTo: clean(d.assignedTo ?? order.deliveryDetails.assignedTo) || '',
            vehicle: clean(d.vehicle ?? order.deliveryDetails.vehicle) || '',
            phone: clean(d.phone ?? order.deliveryDetails.phone) || '',
          }
        : null;

    if (nextStatus === 'Dispatched') {
      const { assignedTo, phone } = deliveryDetails || order.deliveryDetails;
      if (!assignedTo || !phone) {
        return res.status(400).json({
          message: 'Enter the delivery person and contact number before dispatching.',
          errors: {
            assignedTo: !assignedTo ? 'Delivery person is required.' : undefined,
            phone: !phone ? 'Contact number is required.' : undefined,
          },
        });
      }
    }

    if (nextStatus === 'Confirmed') {
      const ids = order.items.map((i) => i.medicine);
      const medicines = await Medicine.find({ _id: { $in: ids } });
      const byId = new Map(medicines.map((m) => [m._id.toString(), m]));
      for (const item of order.items) {
        const med = byId.get(item.medicine.toString());
        if (!med) {
          return res.status(400).json({ message: `${item.name} is no longer in the catalogue and cannot be confirmed.` });
        }
        if (med.stock < item.quantity) {
          return res.status(400).json({
            message: `Cannot confirm: only ${med.stock} pack(s) of ${med.brandName} remain in stock.`,
          });
        }
      }
    }

    // Only one request can win the move away from the status we just read.
    const entryAt = new Date();
    const note = clean(req.body.note || '') || DEFAULT_NOTES[nextStatus] || '';
    const claim = { status: order.status };
    const fields = { status: nextStatus };
    if (nextStatus === 'Cancelled') {
      claim.stockDeducted = order.stockDeducted;
      fields.stockDeducted = false;
    }
    if (nextStatus === 'Confirmed') fields.stockDeducted = true;
    if (deliveryDetails) fields.deliveryDetails = deliveryDetails;

    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, ...claim },
      { $set: fields, $push: { statusHistory: { status: nextStatus, at: entryAt, note, byRole: req.user.role } } },
      { new: true }
    );
    if (!claimed) {
      return res.status(409).json({ message: 'This order was just updated by someone else. Refresh and try again.' });
    }

    if (nextStatus === 'Confirmed') {
      const deducted = [];
      for (const item of claimed.items) {
        const result = await Medicine.updateOne(
          { _id: item.medicine, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } }
        );
        if (result.matchedCount === 0) {
          // Another order took the stock first: put back what we took and undo the claim.
          for (const done of deducted) {
            await Medicine.updateOne({ _id: done.medicine }, { $inc: { stock: done.quantity } });
          }
          await Order.updateOne(
            { _id: claimed._id, status: 'Confirmed', 'statusHistory.at': entryAt },
            { $set: { status: order.status, stockDeducted: false }, $pull: { statusHistory: { at: entryAt } } }
          );
          const med = await Medicine.findById(item.medicine);
          return res.status(400).json({
            message: `Cannot confirm: only ${med?.stock ?? 0} pack(s) of ${med?.brandName || item.name} remain in stock.`,
          });
        }
        deducted.push(item);
      }
    }

    if (nextStatus === 'Cancelled' && order.stockDeducted) {
      for (const item of claimed.items) {
        await Medicine.updateOne({ _id: item.medicine }, { $inc: { stock: item.quantity } });
      }
    }

    const fresh = await populatedOrder(order._id);
    res.json({ order: fresh });
  })
);

/** PATCH /api/admin/orders/:id/delivery — update delivery details without changing status. */
router.patch(
  '/orders/:id/delivery',
  protect,
  authorize('admin', 'staff'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const d = req.body || {};
    order.deliveryDetails = {
      assignedTo: clean(d.assignedTo ?? order.deliveryDetails.assignedTo) || '',
      vehicle: clean(d.vehicle ?? order.deliveryDetails.vehicle) || '',
      phone: clean(d.phone ?? order.deliveryDetails.phone) || '',
    };
    await order.save();
    const fresh = await populatedOrder(order._id);
    res.json({ order: fresh });
  })
);

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

/** GET /api/admin/clients?status=pending|approved|rejected (admin). */
router.get(
  '/clients',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const filter = { role: 'client' };
    if (req.query.status) filter.status = String(req.query.status);
    const clients = await User.find(filter).sort({ createdAt: -1 });
    res.json({ clients: clients.map((c) => c.toJSON()) });
  })
);

/** PATCH /api/admin/clients/:id/approve — approve a pending business client (admin). */
router.patch(
  '/clients/:id/approve',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid client id.' });
    }
    const client = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'client' },
      { status: 'approved' },
      { new: true }
    );
    if (!client) return res.status(404).json({ message: 'Client not found.' });
    res.json({ client: client.toJSON() });
  })
);

/** PATCH /api/admin/clients/:id/reject — reject a pending business client (admin). */
router.patch(
  '/clients/:id/reject',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid client id.' });
    }
    const client = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'client' },
      { status: 'rejected' },
      { new: true }
    );
    if (!client) return res.status(404).json({ message: 'Client not found.' });
    res.json({ client: client.toJSON() });
  })
);

export default router;
