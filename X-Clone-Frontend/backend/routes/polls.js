const express = require('express');
const { body, validationResult } = require('express-validator');
const Poll = require('../models/Poll');
const Post = require('../models/Post');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get poll choices
router.get('/:pollId/choices', async (req, res) => {
    try {
        const { pollId } = req.params;
        
        const poll = await Poll.findById(pollId);
        if (!poll) {
            return res.status(404).json({ error: 'Poll not found' });
        }

        const choices = poll.getChoicesWithVotes();
        res.json({
            pollId: poll._id,
            question: poll.question,
            choices: choices,
            expiresAt: poll.expiresAt,
            isActive: poll.isActive,
            totalVotes: poll.totalVotes
        });
    } catch (error) {
        console.error('Get poll choices error:', error);
        res.status(500).json({ error: 'Failed to fetch poll choices' });
    }
});

// Submit poll vote
router.post('/submit-vote', 
    auth,
    [
        body('pollId').isMongoId().withMessage('Valid poll ID required'),
        body('choiceId').isMongoId().withMessage('Valid choice ID required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { pollId, choiceId } = req.body;
            const userId = req.user._id;

            const poll = await Poll.findById(pollId);
            if (!poll) {
                return res.status(404).json({ error: 'Poll not found' });
            }

            // Submit vote
            await poll.submitVote(userId, choiceId);

            // Get updated choices
            const choices = poll.getChoicesWithVotes();

            res.json({
                message: 'Vote submitted successfully',
                choices: choices,
                totalVotes: poll.totalVotes
            });
        } catch (error) {
            if (error.message === 'Choice not found' || 
                error.message === 'Poll has expired' || 
                error.message === 'Poll is not active' ||
                error.message === 'User has already voted') {
                return res.status(409).json({ error: error.message });
            }
            
            console.error('Submit vote error:', error);
            res.status(500).json({ error: 'Failed to submit vote' });
        }
    }
);

// Get poll vote status
router.get('/:pollId/getPollVote', auth, async (req, res) => {
    try {
        const { pollId } = req.params;
        const userId = req.user._id;

        const poll = await Poll.findById(pollId);
        if (!poll) {
            return res.status(404).json({ error: 'Poll not found' });
        }

        // Check if user has voted
        let hasVoted = false;
        let votedChoiceId = null;

        for (const choice of poll.choices) {
            if (choice.votes.includes(userId)) {
                hasVoted = true;
                votedChoiceId = choice._id;
                break;
            }
        }

        res.json({
            hasVoted: hasVoted,
            votedChoiceId: votedChoiceId,
            poll: {
                id: poll._id,
                question: poll.question,
                expiresAt: poll.expiresAt,
                isActive: poll.isActive,
                totalVotes: poll.totalVotes
            }
        });
    } catch (error) {
        console.error('Get poll vote error:', error);
        res.status(500).json({ error: 'Failed to get poll vote status' });
    }
});

// Create poll
router.post('/create', 
    auth,
    [
        body('postId').isMongoId().withMessage('Valid post ID required'),
        body('question').trim().isLength({ min: 1, max: 200 }),
        body('choices').isArray({ min: 2, max: 4 }).withMessage('Poll must have 2-4 choices'),
        body('expiresAt').isISO8601().withMessage('Valid expiration date required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { postId, question, choices, expiresAt } = req.body;
            const userId = req.user._id;

            // Check if post exists and belongs to user
            const post = await Post.findOne({ 
                _id: postId, 
                author: userId,
                isDeleted: false 
            });
            if (!post) {
                return res.status(404).json({ error: 'Post not found or unauthorized' });
            }

            // Check if poll already exists for this post
            const existingPoll = await Poll.findOne({ post: postId });
            if (existingPoll) {
                return res.status(409).json({ error: 'Poll already exists for this post' });
            }

            // Create poll
            const poll = new Poll({
                post: postId,
                question: question,
                choices: choices.map(choice => ({ text: choice })),
                expiresAt: new Date(expiresAt)
            });

            await poll.save();

            // Update post with poll reference
            post.poll = poll._id;
            await post.save();

            res.status(201).json({
                message: 'Poll created successfully',
                poll: {
                    id: poll._id,
                    question: poll.question,
                    choices: poll.getChoicesWithVotes(),
                    expiresAt: poll.expiresAt,
                    isActive: poll.isActive
                }
            });
        } catch (error) {
            console.error('Create poll error:', error);
            res.status(500).json({ error: 'Failed to create poll' });
        }
    }
);

// Get poll results
router.get('/:pollId/results', async (req, res) => {
    try {
        const { pollId } = req.params;

        const poll = await Poll.findById(pollId);
        if (!poll) {
            return res.status(404).json({ error: 'Poll not found' });
        }

        const choices = poll.getChoicesWithVotes();
        const results = choices.map(choice => ({
            id: choice.id,
            text: choice.text,
            voteCount: choice.voteCount,
            percentage: poll.totalVotes > 0 ? 
                Math.round((choice.voteCount / poll.totalVotes) * 100) : 0
        }));

        res.json({
            pollId: poll._id,
            question: poll.question,
            results: results,
            totalVotes: poll.totalVotes,
            expiresAt: poll.expiresAt,
            isActive: poll.isActive
        });
    } catch (error) {
        console.error('Get poll results error:', error);
        res.status(500).json({ error: 'Failed to fetch poll results' });
    }
});

module.exports = router;

