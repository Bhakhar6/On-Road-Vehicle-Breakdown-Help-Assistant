const express = require('express');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();

// Toggle mechanic availability
router.patch('/availability', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.isAvailable = !user.isAvailable;
    await user.save();
    res.json({ isAvailable: user.isAvailable });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to update availability' });
  }
});

// Get mechanic stats
router.get('/stats', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const BreakdownRequest = require('../models/BreakdownRequest');
    const totalJobs = await BreakdownRequest.countDocuments({ acceptedBy: req.user._id, status: 'completed' });
    const ratedJobs = await BreakdownRequest.find({ acceptedBy: req.user._id, rating: { $exists: true } });
    const avgRating = ratedJobs.length > 0
      ? ratedJobs.reduce((s, j) => s + j.rating, 0) / ratedJobs.length
      : 0;

    res.json({ totalJobs, avgRating: Math.round(avgRating * 10) / 10, ratedJobs: ratedJobs.length });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch stats' });
  }
});

module.exports = router;
