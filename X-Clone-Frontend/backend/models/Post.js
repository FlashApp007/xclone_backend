const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    content: {
        type: String,
        required: true,
        maxlength: 280
    },
    media: [{
        type: {
            type: String,
            enum: ['image', 'video', 'gif'],
            required: true
        },
        url: {
            type: String,
            required: true
        },
        thumbnail: String
    }],
    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post'
    },
    retweetOf: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post'
    },
    isRetweet: {
        type: Boolean,
        default: false
    },
    isPinned: {
        type: Boolean,
        default: false
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    likes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    retweets: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    bookmarks: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    replies: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post'
    }],
    poll: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Poll'
    },
    hashtags: [String],
    mentions: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    visibility: {
        type: String,
        enum: ['public', 'followers', 'private'],
        default: 'public'
    }
}, {
    timestamps: true
});

// Indexes for better performance
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, createdAt: -1 });
postSchema.index({ hashtags: 1 });
postSchema.index({ content: 'text' });

// Virtual for like count
postSchema.virtual('likeCount').get(function() {
    return this.likes.length;
});

// Virtual for retweet count
postSchema.virtual('retweetCount').get(function() {
    return this.retweets.length;
});

// Virtual for bookmark count
postSchema.virtual('bookmarkCount').get(function() {
    return this.bookmarks.length;
});

// Virtual for reply count
postSchema.virtual('replyCount').get(function() {
    return this.replies.length;
});

// Method to generate post DTO
postSchema.methods.toDTO = function() {
    return {
        id: this._id,
        author: this.author,
        content: this.content,
        media: this.media,
        replyTo: this.replyTo,
        retweetOf: this.retweetOf,
        isRetweet: this.isRetweet,
        isPinned: this.isPinned,
        likeCount: this.likeCount,
        retweetCount: this.retweetCount,
        bookmarkCount: this.bookmarkCount,
        replyCount: this.replyCount,
        hashtags: this.hashtags,
        mentions: this.mentions,
        visibility: this.visibility,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt
    };
};

module.exports = mongoose.model('Post', postSchema);

