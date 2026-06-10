const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    icon: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound index to ensure unique category name per campaign
categorySchema.index({ campaignId: 1, name: 1 }, { unique: true });
categorySchema.index({ campaignId: 1, displayOrder: 1 });

// Virtuals
categorySchema.virtual('nominees', {
  ref: 'Nominee',
  localField: '_id',
  foreignField: 'categoryId',
});

categorySchema.virtual('nomineeCount').get(async function() {
  const Nominee = mongoose.model('Nominee');
  return await Nominee.countDocuments({ categoryId: this._id, isActive: true });
});

module.exports = mongoose.model('Category', categorySchema);