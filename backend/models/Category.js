const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  image: { type: String, required: true },
  mediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Media', default: null }
}, { timestamps: true });

module.exports = mongoose.model('Category', categorySchema);
