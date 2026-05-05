const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    phone: { type: String, required: true },
    role: { type: String, enum: ['driver', 'mechanic'], required: true },

    // Mechanic-specific fields
    specialization: { type: String },
    experience: { type: Number },
    isAvailable: { type: Boolean, default: true },
    rating: { type: Number, default: 0 },
    totalJobs: { type: Number, default: 0 },
    bio: { type: String },

    // Workshop location — GeoJSON Point for geospatial queries (mechanics only)
    workshopLocation: {
      address: { type: String },
      lat:     { type: Number },
      lng:     { type: Number },
      geo: {
        type:        { type: String, enum: ['Point'] },
        coordinates: { type: [Number] },
      },
    },

    // Driver-specific fields
    vehicleType:   { type: String },
    vehicleNumber: { type: String },
  },
  { timestamps: true }
);

// sparse: true — only indexes mechanics who have workshopLocation set.
// Without sparse, drivers (no workshopLocation.geo) cause a 2dsphere index error on save.
userSchema.index({ 'workshopLocation.geo': '2dsphere' }, { sparse: true });

module.exports = mongoose.model('User', userSchema);
