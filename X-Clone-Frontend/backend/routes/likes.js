const express = require('express');
const { body, validationResult } = require('express-validator');
const Like = require('../models/Like');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Create like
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
            const post = await Post.findById(postId);
            if (!post) {
                return res.status(404).json({ error: 'Post not found' });
            }

            // Check if already liked
            const existingLike = await Like.findOne({ user: userId, post: postId });
            if (existingLike) {
                return res.status(409).json({ error: 'Post already liked' });
            }

            // Create like
            const like = new Like({
                user: userId,
                post: postId
            });

            await like.save();

            // Add to post's likes array
            post.likes.push(userId);
            await post.save();

            // Create notification if not liking own post
            if (post.author.toString() !== userId.toString()) {
                const notification = new Notification({
                    user: post.author,
                    from: userId,
                    type: 'like',
                    post: postId,
                    message: `${req.user.displayName} liked your post`
                });
                await notification.save();
            }

            // Populate post data for response
            await post.populate('author', 'username displayName profilePicture isVerified');

            res.status(201).json({
                message: 'Post liked successfully',
                post: post.toObject()
            });
        } catch (error) {
            console.error('Like creation error:', error);
            res.status(500).json({ error: 'Failed to create like' });
        }
    }
);

// Remove like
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

            // Find and delete like
            const like = await Like.findOneAndDelete({ user: userId, post: postId });
            if (!like) {
                return res.status(404).json({ error: 'Like not found' });
            }

            // Remove from post's likes array
            const post = await Post.findById(postId);
            if (post) {
                post.likes = post.likes.filter(id => id.toString() !== userId.toString());
                await post.save();
            }

            res.json({ message: 'Like removed successfully' });
        } catch (error) {
            console.error('Like deletion error:', error);
            res.status(500).json({ error: 'Failed to remove like' });
        }
    }
);

// Get user's liked posts
router.get('/my-likes', auth, async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const userId = req.user._id;

        const likes = await Like.find({ user: userId })
            .populate({
                path: 'post',
                populate: {
                    path: 'author',
                    select: 'username displayName profilePicture isVerified'
                }
            })
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        const posts = likes
            .filter(like => like.post && !like.post.isDeleted)
            .map(like => {
                const post = like.post.toObject();
                post.isLiked = true; // Always true for liked posts
                post.isBookmarked = post.bookmarks.includes(userId);
                return post;
            });

        res.json(posts);
    } catch (error) {
        console.error('Get likes error:', error);
        res.status(500).json({ error: 'Failed to fetch liked posts' });
    }
});

// Check if post is liked
router.get('/check/:postId', auth, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user._id;

        const like = await Like.findOne({ user: userId, post: postId });
        res.json({ isLiked: !!like });
    } catch (error) {
        console.error('Check like error:', error);
        res.status(500).json({ error: 'Failed to check like status' });
    }
});

// Get post likes
router.get('/post/:postId', async (req, res) => {
    try {
        const { postId } = req.params;
        const { page = 1, limit = 20 } = req.query;

        const likes = await Like.find({ post: postId })
            .populate('user', 'username displayName profilePicture isVerified')
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(likes.map(like => ({
            user: like.user,
            likedAt: like.createdAt
        })));
    } catch (error) {
        console.error('Get post likes error:', error);
        res.status(500).json({ error: 'Failed to fetch post likes' });
    }
});

module.exports = router;

