# X-Clone Backend API

A complete Node.js backend API for a Twitter-like social media platform built with Express.js and MongoDB.

## Features

- **Authentication**: JWT-based authentication with Google OAuth support
- **Posts**: Create, read, update, delete posts with media support
- **Users**: User management, profiles, search, and discovery
- **Social Features**: Follow/unfollow, like, retweet, bookmark posts
- **Feed**: Algorithmic feed with different types (For You, Following, Bookmarks)
- **Notifications**: Real-time notifications for social interactions
- **Polls**: Create and vote on polls
- **Trends**: Trending hashtags and topics
- **Feedback**: User feedback system

## API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/google-login` - Google OAuth login
- `POST /api/auth/demo-signup` - Create temporary demo user
- `GET /api/auth/me` - Get authenticated user info
- `POST /api/auth/update-profile` - Update user profile

### Posts (`/api/posts`)
- `POST /api/posts/get-posts` - Get multiple posts by IDs
- `GET /api/posts/get-post/:id` - Get single post by ID
- `POST /api/posts/create` - Create new post
- `POST /api/posts/delete` - Delete a post
- `POST /api/posts/pin` - Pin a post
- `GET /api/posts/user/:userId` - Get user's posts

### Users (`/api/users`)
- `GET /api/users/get-user` - Get user by ID
- `POST /api/users/get-users` - Get multiple users by IDs
- `GET /api/users/get-top-five` - Get top 5 users
- `GET /api/users/search` - Search users by name
- `GET /api/users/get-discover` - Get discover users
- `GET /api/users/profile/:userId` - Get user profile with posts

### Feed (`/api/feed`)
- `GET /api/feed/get-feed-page` - Get paginated feed (bookmarks, notifications, foryou, following)

### Bookmarks (`/api/bookmarks`)
- `POST /api/bookmarks/create` - Create bookmark
- `POST /api/bookmarks/delete` - Delete bookmark
- `GET /api/bookmarks/my-bookmarks` - Get user's bookmarks
- `GET /api/bookmarks/check/:postId` - Check if post is bookmarked

### Likes (`/api/likes`)
- `POST /api/likes/create` - Like a post
- `POST /api/likes/delete` - Unlike a post
- `GET /api/likes/my-likes` - Get user's liked posts
- `GET /api/likes/check/:postId` - Check if post is liked
- `GET /api/likes/post/:postId` - Get post likes

### Follows (`/api/follows`)
- `POST /api/follows/follow` - Follow a user
- `POST /api/follows/unfollow` - Unfollow a user
- `GET /api/follows/followers/:userId` - Get user's followers
- `GET /api/follows/following/:userId` - Get user's following
- `GET /api/follows/check/:userId` - Check if following user
- `GET /api/follows/suggestions` - Get follow suggestions

### Retweets (`/api/retweets`)
- `POST /api/retweets/create` - Create retweet
- `POST /api/retweets/delete` - Delete retweet
- `GET /api/retweets/my-retweets` - Get user's retweets
- `GET /api/retweets/check/:postId` - Check if post is retweeted
- `GET /api/retweets/post/:postId` - Get post retweets

### Polls (`/api/polls`)
- `GET /api/polls/:pollId/choices` - Get poll choices
- `POST /api/polls/submit-vote` - Submit poll vote
- `GET /api/polls/:pollId/getPollVote` - Get poll vote status
- `POST /api/polls/create` - Create poll
- `GET /api/polls/:pollId/results` - Get poll results

### Notifications (`/api/notifications`)
- `GET /api/notifications/get-unseen` - Get unseen notifications
- `POST /api/notifications/get-notifications` - Get notifications by IDs
- `GET /api/notifications/all` - Get all notifications
- `POST /api/notifications/mark-read/:notificationId` - Mark notification as read
- `POST /api/notifications/mark-all-read` - Mark all notifications as read
- `DELETE /api/notifications/:notificationId` - Delete notification
- `GET /api/notifications/count` - Get notification count

### Feedback (`/api/feedback`)
- `POST /api/feedback/add-feedback` - Submit feedback
- `GET /api/feedback/all` - Get all feedback (admin)
- `PATCH /api/feedback/:feedbackId` - Update feedback status (admin)
- `GET /api/feedback/stats` - Get feedback statistics (admin)

### Trends (`/api/trends`)
- `GET /api/trends/get` - Get all trends
- `GET /api/trends/get-top-five` - Get top 5 trends
- `GET /api/trends/hashtags` - Get trending hashtags
- `GET /api/trends/category/:category` - Get trends by category
- `GET /api/trends/search` - Search trends
- `GET /api/trends/:hashtag` - Get trend details
- `POST /api/trends/update-volume` - Update trend volume (internal)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Start the development server:
```bash
npm run dev
```

4. Start the production server:
```bash
npm start
```

## Environment Variables

```env
PORT=3000
FRONTEND_URL=http://localhost:3001
JWT_SECRET=your-super-secret-jwt-key-here
MONGODB_URI=mongodb://localhost:27017/xclone
CLOUDINARY_CLOUD_NAME=your-cloudinary-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
X_BEARER_TOKEN=your-x-bearer-token-here
```

## Database

This application uses MongoDB. Make sure you have MongoDB running locally or provide a MongoDB connection string in your environment variables.

## Authentication

The API uses JWT tokens for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## File Uploads

The API supports file uploads for profile pictures, banner images, and post media. Files are uploaded to Cloudinary for storage.

## Rate Limiting

The API includes rate limiting to prevent abuse. By default, it allows 100 requests per 15 minutes per IP address.

## Error Handling

All API endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "errors": [] // For validation errors
}
```

## Health Check

The API includes a health check endpoint at `/health` that returns the server status.

