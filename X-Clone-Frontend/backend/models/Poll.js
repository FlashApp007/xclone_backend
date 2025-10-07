const mongoose = require('mongoose');

const pollChoiceSchema = new mongoose.Schema({
    text: {
        type: String,
        required: true,
        maxlength: 100
    },
    votes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
});

// Virtual for vote count
pollChoiceSchema.virtual('voteCount').get(function() {
    return this.votes.length;
});

const pollSchema = new mongoose.Schema({
    post: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Post',
        required: true
    },
    question: {
        type: String,
        required: true,
        maxlength: 200
    },
    choices: [pollChoiceSchema],
    expiresAt: {
        type: Date,
        required: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    totalVotes: {
        type: Number,
        default: 0
    },
    allowMultipleVotes: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Index for expiration
pollSchema.index({ expiresAt: 1 });

// Method to get poll choices with vote counts
pollSchema.methods.getChoicesWithVotes = function() {
    return this.choices.map(choice => ({
        id: choice._id,
        text: choice.text,
        voteCount: choice.voteCount,
        votes: choice.votes
    }));
};

// Method to submit vote
pollSchema.methods.submitVote = function(userId, choiceId) {
    const choice = this.choices.id(choiceId);
    if (!choice) {
        throw new Error('Choice not found');
    }

    if (this.expiresAt < new Date()) {
        throw new Error('Poll has expired');
    }

    if (!this.isActive) {
        throw new Error('Poll is not active');
    }

    // Check if user already voted
    const hasVoted = choice.votes.some(vote => vote.toString() === userId.toString());
    if (hasVoted && !this.allowMultipleVotes) {
        throw new Error('User has already voted');
    }

    choice.votes.push(userId);
    this.totalVotes += 1;
    
    return this.save();
};

module.exports = mongoose.model('Poll', pollSchema);

