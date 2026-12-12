const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  title: { type: String, default: 'Store Banner' },
  subtitle: { type: String, default: '' },
  image: { type: String, required: true },
  bgColor: { type: String, default: 'bg-gradient-to-r from-blue-600 to-sky-400' },
  active: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Banner', bannerSchema);
