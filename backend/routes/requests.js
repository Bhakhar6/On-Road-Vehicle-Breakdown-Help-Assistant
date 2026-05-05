const express = require('express');
const BreakdownRequest = require('../models/BreakdownRequest');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();

// ── Geo helper: Haversine distance in km ──────────────────────────────────────
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const RADIUS_KM = 10; // service radius

// ── DRIVER: Post a new breakdown request ──────────────────────────────────────
router.post('/', auth, requireRole('driver'), async (req, res) => {
  const { vehicleType, vehicleNumber, problemCategory, problemDescription, location, urgency } = req.body;
  // location = { address, lat, lng }

  try {
    // Check if driver already has an open/accepted request
    const existing = await BreakdownRequest.findOne({
      driver: req.user._id,
      status: { $in: ['open', 'accepted', 'in_progress'] },
    });
    if (existing) {
      return res.status(400).json({
        msg: 'You already have an active request. Cancel it before posting a new one.',
      });
    }

    // Build GeoJSON coordinates if lat/lng provided
    const locationData = { address: location.address };
    const lat = parseFloat(location.lat);
    const lng = parseFloat(location.lng);
    if (!isNaN(lat) && !isNaN(lng)) {
      locationData.lat = lat;
      locationData.lng = lng;
      locationData.geo = { type: 'Point', coordinates: [lng, lat] };
    }

    const request = new BreakdownRequest({
      driver: req.user._id,
      driverName: req.user.name,
      driverPhone: req.user.phone,
      vehicleType,
      vehicleNumber: vehicleNumber || req.user.vehicleNumber,
      problemCategory,
      problemDescription,
      location: locationData,
      urgency: urgency || 'medium',
    });

    await request.save();

    const io = req.app.get('io');

    // ── Geo-targeted socket emit ──────────────────────────────────────────────
    // Only emit to mechanics whose workshop is within RADIUS_KM of breakdown
    if (!isNaN(lat) && !isNaN(lng)) {
      // Find all available mechanics with a workshop location set
      const nearbyMechanics = await User.find({
        role: 'mechanic',
        isAvailable: true,
        'workshopLocation.lat': { $exists: true },
        'workshopLocation.lng': { $exists: true },
      }).select('_id workshopLocation');

      // Calculate distance for each and emit only to those in radius
      const mechanicSocketMap = req.app.get('mechanicSocketMap') || {};

      for (const mechanic of nearbyMechanics) {
        const dist = haversineKm(
          lat, lng,
          mechanic.workshopLocation.lat,
          mechanic.workshopLocation.lng
        );
        if (dist <= RADIUS_KM) {
          const socketId = mechanicSocketMap[mechanic._id.toString()];
          if (socketId) {
            io.to(socketId).emit('new_request', { ...request.toObject(), distanceKm: Math.round(dist * 10) / 10 });
          } else {
            // fallback: emit to their personal room
            io.to(`mechanic_${mechanic._id}`).emit('new_request', { ...request.toObject(), distanceKm: Math.round(dist * 10) / 10 });
          }
        }
      }
    } else {
      // No coordinates provided — broadcast to all mechanics (fallback)
      io.to('mechanics_room').emit('new_request', request);
    }

    res.status(201).json({ msg: 'Request posted successfully', request });
  } catch (err) {
    console.error('Post request error:', err);
    res.status(500).json({ msg: 'Failed to post request' });
  }
});

// ── DRIVER: Get own requests ───────────────────────────────────────────────────
router.get('/my', auth, requireRole('driver'), async (req, res) => {
  try {
    const requests = await BreakdownRequest.find({ driver: req.user._id })
      .populate('acceptedBy', 'name phone specialization rating')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch requests' });
  }
});

// ── DRIVER: Get active request ─────────────────────────────────────────────────
router.get('/active', auth, requireRole('driver'), async (req, res) => {
  try {
    const request = await BreakdownRequest.findOne({
      driver: req.user._id,
      status: { $in: ['open', 'accepted', 'in_progress'] },
    }).populate('acceptedBy', 'name phone specialization rating experience bio');
    res.json(request || null);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch active request' });
  }
});

// ── DRIVER: Cancel own request ─────────────────────────────────────────────────
router.patch('/:id/cancel', auth, requireRole('driver'), async (req, res) => {
  try {
    const request = await BreakdownRequest.findOne({ _id: req.params.id, driver: req.user._id });
    if (!request) return res.status(404).json({ msg: 'Request not found' });
    if (['completed', 'cancelled'].includes(request.status)) {
      return res.status(400).json({ msg: 'Cannot cancel a completed or already cancelled request' });
    }

    request.status = 'cancelled';
    await request.save();

    const io = req.app.get('io');
    io.to('mechanics_room').emit('request_cancelled', { requestId: request._id });
    io.to(`driver_${req.user._id}`).emit('request_updated', request);

    res.json({ msg: 'Request cancelled', request });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to cancel request' });
  }
});

// ── DRIVER: Rate completed job ─────────────────────────────────────────────────
router.patch('/:id/rate', auth, requireRole('driver'), async (req, res) => {
  const { rating, feedback } = req.body;
  try {
    const request = await BreakdownRequest.findOne({
      _id: req.params.id,
      driver: req.user._id,
      status: 'completed',
    });
    if (!request) return res.status(404).json({ msg: 'Completed request not found' });
    if (request.rating) return res.status(400).json({ msg: 'Already rated' });

    request.rating = rating;
    request.feedback = feedback;
    await request.save();

    // Recalculate mechanic average rating
    const mechanic = await User.findById(request.acceptedBy);
    if (mechanic) {
      const allJobs = await BreakdownRequest.find({ acceptedBy: mechanic._id, rating: { $exists: true } });
      mechanic.rating = Math.round((allJobs.reduce((s, j) => s + j.rating, 0) / allJobs.length) * 10) / 10;
      await mechanic.save();
    }

    res.json({ msg: 'Rating submitted', request });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to submit rating' });
  }
});

