const express = require('express');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get unseen notifications
router.get('/get-unseen', auth, async (req, res) => {
    try {
        const userId = req.user._id;

        // Get unseen notification IDs and mark all as seen
        const notifications = await Notification.find({ 
            user: userId, 
            isSeen: false 
        })
        .populate('from', 'username displayName profilePicture')
        .populate('post')
        .sort({ createdAt: -1 })
        .limit(50);

        // Mark all as seen
        await Notification.updateMany(
            { user: userId, isSeen: false },
            { isSeen: true }
        );

        const notificationIds = notifications.map(notif => notif._id);

        res.json({
            notificationIds: notificationIds,
            notifications: notifications.map(notif => notif.toDTO())
        });
    } catch (error) {
        console.error('Get unseen notifications error:', error);
        res.status(500).json({ error: 'Failed to fetch unseen notifications' });
    }
});

// Get notifications by IDs
router.post('/get-notifications', 
    auth,
    async (req, res) => {
        try {
            const { ids } = req.body;
            const userId = req.user._id;

            const notifications = await Notification.find({
                _id: { $in: ids },
                user: userId
            })
            .populate('from', 'username displayName profilePicture isVerified')
            .populate('post')
            .sort({ createdAt: -1 });

            res.json(notifications.map(notif => notif.toDTO()));
        } catch (error) {
            console.error('Get notifications error:', error);
            res.status(500).json({ error: 'Failed to fetch notifications' });
        }
    }
);

// Get all notifications
router.get('/all', auth, async (req, res) => {
    try {
        const { page = 1, limit = 20, type } = req.query;
        const userId = req.user._id;

        const query = { user: userId };
        if (type) {
            query.type = type;
        }

        const notifications = await Notification.find(query)
            .populate('from', 'username displayName profilePicture isVerified')
            .populate('post')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(notifications.map(notif => notif.toDTO()));
    } catch (error) {
        console.error('Get all notifications error:', error);
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
});

// Mark notification as read
router.post('/mark-read/:notificationId', auth, async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user._id;

        const notification = await Notification.findOneAndUpdate(
            { _id: notificationId, user: userId },
            { isRead: true },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        res.json({ message: 'Notification marked as read' });
    } catch (error) {
        console.error('Mark notification read error:', error);
        res.status(500).json({ error: 'Failed to mark notification as read' });
    }
});

// Mark all notifications as read
router.post('/mark-all-read', auth, async (req, res) => {
    try {
        const userId = req.user._id;

        await Notification.updateMany(
            { user: userId, isRead: false },
            { isRead: true }
        );

        res.json({ message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Mark all notifications read error:', error);
        res.status(500).json({ error: 'Failed to mark all notifications as read' });
    }
});

// Delete notification
router.delete('/:notificationId', auth, async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user._id;

        const notification = await Notification.findOneAndDelete({
            _id: notificationId,
            user: userId
        });

        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        res.json({ message: 'Notification deleted successfully' });
    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({ error: 'Failed to delete notification' });
    }
});

// Get notification count
router.get('/count', auth, async (req, res) => {
    try {
        const userId = req.user._id;

        const unseenCount = await Notification.countDocuments({
            user: userId,
            isSeen: false
        });

        const unreadCount = await Notification.countDocuments({
            user: userId,
            isRead: false
        });

        res.json({
            unseen: unseenCount,
            unread: unreadCount
        });
    } catch (error) {
        console.error('Get notification count error:', error);
        res.status(500).json({ error: 'Failed to get notification count' });
    }
});

module.exports = router;

