const mongoose = require('mongoose');

const breakdownRequestSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    driverName: { type: String, required: true },
    driverPhone: { type: String, required: true },
    vehicleType: { type: String, required: true },
    vehicleNumber: { type: String },
    problemCategory: {
      type: String,
      enum: ['engine', 'tyre', 'battery', 'fuel', 'brakes', 'electrical', 'accident', 'other'],
      required: true,
    },
    problemDescription: { type: String, required: true },
    location: {
      address: { type: String, required: true },
      lat:     { type: Number },
      lng:     { type: Number },
      // GeoJSON for geospatial queries
      geo: {
        type:        { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number] },   // [lng, lat]
      },
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['open', 'accepted', 'in_progress', 'completed', 'cancelled'],
      default: 'open',
    },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acceptedAt: { type: Date },
    completedAt: { type: Date },
    estimatedArrival: { type: String }, // mechanic sets this on acceptance
    mechanicNote: { type: String },
    rating: { type: Number, min: 1, max: 5 },
    feedback: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BreakdownRequest', breakdownRequestSchema);
// Not adding 2dsphere index here; filtering done in code via Haversine
