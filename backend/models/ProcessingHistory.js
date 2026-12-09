const mongoose = require('mongoose');

const processingHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    sessionId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },
    toolName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
      index: true,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    outputFileSize: {
      type: Number,
      min: 0,
      default: null,
    },
    processingMode: {
      type: String,
      enum: ['browser', 'server'],
      default: 'browser',
    },
    processingStatus: {
      type: String,
      enum: ['completed', 'failed'],
      default: 'completed',
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: false },
  }
);

// Ensure raw PDF document binary buffers are NEVER stored in MongoDB
module.exports =
  mongoose.models.ProcessingHistory ||
  mongoose.model('ProcessingHistory', processingHistorySchema);
