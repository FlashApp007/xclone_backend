const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    from: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['like', 'retweet', 'reply', 'follow', 'mention', 'bookmark'],
        required: true
    },
    post: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post'
    },
    isRead: {
        type: Boolean,
        default: false
    },
    isSeen: {
        type: Boolean,
        default: false
    },
    message: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

// Index for user notifications
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ isRead: 1, isSeen: 1 });

// Method to generate notification DTO
notificationSchema.methods.toDTO = function() {
    return {
        id: this._id,
        user: this.user,
        from: this.from,
        type: this.type,
        post: this.post,
        isRead: this.isRead,
        isSeen: this.isSeen,
        message: this.message,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt
    };
};

module.exports = mongoose.model('Notification', notificationSchema);

