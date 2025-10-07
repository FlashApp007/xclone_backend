const express = require('express');
const { body, validationResult } = require('express-validator');
const Bookmark = require('../models/Bookmark');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Create bookmark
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

            // Check if already bookmarked
            const existingBookmark = await Bookmark.findOne({ user: userId, post: postId });
            if (existingBookmark) {
                return res.status(409).json({ error: 'Post already bookmarked' });
            }

            // Create bookmark
            const bookmark = new Bookmark({
                user: userId,
                post: postId
            });

            await bookmark.save();

            // Add to post's bookmarks array
            post.bookmarks.push(userId);
            await post.save();

            // Create notification if not bookmarking own post
            if (post.author.toString() !== userId.toString()) {
                const notification = new Notification({
                    user: post.author,
                    from: userId,
                    type: 'bookmark',
                    post: postId,
                    message: `${req.user.displayName} bookmarked your post`
                });
                await notification.save();
            }

            // Populate post data for response
            await post.populate('author', 'username displayName profilePicture isVerified');

            res.status(201).json({
                message: 'Post bookmarked successfully',
                post: post.toObject()
            });
        } catch (error) {
            console.error('Bookmark creation error:', error);
            res.status(500).json({ error: 'Failed to create bookmark' });
        }
    }
);

// Delete bookmark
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

            // Find and delete bookmark
            const bookmark = await Bookmark.findOneAndDelete({ user: userId, post: postId });
            if (!bookmark) {
                return res.status(404).json({ error: 'Bookmark not found' });
            }

            // Remove from post's bookmarks array
            const post = await Post.findById(postId);
            if (post) {
                post.bookmarks = post.bookmarks.filter(id => id.toString() !== userId.toString());
                await post.save();
            }

            res.json({ message: 'Bookmark removed successfully' });
        } catch (error) {
            console.error('Bookmark deletion error:', error);
            res.status(500).json({ error: 'Failed to delete bookmark' });
        }
    }
);

// Get user's bookmarks
router.get('/my-bookmarks', auth, async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const userId = req.user._id;

        const bookmarks = await Bookmark.find({ user: userId })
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

        const posts = bookmarks
            .filter(bookmark => bookmark.post && !bookmark.post.isDeleted)
            .map(bookmark => {
                const post = bookmark.post.toObject();
                post.isLiked = post.likes.includes(userId);
                post.isBookmarked = true; // Always true for bookmarked posts
                return post;
            });

        res.json(posts);
    } catch (error) {
        console.error('Get bookmarks error:', error);
        res.status(500).json({ error: 'Failed to fetch bookmarks' });
    }
});

// Check if post is bookmarked
router.get('/check/:postId', auth, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user._id;

        const bookmark = await Bookmark.findOne({ user: userId, post: postId });
        res.json({ isBookmarked: !!bookmark });
    } catch (error) {
        console.error('Check bookmark error:', error);
        res.status(500).json({ error: 'Failed to check bookmark status' });
    }
});

module.exports = router;

