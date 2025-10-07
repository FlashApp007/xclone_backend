const express = require('express');
const { body, validationResult } = require('express-validator');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Create retweet
router.post('/create', 
    auth,
    [
        body('postId').isMongoId().withMessage('Valid post ID required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { postId } = req.body;
            const userId = req.user._id;

            // Check if post exists
            const originalPost = await Post.findById(postId);
            if (!originalPost) {
                return res.status(404).json({ error: 'Post not found' });
            }

            // Check if already retweeted
            const existingRetweet = await Post.findOne({ 
                author: userId, 
                retweetOf: postId 
            });
            if (existingRetweet) {
                return res.status(409).json({ error: 'Post already retweeted' });
            }

            // Create retweet post
            const retweet = new Post({
                author: userId,
                content: '', // Retweets can have empty content
                retweetOf: postId,
                isRetweet: true
            });

            await retweet.save();

            // Add to original post's retweets array
            originalPost.retweets.push(userId);
            await originalPost.save();

            // Create notification if not retweeting own post
            if (originalPost.author.toString() !== userId.toString()) {
                const notification = new Notification({
                    user: originalPost.author,
                    from: userId,
                    type: 'retweet',
                    post: postId,
                    message: `${req.user.displayName} retweeted your post`
                });
                await notification.save();
            }

            // Populate retweet data for response
            await retweet.populate('author', 'username displayName profilePicture isVerified');
            await retweet.populate('retweetOf');

            res.status(201).json({
                message: 'Post retweeted successfully',
                post: retweet.toObject()
            });
        } catch (error) {
            console.error('Retweet creation error:', error);
            res.status(500).json({ error: 'Failed to create retweet' });
        }
    }
);

// Delete retweet
router.post('/delete', 
    auth,
    [
        body('postId').isMongoId().withMessage('Valid post ID required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { postId } = req.body;
            const userId = req.user._id;

            // Find retweet post
            const retweet = await Post.findOne({ 
                author: userId, 
                retweetOf: postId,
                isRetweet: true 
            });

            if (!retweet) {
                return res.status(404).json({ error: 'Retweet not found' });
            }

            // Delete retweet post
            await Post.findByIdAndDelete(retweet._id);

            // Remove from original post's retweets array
            const originalPost = await Post.findById(postId);
            if (originalPost) {
                originalPost.retweets = originalPost.retweets.filter(id => id.toString() !== userId.toString());
                await originalPost.save();
            }

            res.json({ message: 'Retweet removed successfully' });
        } catch (error) {
            console.error('Retweet deletion error:', error);
            res.status(500).json({ error: 'Failed to delete retweet' });
        }
    }
);

// Get user's retweets
router.get('/my-retweets', auth, async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const userId = req.user._id;

        const retweets = await Post.find({ 
            author: userId, 
            isRetweet: true,
            isDeleted: false 
        })
        .populate('retweetOf')
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

        const posts = retweets.map(retweet => {
            const postObj = retweet.toObject();
            if (retweet.retweetOf) {
                postObj.originalPost = retweet.retweetOf.toObject();
            }
            return postObj;
        });

        res.json(posts);
    } catch (error) {
        console.error('Get retweets error:', error);
        res.status(500).json({ error: 'Failed to fetch retweets' });
    }
});

// Check if post is retweeted
router.get('/check/:postId', auth, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user._id;

        const retweet = await Post.findOne({ 
            author: userId, 
            retweetOf: postId,
            isRetweet: true 
        });
        
        res.json({ isRetweeted: !!retweet });
    } catch (error) {
        console.error('Check retweet error:', error);
        res.status(500).json({ error: 'Failed to check retweet status' });
    }
});

// Get post retweets
router.get('/post/:postId', async (req, res) => {
    try {
        const { postId } = req.params;
        const { page = 1, limit = 20 } = req.query;

        const retweets = await Post.find({ 
            retweetOf: postId,
            isRetweet: true,
            isDeleted: false 
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

        res.json(retweets.map(retweet => ({
            user: retweet.author,
            retweetedAt: retweet.createdAt
        })));
    } catch (error) {
        console.error('Get post retweets error:', error);
        res.status(500).json({ error: 'Failed to fetch post retweets' });
    }
});

module.exports = router;

