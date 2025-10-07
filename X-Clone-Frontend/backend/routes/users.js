const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Post = require('../models/Post');
const Follow = require('../models/Follow');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Get user by ID
router.get('/get-user', optionalAuth, async (req, res) => {
    try {
        const { id } = req.query;
        const user = await User.findById(id).select('-email');
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const userObj = user.toObject();
        
        // Add follow status if authenticated
        if (req.user) {
            const follow = await Follow.findOne({ 
                follower: req.user._id, 
                following: user._id 
            });
            userObj.isFollowing = !!follow;
        }

        res.json(userObj);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Get multiple users by IDs
router.post('/get-users', optionalAuth, async (req, res) => {
    try {
        const { ids } = req.body;
        const users = await User.find({ _id: { $in: ids } }).select('-email');
        
        const usersWithFollowStatus = await Promise.all(
            users.map(async (user) => {
                const userObj = user.toObject();
                
                if (req.user) {
                    const follow = await Follow.findOne({ 
                        follower: req.user._id, 
                        following: user._id 
                    });
                    userObj.isFollowing = !!follow;
                }
                
                return userObj;
            })
        );

        res.json(usersWithFollowStatus);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// Get top 5 users by follower count
router.get('/get-top-five', async (req, res) => {
    try {
        const users = await User.find({ isActive: true })
            .select('username displayName profilePicture followerCount isVerified')
            .sort({ followerCount: -1 })
            .limit(5);

        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch top users' });
    }
});

// Search users
router.get('/search', async (req, res) => {
    try {
        const { q } = req.query;
        const { page = 1, limit = 10 } = req.query;

        if (!q || q.length < 2) {
            return res.json([]);
        }

        const users = await User.find({
            $or: [
                { username: { $regex: q, $options: 'i' } },
                { displayName: { $regex: q, $options: 'i' } }
            ],
            isActive: true
        })
        .select('username displayName profilePicture followerCount isVerified')
        .limit(limit * 1)
        .skip((page - 1) * limit);

        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Failed to search users' });
    }
});

// Get discover users (users to follow)
router.get('/get-discover', optionalAuth, async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        
        // Get users that the current user is not following
        const following = await Follow.find({  })
            .select('following');
        
        const followingIds = following.map(f => f.following);
        
        const users = await User.find({
            _id: { $nin: [...followingIds] },
            isActive: true
        })
        .select('username displayName profilePicture followerCount isVerified')
        .sort({ followerCount: -1 })
        .limit(parseInt(limit));

        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch discover users' });
    }
});

// Get user profile with posts
router.get('/profile/:userId', optionalAuth, async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 10 } = req.query;

        const user = await User.findById(userId).select('-email');
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get user's posts
        const posts = await Post.find({ 
            author: userId,
            isDeleted: false 
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

        const userObj = user.toObject();
        
        // Add follow status if authenticated
        if (req.user) {
            const follow = await Follow.findOne({ 
                follower: req.user._id, 
                following: user._id 
            });
            userObj.isFollowing = !!follow;
        }

        res.json({
            user: userObj,
            posts: posts.map(post => {
                const postObj = post.toObject();
                postObj.isLiked = req.user ? post.likes.includes(req.user._id) : false;
                postObj.isBookmarked = req.user ? post.bookmarks.includes(req.user._id) : false;
                return postObj;
            })
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user profile' });
    }
});

module.exports = router;

