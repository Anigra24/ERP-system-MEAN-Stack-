const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const Department = require('../models/Department');

const {
    recordActivity,
    getRequestIp
} = require('../utils/activityLogger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const generateToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
    );
};

const sanitizeUser = (user) => ({
    _id: user._id,
    id: user._id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    department: user.department,
    isActive: user.isActive,
    createdAt: user.createdAt
});

const login = async (req, res, next) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required'
            });
        }

        const user = await User.findOne({
            username: String(username).trim().toLowerCase()
        })
            .select('+password')
            .populate('department', 'name');

        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        const passwordMatches = await bcrypt.compare(
            String(password),
            user.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        const token = generateToken(user);

        await recordActivity({
            userId: user._id,
            action: 'LOGIN',
            module: 'auth',
            description: `User ${user.username} logged in successfully`,
            method: 'POST',
            endpoint: '/api/auth/login',
            statusCode: 200,
            ipAddress: getRequestIp(req),
            userAgent: req.get('user-agent') || ''
        });

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: sanitizeUser(user)
        });
    } catch (error) {
        next(error);
    }
};

const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id)
            .populate('department', 'name');

        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User account not found'
            });
        }

        return res.status(200).json({
            success: true,
            user: sanitizeUser(user)
        });
    } catch (error) {
        next(error);
    }
};

const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Current password and new password are required'
            });
        }

        if (String(newPassword).length < 8) {
            return res.status(400).json({
                success: false,
                message: 'New password must contain at least 8 characters'
            });
        }

        const user = await User.findById(req.user._id)
            .select('+password');

        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User account not found'
            });
        }

        const passwordMatches = await bcrypt.compare(
            String(currentPassword),
            user.password
        );

        if (!passwordMatches) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        user.password = await bcrypt.hash(String(newPassword), 12);
        await user.save();

        await recordActivity({
            userId: user._id,
            action: 'PASSWORD_CHANGE',
            module: 'auth',
            description: `User ${user.username} changed their password`,
            method: 'PATCH',
            endpoint: '/api/auth/change-password',
            statusCode: 200,
            ipAddress: getRequestIp(req),
            userAgent: req.get('user-agent') || ''
        });

        return res.status(200).json({
            success: true,
            message: 'Password changed successfully.'
        });
    } catch (error) {
        next(error);
    }
};

const createUser = async (req, res, next) => {
    try {
        const {
            username,
            email,
            password,
            fullName,
            role,
            department
        } = req.body;

        if (!username || !email || !password || !fullName || !role) {
            return res.status(400).json({
                success: false,
                message: 'Username, email, password, full name and role are required'
            });
        }

        const normalizedUsername = String(username).trim().toLowerCase();
        const normalizedEmail = String(email).trim().toLowerCase();
        const trimmedFullName = String(fullName).trim();

        if (normalizedUsername.length < 3 || normalizedUsername.length > 30) {
            return res.status(400).json({
                success: false,
                message: 'Username must be between 3 and 30 characters'
            });
        }

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid email address'
            });
        }

        if (!trimmedFullName || trimmedFullName.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Full name must be between 1 and 100 characters'
            });
        }

        if (!['Admin', 'Manager', 'User'].includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user role'
            });
        }

        if (String(password).length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 8 characters'
            });
        }

        if (role !== 'Admin' && !department) {
            return res.status(400).json({
                success: false,
                message: 'A department is required for Managers and Users'
            });
        }

        if (department) {
            if (!mongoose.isValidObjectId(department)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid department ID'
                });
            }

            const departmentExists = await Department.exists({
                _id: department,
                isActive: true
            });

            if (!departmentExists) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid or inactive department'
                });
            }
        }

        const existingUser = await User.findOne({
            $or: [
                { username: normalizedUsername },
                { email: normalizedEmail }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Username or email is already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(String(password), 12);

        const user = await User.create({
            username: normalizedUsername,
            email: normalizedEmail,
            password: hashedPassword,
            fullName: trimmedFullName,
            role,
            department: role === 'Admin' ? null : department
        });

        const populatedUser = await User.findById(user._id)
            .populate('department', 'name');

        return res.status(201).json({
            success: true,
            message: 'User created successfully',
            user: sanitizeUser(populatedUser)
        });
    } catch (error) {
        next(error);
    }
};

const logout = async (req, res, next) => {
    try {
        await recordActivity({
            userId: req.user._id,
            action: 'LOGOUT',
            module: 'auth',
            description: `User ${req.user.username} logged out`,
            method: 'POST',
            endpoint: '/api/auth/logout',
            statusCode: 200,
            ipAddress: getRequestIp(req),
            userAgent: req.get('user-agent') || ''
        });

        return res.status(200).json({
            success: true,
            message: 'Logout successful. Clear the client authentication token.'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    login,
    getMe,
    changePassword,
    createUser,
    logout
};
