const express = require('express');
const multer = require('multer');
const path = require('path');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { createToken } = require('../utils/jwt');
const { uploadImage } = require('../utils/cloudinary');
const { auth } = require('../middleware/auth');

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
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Google OAuth login
router.post('/google-login', async (req, res) => {
    try {
        const { token } = req.body;
        console.log('Google login attempt with token:', token ? 'provided' : 'missing');
        
        // In a real implementation, you would verify the Google token here
        // For now, we'll create a demo user
        const googleId = `google_${Date.now()}`;
        
        let user = await User.findOne({ googleId });
        console.log('Existing user found:', !!user);
        
        if (!user) {
            console.log('Creating new user...');
            user = new User({
                username: `user_${Date.now()}`,
                displayName: 'Google User',
                email: `user_${Date.now()}@gmail.com`,
                googleId: googleId
            });
            await user.save();
            console.log('User created successfully');
        }

        console.log('Creating JWT token...');
        const jwtToken = createToken(user._id);
        
        console.log('Converting user to DTO...');
        const userDTO = user.toDTO();
        console.log('User DTO created successfully');
        
        res.json({
            token: jwtToken,
            user: userDTO
        });
    } catch (error) {
        console.error('Google login error:', error);
        res.status(500).json({ error: 'Authentication failed' });
    }
});

// Demo signup
router.post('/demo-signup', async (req, res) => {
    try {
        const user = new User({
            username: `demo_${Date.now()}`,
            displayName: 'Demo User',
            email: `demo_${Date.now()}@example.com`
        });
        
        await user.save();
        
        const jwtToken = createToken(user._id);
        res.json({
            token: jwtToken,
            user: user.toDTO()
        });
    } catch (error) {
        res.status(500).json({ error: 'Signup failed' });
    }
});

// Get authenticated user
router.get('/me', auth, async (req, res) => {
    try {
        console.log("dsihfdhfsdfjksdnfsdfsdfsdf");
        console.log(req.user.toDTO());
        res.json(req.user.toDTO({ id: req.user._id }));
    } catch (error) {
        res.status(500).json({ error: 'Failed to get user info' });
    }
});

// Update profile
router.post('/update-profile', 
    auth,
    upload.fields([
        { name: 'profilePicture', maxCount: 1 },
        { name: 'bannerImage', maxCount: 1 }
    ]),
    [
        body('displayName').trim().isLength({ min: 1, max: 50 }),
        body('username').trim().isLength({ min: 3, max: 30 }),
        body('bio').trim().isLength({ max: 160 })
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { displayName, username, bio } = req.body;
            const user = req.user;

            // Check if username is already taken
            if (username !== user.username) {
                const existingUser = await User.findOne({ username });
                if (existingUser) {
                    return res.status(400).json({ error: 'Username already taken' });
                }
            }

            // Update user fields
            user.displayName = displayName;
            user.username = username;
            user.bio = bio;

            // Handle file uploads
            if (req.files.profilePicture) {
                const profilePictureUrl = await uploadImage(req.files.profilePicture[0], 'profiles');
                user.profilePicture = profilePictureUrl;
            }

            if (req.files.bannerImage) {
                const bannerImageUrl = await uploadImage(req.files.bannerImage[0], 'banners');
                user.bannerImage = bannerImageUrl;
            }

            await user.save();
            res.json(user.toDTO());
        } catch (error) {
            res.status(500).json({ error: 'Failed to update profile' });
        }
    }
);

module.exports = router;

