import mongoose from 'mongoose';

const pincodeSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const serviceAreaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    note: { type: String, trim: true, default: '' },
    active: { type: Boolean, default: true },
    pincodes: [pincodeSchema],
    sortOrder: { type: Number, default: 0 },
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

/** Finds the active region whose active pincodes include this pincode. */
serviceAreaSchema.statics.findServiceable = function findServiceable(pincode) {
  return this.findOne({
    active: true,
    pincodes: { $elemMatch: { code: pincode, active: true } },
  }).sort({ sortOrder: 1 });
};

export default mongoose.model('ServiceArea', serviceAreaSchema);
