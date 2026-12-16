const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const { startDebate, runRound, addModeratorMessage, endDebate, getDebateHistory, getDebateById, renameDebate, deleteDebate, togglePin, shareDebate, getSharedDebate } = require('../controllers/debateController');
const { protect } = require('../middleware/authMiddleware');

const debateAILimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { message: 'Too many debate requests, please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/start', protect, debateAILimiter, startDebate);
router.post('/:id/round', protect, debateAILimiter, runRound);
router.post('/:id/moderator', protect, addModeratorMessage);
router.post('/:id/end', protect, debateAILimiter, endDebate);
router.get('/history', protect, getDebateHistory);
router.get('/shared/:shareId', getSharedDebate);
router.get('/:id', protect, getDebateById);
router.patch('/:id/rename', protect, renameDebate);
router.delete('/:id', protect, deleteDebate);
router.patch('/:id/pin', protect, togglePin);
router.post('/:id/share', protect, shareDebate);

module.exports = router;