const express = require('express');
const Trend = require('../models/Trend');
const Post = require('../models/Post');

const router = express.Router();

// Get all trends
router.get('/get', async (req, res) => {
    try {
        const { page = 1, limit = 20, category } = req.query;
        
        const query = { isActive: true };
        if (category) {
            query.category = category;
        }

        const trends = await Trend.find(query)
            .sort({ tweetVolume: -1, lastUpdated: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json(trends);
    } catch (error) {
        console.error('Get trends error:', error);
        res.status(500).json({ error: 'Failed to fetch trends' });
    }
});

// Get top 5 trends
router.get('/get-top-five', async (req, res) => {
    try {
        const trends = await Trend.find({ isActive: true })
            .sort({ tweetVolume: -1, lastUpdated: -1 })
            .limit(5);

        res.json(trends);
    } catch (error) {
        console.error('Get top trends error:', error);
        res.status(500).json({ error: 'Failed to fetch top trends' });
    }
});

// Get trending hashtags
router.get('/hashtags', async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        
        const trends = await Trend.find({ 
            isActive: true,
            category: 'trending'
        })
        .sort({ tweetVolume: -1, lastUpdated: -1 })
        .limit(parseInt(limit));

        res.json(trends);
    } catch (error) {
        console.error('Get hashtags error:', error);
        res.status(500).json({ error: 'Failed to fetch trending hashtags' });
    }
});

// Get trends by category
router.get('/category/:category', async (req, res) => {
    try {
        const { category } = req.params;
        const { limit = 10 } = req.query;

        const trends = await Trend.find({ 
            isActive: true,
            category: category
        })
        .sort({ tweetVolume: -1, lastUpdated: -1 })
        .limit(parseInt(limit));

        res.json(trends);
    } catch (error) {
        console.error('Get trends by category error:', error);
        res.status(500).json({ error: 'Failed to fetch trends by category' });
    }
});

// Search trends
router.get('/search', async (req, res) => {
    try {
        const { q, limit = 10 } = req.query;
        
        if (!q || q.length < 2) {
            return res.json([]);
        }

        const trends = await Trend.find({
            hashtag: { $regex: q, $options: 'i' },
            isActive: true
        })
        .sort({ tweetVolume: -1 })
        .limit(parseInt(limit));

        res.json(trends);
    } catch (error) {
        console.error('Search trends error:', error);
        res.status(500).json({ error: 'Failed to search trends' });
    }
});

// Get trend details
router.get('/:hashtag', async (req, res) => {
    try {
        const { hashtag } = req.params;
        
        const trend = await Trend.findOne({ 
            hashtag: hashtag.toLowerCase(),
            isActive: true 
        });

        if (!trend) {
            return res.status(404).json({ error: 'Trend not found' });
        }

        // Get recent posts with this hashtag
        const posts = await Post.find({
            hashtags: hashtag.toLowerCase(),
            isDeleted: false
        })
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(20);

        res.json({
            trend: trend,
            recentPosts: posts.map(post => post.toObject())
        });
    } catch (error) {
        console.error('Get trend details error:', error);
        res.status(500).json({ error: 'Failed to fetch trend details' });
    }
});

// Update trend volume (internal use)
router.post('/update-volume', async (req, res) => {
    try {
        const { hashtag, increment = 1 } = req.body;
        
        const trend = await Trend.findOneAndUpdate(
            { hashtag: hashtag.toLowerCase() },
            { 
                $inc: { tweetVolume: increment },
                $set: { lastUpdated: new Date() }
            },
            { upsert: true, new: true }
        );

        res.json({ 
            message: 'Trend volume updated',
            trend: trend
        });
    } catch (error) {
        console.error('Update trend volume error:', error);
        res.status(500).json({ error: 'Failed to update trend volume' });
    }
});

module.exports = router;

