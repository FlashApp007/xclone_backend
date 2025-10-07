const express = require('express');
const Post = require('../models/Post');
const User = require('../models/User');
const Follow = require('../models/Follow');
const Bookmark = require('../models/Bookmark');
const Notification = require('../models/Notification');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Get feed page
router.get('/get-feed-page', auth, async (req, res) => {
    try {
        const { type, cursor = 0, userId, limit = 10 } = req.query;
        console.log('Feed request - type:', type, 'cursor:', cursor, 'limit:', limit);
        
        let posts = [];
        let nextCursor = null;

        switch (type.toLowerCase()) {
            case 'foryou':
                if (!req.user) {
                    return res.status(401).json({ error: 'Authentication required' });
                }
                posts = await getForYouFeed(req.user._id, cursor, limit);
                break;
                
            case 'following':
                if (!req.user) {
                    return res.status(401).json({ error: 'Authentication required' });
                }
                posts = await getFollowingFeed(req.user._id, cursor, limit);
                break;
                
            case 'bookmarks':
                if (!req.user) {
                    return res.status(401).json({ error: 'Authentication required' });
                }
                posts = await getBookmarksFeed(req.user._id, cursor, limit);
                break;
                
            case 'notifications':
                if (!req.user) {
                    return res.status(401).json({ error: 'Authentication required' });
                }
                posts = await getNotificationsFeed(req.user._id, cursor, limit);
                break;
                
            case 'user':
                if (!userId) {
                    return res.status(400).json({ error: 'User ID required' });
                }
                posts = await getUserFeed(userId, cursor, limit);
                break;
                
            default:
                posts = await getPublicFeed(cursor, limit);
        }

        // Add interaction status for authenticated users
        if (req.user) {
            posts = await addInteractionStatus(posts, req.user._id);
        }

        // Set next cursor
        if (posts.length === parseInt(limit)) {
            nextCursor = posts[posts.length - 1].createdAt.getTime();
        }

        res.json({
            posts: posts.map(post => {
                try {
                    return post.toObject();
                } catch (err) {
                    console.error('Error converting post to object:', err);
                    return post.toDTO ? post.toDTO() : post;
                }
            }),
            nextCursor,
            hasMore: posts.length === parseInt(limit)
        });
    } catch (error) {
        console.error('Feed error:', error);
        res.status(500).json({ error: 'Failed to fetch feed' });
    }
});

// Get For You feed (algorithmic)
async function getForYouFeed(userId, cursor, limit) {
    const following = await Follow.find({ follower: userId }).select('following');
    const followingIds = following.map(f => f.following);
    
    const query = {
        isDeleted: false,
        author: { $nin: followingIds } // Exclude posts from followed users
    };

    // Only add cursor condition if cursor is provided and valid
    if (cursor && cursor !== '0' && cursor !== 0) {
        const cursorDate = new Date(parseInt(cursor));
        if (!isNaN(cursorDate.getTime())) {
            query.createdAt = { $lt: cursorDate };
        }
    }

    return await Post.find(query)
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));
}

// Get Following feed
async function getFollowingFeed(userId, cursor, limit) {
    const following = await Follow.find({ follower: userId }).select('following');
    const followingIds = following.map(f => f.following);
    
    const query = {
        isDeleted: false,
        author: { $in: followingIds }
    };

    // Only add cursor condition if cursor is provided and valid
    if (cursor && cursor !== '0' && cursor !== 0) {
        const cursorDate = new Date(parseInt(cursor));
        if (!isNaN(cursorDate.getTime())) {
            query.createdAt = { $lt: cursorDate };
        }
    }

    return await Post.find(query)
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));
}

// Get Bookmarks feed
async function getBookmarksFeed(userId, cursor, limit) {
    const bookmarks = await Bookmark.find({ user: userId })
        .select('post')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));

    const postIds = bookmarks.map(b => b.post);
    
    return await Post.find({
        _id: { $in: postIds },
        isDeleted: false
    })
    .populate('author', 'username displayName profilePicture isVerified')
    .sort({ createdAt: -1 });
}

// Get Notifications feed
async function getNotificationsFeed(userId, cursor, limit) {
    const notifications = await Notification.find({ user: userId })
        .populate('post')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));

    const posts = notifications
        .filter(n => n.post && !n.post.isDeleted)
        .map(n => n.post);

    return posts;
}

// Get User feed
async function getUserFeed(userId, cursor, limit) {
    const query = {
        author: userId,
        isDeleted: false
    };

    // Only add cursor condition if cursor is provided and valid
    if (cursor && cursor !== '0' && cursor !== 0) {
        const cursorDate = new Date(parseInt(cursor));
        if (!isNaN(cursorDate.getTime())) {
            query.createdAt = { $lt: cursorDate };
        }
    }

    return await Post.find(query)
        .populate('author', 'username displayName profilePicture isVerified')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));
}

// Get public feed
async function getPublicFeed(cursor, limit) {
    try {
        console.log('getPublicFeed called with cursor:', cursor, 'limit:', limit);
        
        const query = {
            isDeleted: false
        };

        // Only add cursor condition if cursor is provided and valid
        if (cursor && cursor !== '0' && cursor !== 0) {
            const cursorDate = new Date(parseInt(cursor));
            console.log('Cursor date:', cursorDate, 'Valid:', !isNaN(cursorDate.getTime()));
            if (!isNaN(cursorDate.getTime())) {
                query.createdAt = { $lt: cursorDate };
            }
        }

        console.log('Query:', JSON.stringify(query));
        
        const posts = await Post.find(query)
            .populate('author', 'username displayName profilePicture isVerified')
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));
            
        console.log('Found posts:', posts.length);
        return posts;
    } catch (error) {
        console.error('Error in getPublicFeed:', error);
        throw error;
    }
}

// Add interaction status to posts
async function addInteractionStatus(posts, userId) {
    return posts.map(post => {
        const postObj = post.toObject();
        postObj.isLiked = post.likes.includes(userId);
        postObj.isBookmarked = post.bookmarks.includes(userId);
        return postObj;
    });
}

module.exports = router;

