const express = require('express');
const multer = require('multer');
const path = require('path');
const { body, validationResult } = require('express-validator');
const Post = require('../models/Post');
const User = require('../models/User');
const Like = require('../models/Like');
const Bookmark = require('../models/Bookmark');
const Notification = require('../models/Notification');
const { auth, optionalAuth } = require('../middleware/auth');
const { uploadImage } = require('../utils/cloudinary');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image and video files are allowed'));
        }
    }
});

// Get multiple posts by IDs
router.post('/get-posts', optionalAuth, async (req, res) => {
    try {
        const { ids } = req.body;
        const posts = await Post.find({ 
            _id: { $in: ids },
            isDeleted: false 
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 });

        const postsWithStats = posts.map(post => {
            const postObj = post.toObject();
            postObj.isLiked = req.user ? post.likes.includes(req.user._id) : false;
            postObj.isBookmarked = req.user ? post.bookmarks.includes(req.user._id) : false;
            return postObj;
        });

        res.json(postsWithStats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch posts' });
    }
});

// Get single post by ID
router.get('/get-post/:id', optionalAuth, async (req, res) => {
    try {
        const post = await Post.findOne({ 
            _id: req.params.id,
            isDeleted: false 
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .populate('replyTo')
        .populate('retweetOf');

        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }

        const postObj = post.toObject();
        postObj.isLiked = req.user ? post.likes.includes(req.user._id) : false;
        postObj.isBookmarked = req.user ? post.bookmarks.includes(req.user._id) : false;

        res.json(postObj);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch post' });
    }
});

// Create new post
router.post('/create', 
    auth,
    upload.array('images', 4),
    [
        body('text').trim().isLength({ min: 1, max: 280 }),
        body('replyTo').optional().isMongoId(),
        body('retweetOf').optional().isMongoId()
    ],
    async (req, res) => {
        try {
            console.log('Create post request - body:', req.body);
            console.log('Create post request - files:', req.files?.length || 0);
            
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                console.log('Validation errors:', errors.array());
                return res.status(400).json({ errors: errors.array() });
            }

            const { text: content, replyTo, retweetOf } = req.body;
            const author = req.user._id;

            // Handle media uploads
            const media = [];
            if (req.files) {
                for (const file of req.files) {
                    try {
                        console.log('Uploading file:', file.filename);
                        
                        // Try Cloudinary first, fallback to local file serving
                        let mediaUrl;
                        try {
                            mediaUrl = await uploadImage(file, 'posts');
                            console.log('Cloudinary upload successful:', mediaUrl);
                        } catch (cloudinaryError) {
                            console.log('Cloudinary failed, using local fallback:', cloudinaryError.message);
                            // Fallback to local file serving
                            mediaUrl = `http://localhost:8080/uploads/${file.filename}`;
                        }
                        
                        media.push({
                            type: file.mimetype.startsWith('video/') ? 'video' : 'image',
                            url: mediaUrl
                        });
                        console.log('File processed successfully:', mediaUrl);
                    } catch (uploadError) {
                        console.error('File upload completely failed:', uploadError);
                        // Skip failed uploads
                    }
                }
            }

            // Extract hashtags and mentions
            const hashtags = content.match(/#\w+/g) || [];
            const mentions = content.match(/@\w+/g) || [];

            const post = new Post({
                author,
                content,
                media,
                replyTo: replyTo || null,
                retweetOf: retweetOf || null,
                isRetweet: !!retweetOf,
                hashtags: hashtags.map(tag => tag.substring(1)),
                mentions: mentions.map(mention => mention.substring(1))
            });

            await post.save();
            await post.populate('author', 'username displayName profilePicture isVerified');

            res.status(201).json(post.toObject());
        } catch (error) {
            console.error('Create post error:', error);
            res.status(500).json({ error: 'Failed to create post' });
        }
    }
);

// Delete post
router.post('/delete', auth, async (req, res) => {
    try {
        const { postId } = req.body;
        const post = await Post.findOne({ 
            _id: postId, 
            author: req.user._id,
            isDeleted: false 
        });

        if (!post) {
            return res.status(404).json({ error: 'Post not found or unauthorized' });
        }

        post.isDeleted = true;
        await post.save();

        res.json({ message: 'Post deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete post' });
    }
});

// Pin post
router.post('/pin', auth, async (req, res) => {
    try {
        const { postId } = req.body;
        const post = await Post.findOne({ 
            _id: postId, 
            author: req.user._id,
            isDeleted: false 
        });

        if (!post) {
            return res.status(404).json({ error: 'Post not found or unauthorized' });
        }

        // Unpin all other posts first
        await Post.updateMany(
            { author: req.user._id, isPinned: true },
            { isPinned: false }
        );

        // Pin the selected post
        post.isPinned = true;
        await post.save();

        res.json({ message: 'Post pinned successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to pin post' });
    }
});

// Get user's posts
router.get('/user/:userId', optionalAuth, async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 10 } = req.query;

        const posts = await Post.find({ 
            author: userId,
            isDeleted: false 
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

        const postsWithStats = posts.map(post => {
            const postObj = post.toObject();
            postObj.isLiked = req.user ? post.likes.includes(req.user._id) : false;
            postObj.isBookmarked = req.user ? post.bookmarks.includes(req.user._id) : false;
            return postObj;
        });

        res.json(postsWithStats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user posts' });
    }
});

module.exports = router;

