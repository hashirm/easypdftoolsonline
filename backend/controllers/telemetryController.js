const ProcessingHistory = require('../models/ProcessingHistory');
const Usage = require('../models/Usage');
const { getDatabaseStatus } = require('../utils/db');

const ALLOWED_TOOLS = new Set([
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'rotate-pdf',
  'delete-pdf-pages',
  'watermark-pdf',
  'word-to-pdf',
  'pdf-to-word',
  'protect-pdf',
  'unlock-pdf',
  'organize-pdf',
  'pdf-page-numbers',
  'pdf-to-text',
  'ai-pdf-summarizer',
  'chat-with-pdf',
  'pdf-translator',
  'ai-ocr',
  'pdf-to-excel',
]);

async function recordUsageAndHistory(req, res, next) {
  try {
    const {
      sessionId = 'anonymous',
      toolName,
      originalFileName = 'document.pdf',
      fileSize = 0,
      outputFileSize = null,
      processingStatus = 'completed',
      processingMode = 'browser',
    } = req.body || {};

    if (!toolName || !ALLOWED_TOOLS.has(toolName)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or unsupported toolName.',
      });
    }

    const dbStatus = getDatabaseStatus();
    if (!dbStatus.connected) {
      return res.status(202).json({
        success: true,
        recorded: false,
        reason: 'database_not_connected',
      });
    }

    const safeSession = String(sessionId).slice(0, 120);
    const safeFilename = String(originalFileName).replace(/[\\/]/g, '_').slice(0, 255);
    const today = new Date().toISOString().slice(0, 10);

    await Promise.all([
      ProcessingHistory.create({
        sessionId: safeSession,
        toolName,
        originalFileName: safeFilename,
        fileSize: Math.max(0, Number(fileSize) || 0),
        outputFileSize: outputFileSize != null ? Math.max(0, Number(outputFileSize) || 0) : null,
        processingMode: processingMode === 'server' ? 'server' : 'browser',
        processingStatus: processingStatus === 'failed' ? 'failed' : 'completed',
      }),
      Usage.findOneAndUpdate(
        { sessionId: safeSession, toolName, date: today },
        { $inc: { usageCount: 1 } },
        { upsert: true, new: true }
      ),
    ]);

    return res.status(201).json({
      success: true,
      recorded: true,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPlatformStats(req, res, next) {
  try {
    const dbStatus = getDatabaseStatus();
    if (!dbStatus.connected) {
      return res.status(200).json({
        success: true,
        databaseConnected: false,
        stats: [],
      });
    }

    const stats = await Usage.aggregate([
      {
        $group: {
          _id: '$toolName',
          totalRuns: { $sum: '$usageCount' },
        },
      },
      { $sort: { totalRuns: -1 } },
    ]);

    return res.status(200).json({
      success: true,
      databaseConnected: true,
      stats,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  recordUsageAndHistory,
  getPlatformStats,
};
