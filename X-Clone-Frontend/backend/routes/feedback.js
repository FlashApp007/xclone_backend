const express = require('express');
const { body, validationResult } = require('express-validator');
const Feedback = require('../models/Feedback');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Add feedback
router.post('/add-feedback', 
    optionalAuth,
    [
        body('type').isIn(['bug', 'feature', 'general', 'complaint', 'suggestion']).withMessage('Valid feedback type required'),
        body('text').trim().isLength({ min: 10, max: 1000 }).withMessage('Feedback text must be 10-1000 characters')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { type, text } = req.body;
            const userId = req.user ? req.user._id : null;

            const feedback = new Feedback({
                user: userId,
                type: type,
                text: text
            });

            await feedback.save();

            res.status(201).json({ 
                message: 'Feedback received successfully',
                feedbackId: feedback._id
            });
        } catch (error) {
            console.error('Add feedback error:', error);
            res.status(500).json({ error: 'Failed to submit feedback' });
        }
    }
);

// Get feedback (admin only - for demonstration)
router.get('/all', auth, async (req, res) => {
    try {
        const { page = 1, limit = 20, type, isResolved } = req.query;
        
        const query = {};
        if (type) query.type = type;
        if (isResolved !== undefined) query.isResolved = isResolved === 'true';

        const feedback = await Feedback.find(query)
            .populate('user', 'username displayName')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(feedback);
    } catch (error) {
        console.error('Get feedback error:', error);
        res.status(500).json({ error: 'Failed to fetch feedback' });
    }
});

// Update feedback status (admin only)
router.patch('/:feedbackId', 
    auth,
    [
        body('isResolved').optional().isBoolean(),
        body('priority').optional().isIn(['low', 'medium', 'high', 'critical'])
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { feedbackId } = req.params;
            const { isResolved, priority } = req.body;

            const updateData = {};
            if (isResolved !== undefined) updateData.isResolved = isResolved;
            if (priority) updateData.priority = priority;

            const feedback = await Feedback.findByIdAndUpdate(
                feedbackId,
                updateData,
                { new: true }
            ).populate('user', 'username displayName');

            if (!feedback) {
                return res.status(404).json({ error: 'Feedback not found' });
            }

            res.json({
                message: 'Feedback updated successfully',
                feedback: feedback
            });
        } catch (error) {
            console.error('Update feedback error:', error);
            res.status(500).json({ error: 'Failed to update feedback' });
        }
    }
);

// Get feedback statistics
router.get('/stats', auth, async (req, res) => {
    try {
        const total = await Feedback.countDocuments();
        const resolved = await Feedback.countDocuments({ isResolved: true });
        const unresolved = await Feedback.countDocuments({ isResolved: false });
        
        const byType = await Feedback.aggregate([
            { $group: { _id: '$type', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        const byPriority = await Feedback.aggregate([
            { $group: { _id: '$priority', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        res.json({
            total,
            resolved,
            unresolved,
            byType,
            byPriority
        });
    } catch (error) {
        console.error('Get feedback stats error:', error);
        res.status(500).json({ error: 'Failed to fetch feedback statistics' });
    }
});

module.exports = router;

