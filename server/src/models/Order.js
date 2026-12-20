import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

/** Allowed forward transitions of the order lifecycle. */
export const ALLOWED_TRANSITIONS = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Dispatched', 'Cancelled'],
  Dispatched: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const orderItemSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    name: { type: String, required: true },
    salt: { type: String, default: '' },
    manufacturer: { type: String, default: '' },
    dosageForm: { type: String, default: '' },
    packSize: { type: String, default: '' },
    batchNumber: { type: String, default: '' },
    wholesaleRate: { type: Number, required: true },
    mrp: { type: Number, required: true },
    gstRate: { type: Number, default: 12 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, default: Date.now },
    note: { type: String, default: '' },
    byRole: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true },
    invoiceNumber: { type: String, required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    gstAmount: { type: Number, required: true },
    total: { type: Number, required: true },
    delivery: {
      region: { type: String, default: '' },
      pincode: { type: String, required: true },
      address: { type: String, required: true },
      contactName: { type: String, required: true },
      phone: { type: String, required: true },
      notes: { type: String, default: '' },
    },
    status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },
    statusHistory: { type: [statusHistorySchema], default: [] },
    deliveryDetails: {
      assignedTo: { type: String, default: '' },
      vehicle: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    stockDeducted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

export default mongoose.model('Order', orderSchema);
