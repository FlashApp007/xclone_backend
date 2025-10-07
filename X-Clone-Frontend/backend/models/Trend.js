const mongoose = require('mongoose');

const trendSchema = new mongoose.Schema({
    hashtag: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    tweetVolume: {
        type: Number,
        default: 0
    },
    category: {
        type: String,
        enum: ['trending', 'news', 'sports', 'entertainment', 'technology', 'politics'],
        default: 'trending'
    },
    isActive: {
        type: Boolean,
        default: true
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for trending hashtags
trendSchema.index({ tweetVolume: -1, lastUpdated: -1 });
trendSchema.index({ isActive: 1, tweetVolume: -1 });

module.exports = mongoose.model('Trend', trendSchema);