// ── MECHANIC: Get open requests within 10 km ──────────────────────────────────
router.get('/open', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const mechanic = await User.findById(req.user._id).select('workshopLocation');

    // Fetch all open requests
    const allOpen = await BreakdownRequest.find({ status: 'open' })
      .populate('driver', 'name phone vehicleType')
      .sort({ createdAt: -1 });

    // If mechanic has no workshop coords, return all (graceful fallback)
    if (
      !mechanic?.workshopLocation?.lat ||
      !mechanic?.workshopLocation?.lng
    ) {
      return res.json(allOpen.map((r) => ({ ...r.toObject(), distanceKm: null })));
    }

    const mLat = mechanic.workshopLocation.lat;
    const mLng = mechanic.workshopLocation.lng;

    // Filter by 10 km radius and attach distance
    const nearby = allOpen
      .filter((r) => {
        if (!r.location?.lat || !r.location?.lng) return true; // no coords → show anyway
        return haversineKm(mLat, mLng, r.location.lat, r.location.lng) <= RADIUS_KM;
      })
      .map((r) => {
        const dist =
          r.location?.lat && r.location?.lng
            ? Math.round(haversineKm(mLat, mLng, r.location.lat, r.location.lng) * 10) / 10
            : null;
        return { ...r.toObject(), distanceKm: dist };
      })
      // sort: first by urgency weight, then by distance
      .sort((a, b) => {
        const urgencyWeight = { critical: 4, high: 3, medium: 2, low: 1 };
        const uw = (urgencyWeight[b.urgency] || 0) - (urgencyWeight[a.urgency] || 0);
        if (uw !== 0) return uw;
        return (a.distanceKm ?? 99) - (b.distanceKm ?? 99);
      });

    res.json(nearby);
  } catch (err) {
    console.error('Fetch open error:', err);
    res.status(500).json({ msg: 'Failed to fetch open requests' });
  }
});

// ── MECHANIC: Accept a request ─────────────────────────────────────────────────
router.patch('/:id/accept', auth, requireRole('mechanic'), async (req, res) => {
  const { estimatedArrival, mechanicNote } = req.body;
  try {
    const request = await BreakdownRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ msg: 'Request not found' });
    if (request.status !== 'open') return res.status(400).json({ msg: 'Request is no longer available' });

    const activeJob = await BreakdownRequest.findOne({
      acceptedBy: req.user._id,
      status: { $in: ['accepted', 'in_progress'] },
    });
    if (activeJob) {
      return res.status(400).json({ msg: 'Complete your current job before accepting a new one' });
    }

    request.status = 'accepted';
    request.acceptedBy = req.user._id;
    request.acceptedAt = new Date();
    request.estimatedArrival = estimatedArrival || '15-30 minutes';
    request.mechanicNote = mechanicNote || '';
    await request.save();

    const populated = await request.populate('acceptedBy', 'name phone specialization rating experience bio workshopLocation');

    const io = req.app.get('io');
    io.to(`driver_${request.driver}`).emit('request_accepted', populated);
    io.to('mechanics_room').emit('request_taken', { requestId: request._id });

    res.json({ msg: 'Request accepted!', request: populated });
  } catch (err) {
    console.error('Accept error:', err);
    res.status(500).json({ msg: 'Failed to accept request' });
  }
});

// ── MECHANIC: Mark as in progress ─────────────────────────────────────────────
router.patch('/:id/progress', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const request = await BreakdownRequest.findOne({ _id: req.params.id, acceptedBy: req.user._id });
    if (!request) return res.status(404).json({ msg: 'Job not found' });
    if (request.status !== 'accepted') return res.status(400).json({ msg: 'Invalid status transition' });

    request.status = 'in_progress';
    await request.save();

    const io = req.app.get('io');
    io.to(`driver_${request.driver}`).emit('request_updated', request);

    res.json({ msg: 'Job marked as in progress', request });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to update status' });
  }
});

// ── MECHANIC: Complete a job ───────────────────────────────────────────────────
router.patch('/:id/complete', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const request = await BreakdownRequest.findOne({ _id: req.params.id, acceptedBy: req.user._id });
    if (!request) return res.status(404).json({ msg: 'Job not found' });
    if (!['accepted', 'in_progress'].includes(request.status)) {
      return res.status(400).json({ msg: 'Invalid status transition' });
    }

    request.status = 'completed';
    request.completedAt = new Date();
    await request.save();

    await User.findByIdAndUpdate(req.user._id, { $inc: { totalJobs: 1 } });

    const io = req.app.get('io');
    io.to(`driver_${request.driver}`).emit('job_completed', request);

    res.json({ msg: 'Job completed!', request });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to complete job' });
  }
});

// ── MECHANIC: Get active job ───────────────────────────────────────────────────
router.get('/mechanic-active', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const job = await BreakdownRequest.findOne({
      acceptedBy: req.user._id,
      status: { $in: ['accepted', 'in_progress'] },
    }).populate('driver', 'name phone vehicleType vehicleNumber');
    res.json(job || null);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch active job' });
  }
});

// ── MECHANIC: Get job history ──────────────────────────────────────────────────
router.get('/mechanic-history', auth, requireRole('mechanic'), async (req, res) => {
  try {
    const jobs = await BreakdownRequest.find({
      acceptedBy: req.user._id,
      status: { $in: ['completed', 'cancelled'] },
    })
      .populate('driver', 'name phone')
      .sort({ createdAt: -1 });
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch job history' });
  }
});

module.exports = router;
