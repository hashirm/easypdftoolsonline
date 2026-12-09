const express = require('express');
const ContactMessage = require('../models/ContactMessage');
const { getDatabaseStatus } = require('../utils/db');

const router = express.Router();

function stripControlChars(str = '') {
  // eslint-disable-next-line no-control-regex
  return String(str).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
}

router.post('/', async (req, res, next) => {
  try {
    const name = stripControlChars(req.body?.name).slice(0, 120);
    const email = stripControlChars(req.body?.email).toLowerCase().slice(0, 180);
    const subject = stripControlChars(req.body?.subject).slice(0, 200);
    const message = stripControlChars(req.body?.message).slice(0, 4000);

    if (!name || name.length < 2) {
      return res.status(400).json({ success: false, error: 'Please provide your name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (!subject || subject.length < 3) {
      return res.status(400).json({ success: false, error: 'Please provide a topic or subject.' });
    }
    if (!message || message.length < 10) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a message of at least 10 characters.',
      });
    }

    const dbStatus = getDatabaseStatus();
    if (dbStatus.connected) {
      await ContactMessage.create({ name, email, subject, message });
      return res.status(201).json({
        success: true,
        stored: true,
        message: 'Your inquiry has been received.',
      });
    }

    return res.status(202).json({
      success: true,
      stored: false,
      message: 'Your inquiry has been acknowledged.',
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
