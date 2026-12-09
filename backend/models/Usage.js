const mongoose = require('mongoose');

const usageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sessionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    toolName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    usageCount: {
      type: Number,
      default: 1,
      min: 0,
    },
    date: {
      type: String, // YYYY-MM-DD UTC
      required: true,
      maxlength: 16,
    },
  },
  {
    timestamps: true,
  }
);

usageSchema.index({ sessionId: 1, toolName: 1, date: 1 }, { unique: true });

module.exports = mongoose.models.Usage || mongoose.model('Usage', usageSchema);
