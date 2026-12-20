import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
  {
    brandName: { type: String, required: true, trim: true },
    salt: { type: String, required: true, trim: true },
    manufacturer: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    dosageForm: { type: String, required: true, trim: true },
    packSize: { type: String, required: true, trim: true },
    wholesaleRate: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    batchNumber: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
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

export default mongoose.model('Medicine', medicineSchema);
