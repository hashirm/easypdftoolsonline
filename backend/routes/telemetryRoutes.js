const express = require('express');
const {
  recordUsageAndHistory,
  getPlatformStats,
} = require('../controllers/telemetryController');

const router = express.Router();

router.post('/record', recordUsageAndHistory);
router.get('/stats', getPlatformStats);

module.exports = router;
