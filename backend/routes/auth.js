const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const router = express.Router();

// ── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Build the workshopLocation sub-document from flat fields.
 * Accepts: { workshopAddress, workshopLat, workshopLng }
 */
function buildWorkshopLocation(workshopAddress, workshopLat, workshopLng) {
  if (!workshopAddress) return undefined;

  const loc = { address: workshopAddress };

  const lat = parseFloat(workshopLat);
  const lng = parseFloat(workshopLng);

  if (!isNaN(lat) && !isNaN(lng)) {
    loc.lat = lat;
    loc.lng = lng;
    // GeoJSON uses [longitude, latitude] order
    loc.geo = { type: 'Point', coordinates: [lng, lat] };
  }

  return loc;
}

// ── Register ───────────────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const {
    name, email, password, phone, role,
    // mechanic
    specialization, experience, bio,
    workshopAddress, workshopLat, workshopLng,
    // driver
    vehicleType, vehicleNumber,
  } = req.body;

  try {
    if (!['driver', 'mechanic'].includes(role)) {
      return res.status(400).json({ msg: 'Invalid role. Must be driver or mechanic.' });
    }

    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ msg: 'User already exists with this email' });

    // Require workshop location for mechanics
    if (role === 'mechanic' && !workshopAddress) {
      return res.status(400).json({ msg: 'Workshop address is required for mechanics' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const workshopLocation = buildWorkshopLocation(workshopAddress, workshopLat, workshopLng);

    user = new User({
      name,
      email,
      password: hashedPassword,
      phone,
      role,
      ...(role === 'mechanic' && {
        specialization,
        experience: Number(experience) || 0,
        bio,
        workshopLocation,
      }),
      ...(role === 'driver' && { vehicleType, vehicleNumber }),
    });

    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const userObj = user.toObject();
    delete userObj.password;

    res.json({ token, user: userObj });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ msg: 'Server error during registration' });
  }
});

// ── Login ──────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const userObj = user.toObject();
    delete userObj.password;

    res.json({ token, user: userObj });
  } catch (err) {
    res.status(500).json({ msg: 'Server error during login' });
  }
});

// ── Get current user profile ───────────────────────────────────────────────────
router.get('/me', auth, async (req, res) => {
  res.json(req.user);
});

// ── Update profile ─────────────────────────────────────────────────────────────
router.put('/profile', auth, async (req, res) => {
  const {
    name, phone,
    specialization, experience, bio, isAvailable,
    workshopAddress, workshopLat, workshopLng,
    vehicleType, vehicleNumber,
  } = req.body;

  try {
    const updateFields = { name, phone };

    if (req.user.role === 'mechanic') {
      Object.assign(updateFields, { specialization, experience, bio, isAvailable });

      if (workshopAddress) {
        updateFields.workshopLocation = buildWorkshopLocation(workshopAddress, workshopLat, workshopLng);
      }
    } else {
      Object.assign(updateFields, { vehicleType, vehicleNumber });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true, select: '-password' }
    );
    res.json(updatedUser);
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ msg: 'Failed to update profile' });
  }
});

module.exports = router;
