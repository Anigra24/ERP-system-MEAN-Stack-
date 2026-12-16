const express = require('express');
const { rateLimit } = require('express-rate-limit');

const {
    login,
    getMe,
    changePassword,
    createUser,
    logout
} = require('../controllers/authController');

const {
    authenticate,
    authorize
} = require('../middleware/authMiddleware');
const { logActivity } = require('../middleware/activityMiddleware');

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many login attempts. Try again later.'
    }
});

router.post('/login', loginLimiter, login);
router.post('/logout', authenticate, logout);

router.get('/me', authenticate, getMe);
router.patch('/change-password', authenticate, changePassword);

router.post(
    '/users',
    authenticate,
    authorize('Admin'),
    logActivity,
    createUser
);

module.exports = router;
