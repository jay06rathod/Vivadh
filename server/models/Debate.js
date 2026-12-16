const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  modelId: String,
  role: String,
  personality: String,
  content: String,
  round: Number
});

const debateSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  topic: {
    type: String,
    required: true
  },
  rounds: {
    type: Number,
    enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    required: true
  },
  tone: {
    type: String,
    enum: ['formal', 'aggressive', 'socratic', 'satirical'],
  },
  mode: {
    type: String,
    enum: ['classic', 'chaos'],
    default: 'classic',
  },
  roles: {
    llama: String,
    gemma: String,
    mixtral: String,
    deepseek: String
  },
  personalities: {
    llama: String,
    gemma: String,
    mixtral: String,
    deepseek: String
  },
  status: {
    type: String,
    enum: ['ongoing', 'completed'],
    default: 'ongoing'
  },
  title: {
    type: String,
    default: null
  },
  pinned: {
    type: Boolean,
    default: false
  },
  shareId: {
    type: String,
    default: null
  },
  messages: [messageSchema],
  summary: String
}, { timestamps: true });

debateSchema.index({ user: 1, pinned: -1, createdAt: -1 });
debateSchema.index({ shareId: 1 }, { sparse: true });

module.exports = mongoose.model('Debate', debateSchema);