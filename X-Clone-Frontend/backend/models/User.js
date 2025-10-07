const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 30
    },
    displayName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 50
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    bio: {
        type: String,
        maxlength: 160,
        default: ''
    },
    profilePicture: {
        type: String,
        default: ''
    },
    bannerImage: {
        type: String,
        default: ''
    },
    followers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    following: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    isVerified: {
        type: Boolean,
        default: false
    },
    isActive: {
        type: Boolean,
        default: true
    },
    googleId: {
        type: String,
        sparse: true
    },
    lastLogin: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for search functionality
userSchema.index({ username: 'text', displayName: 'text' });

// Virtual for follower count
userSchema.virtual('followerCount').get(function() {
    return this.followers.length;
});

// Virtual for following count
userSchema.virtual('followingCount').get(function() {
    return this.following.length;
});

// Method to generate user DTO
userSchema.methods.toDTO = function() {
    return {
        id: this._id,
        username: this.username,
        displayName: this.displayName,
        email: this.email,
        bio: this.bio,
        profilePicture: this.profilePicture,
        bannerImage: this.bannerImage,
        followerCount: this.followerCount,
        followingCount: this.followingCount,
        isVerified: this.isVerified,
        isActive: this.isActive,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt
    };
};

module.exports = mongoose.model('User', userSchema);

