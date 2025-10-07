const express = require('express');
const { body, validationResult } = require('express-validator');
const Follow = require('../models/Follow');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Follow user
router.post('/follow', 
    auth,
    [
        body('userId').isMongoId().withMessage('Valid user ID required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { userId } = req.body;
            const followerId = req.user._id;

            // Check if trying to follow self
            if (followerId.toString() === userId.toString()) {
                return res.status(400).json({ error: 'Cannot follow yourself' });
            }

            // Check if user exists
            const userToFollow = await User.findById(userId);
            if (!userToFollow) {
                return res.status(404).json({ error: 'User not found' });
            }

            // Check if already following
            const existingFollow = await Follow.findOne({ follower: followerId, following: userId });
            if (existingFollow) {
                return res.status(409).json({ error: 'Already following this user' });
            }

            // Create follow relationship
            const follow = new Follow({
                follower: followerId,
                following: userId
            });

            await follow.save();

            // Update follower counts
            await User.findByIdAndUpdate(followerId, { $inc: { followingCount: 1 } });
            await User.findByIdAndUpdate(userId, { $inc: { followerCount: 1 } });

            // Create notification
            const notification = new Notification({
                user: userId,
                from: followerId,
                type: 'follow',
                message: `${req.user.displayName} started following you`
            });
            await notification.save();

            // Get updated user data
            const updatedUser = await User.findById(userId).select('-email');
            const userObj = updatedUser.toObject();
            userObj.isFollowing = true;

            res.status(201).json({
                message: 'User followed successfully',
                user: userObj
            });
        } catch (error) {
            console.error('Follow creation error:', error);
            res.status(500).json({ error: 'Failed to follow user' });
        }
    }
);

// Unfollow user
router.post('/unfollow', 
    auth,
    [
        body('userId').isMongoId().withMessage('Valid user ID required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { userId } = req.body;
            const followerId = req.user._id;

            // Find and delete follow relationship
            const follow = await Follow.findOneAndDelete({ follower: followerId, following: userId });
            if (!follow) {
                return res.status(404).json({ error: 'Follow relationship not found' });
            }

            // Update follower counts
            await User.findByIdAndUpdate(followerId, { $inc: { followingCount: -1 } });
            await User.findByIdAndUpdate(userId, { $inc: { followerCount: -1 } });

            // Get updated user data
            const updatedUser = await User.findById(userId).select('-email');
            const userObj = updatedUser.toObject();
            userObj.isFollowing = false;

            res.json({
                message: 'User unfollowed successfully',
                user: userObj
            });
        } catch (error) {
            console.error('Unfollow error:', error);
            res.status(500).json({ error: 'Failed to unfollow user' });
        }
    }
);

// Get followers
router.get('/followers/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 20 } = req.query;

        const followers = await Follow.find({ following: userId })
            .populate('follower', 'username displayName profilePicture isVerified followerCount')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(followers.map(follow => ({
            user: follow.follower,
            followedAt: follow.createdAt
        })));
    } catch (error) {
        console.error('Get followers error:', error);
        res.status(500).json({ error: 'Failed to fetch followers' });
    }
});

// Get following
router.get('/following/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 20 } = req.query;

        const following = await Follow.find({ follower: userId })
            .populate('following', 'username displayName profilePicture isVerified followerCount')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(following.map(follow => ({
            user: follow.following,
            followedAt: follow.createdAt
        })));
    } catch (error) {
        console.error('Get following error:', error);
        res.status(500).json({ error: 'Failed to fetch following' });
    }
});

// Check if following user
router.get('/check/:userId', auth, async (req, res) => {
    try {
        const { userId } = req.params;
        const followerId = req.user._id;

        const follow = await Follow.findOne({ follower: followerId, following: userId });
        res.json({ isFollowing: !!follow });
    } catch (error) {
        console.error('Check follow error:', error);
        res.status(500).json({ error: 'Failed to check follow status' });
    }
});

// Get follow suggestions
router.get('/suggestions', auth, async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const userId = req.user._id;

        // Get users that the current user is not following
        const following = await Follow.find({ follower: userId }).select('following');
        const followingIds = following.map(f => f.following);
        
        const suggestions = await User.find({
            _id: { $nin: [...followingIds, userId] },
            isActive: true
        })
        .select('username displayName profilePicture isVerified followerCount')
        .sort({ followerCount: -1 })
        .limit(parseInt(limit));

        res.json(suggestions);
    } catch (error) {
        console.error('Get suggestions error:', error);
        res.status(500).json({ error: 'Failed to fetch follow suggestions' });
    }
});

module.exports = router;

