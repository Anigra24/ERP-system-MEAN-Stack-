const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Department = require('../models/Department');
const Project = require('../models/Project');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getUsers = async (req, res, next) => {
    try {
        const {
            search = '',
            role,
            department,
            isActive,
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            order,
            sortOrder
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

        const filter = {};

        if (isActive === 'true') {
            filter.isActive = true;
        } else if (isActive === 'false') {
            filter.isActive = false;
        }

        if (search && String(search).trim()) {
            const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

            filter.$or = [
                { username: { $regex: escaped, $options: 'i' } },
                { email: { $regex: escaped, $options: 'i' } },
                { fullName: { $regex: escaped, $options: 'i' } }
            ];
        }

        if (role) {
            if (!['Admin', 'Manager', 'User'].includes(role)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid role filter'
                });
            }
            filter.role = role;
        }

        if (department) {
            if (!mongoose.isValidObjectId(department)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid department filter'
                });
            }
            filter.department = department;
        }

        const allowedSortFields = [
            'username',
            'fullName',
            'email',
            'createdAt',
            'role',
            'isActive'
        ];

        const field = allowedSortFields.includes(sortBy)
            ? sortBy
            : 'createdAt';

        const effectiveOrder = order || sortOrder || 'desc';
        const direction = effectiveOrder === 'asc' ? 1 : -1;

        const [users, total] = await Promise.all([
            User.find(filter)
                .select('-password')
                .populate('department', 'name')
                .sort({ [field]: direction })
                .skip((currentPage - 1) * pageSize)
                .limit(pageSize),

            User.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            users,
            pagination: {
                total,
                page: currentPage,
                limit: pageSize,
                totalPages: Math.max(1, Math.ceil(total / pageSize))
            }
        });
    } catch (error) {
        next(error);
    }
};

const getUserById = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID'
            });
        }

        const user = await User.findById(req.params.id)
            .select('-password')
            .populate('department', 'name description');

        if (!user || (!user.isActive && req.user.role !== 'Admin')) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (
            req.user.role !== 'Admin' &&
            req.user._id.toString() !== user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: 'You cannot view this profile'
            });
        }

        return res.status(200).json({
            success: true,
            user
        });
    } catch (error) {
        next(error);
    }
};

const updateUser = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID'
            });
        }

        const isAdmin = req.user.role === 'Admin';
        const isSelf = req.user._id.toString() === req.params.id;

        if (!isAdmin && !isSelf) {
            return res.status(403).json({
                success: false,
                message: 'You cannot update this user'
            });
        }

        if (!isAdmin && (
            req.body.role !== undefined ||
            req.body.department !== undefined ||
            req.body.isActive !== undefined ||
            req.body.username !== undefined
        )) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to change role, department, username, or account status'
            });
        }

        const user = await User.findById(req.params.id);

        if (!user || (!isAdmin && !user.isActive)) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const {
            fullName,
            email,
            role,
            department,
            isActive,
            password
        } = req.body;

        if (fullName !== undefined) {
            const trimmed = String(fullName).trim();
            if (!trimmed || trimmed.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: 'Full name must be between 1 and 100 characters'
                });
            }

            user.fullName = trimmed;
        }

        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();

            if (!EMAIL_REGEX.test(normalizedEmail)) {
                return res.status(400).json({
                    success: false,
                    message: 'Please provide a valid email address'
                });
            }

            const duplicate = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: user._id }
            });

            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: 'Email already exists'
                });
            }

            user.email = normalizedEmail;
        }

        if (isAdmin) {
            if (role !== undefined) {
                if (!['Admin', 'Manager', 'User'].includes(role)) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid role'
                    });
                }

                if (user._id.equals(req.user._id) && role !== 'Admin') {
                    return res.status(400).json({
                        success: false,
                        message: 'You cannot remove your own Admin role'
                    });
                }

                user.role = role;
                if (role === 'Admin') {
                    user.department = null;
                }
            }

            if (department !== undefined) {
                if (department === null || department === '') {
                    if (user.role !== 'Admin') {
                        return res.status(400).json({
                            success: false,
                            message: 'Department is required for Managers and Users'
                        });
                    }

                    user.department = null;
                } else {
                    if (!mongoose.isValidObjectId(department)) {
                        return res.status(400).json({
                            success: false,
                            message: 'Invalid department ID'
                        });
                    }

                    const exists = await Department.exists({
                        _id: department,
                        isActive: true
                    });

                    if (!exists) {
                        return res.status(400).json({
                            success: false,
                            message: 'Department does not exist or is inactive'
                        });
                    }

                    user.department = department;
                }
            }

            if (user.role !== 'Admin' && !user.department) {
                return res.status(400).json({
                    success: false,
                    message: 'Managers and Users must belong to a department'
                });
            }

            if (isActive !== undefined) {
                if (typeof isActive !== 'boolean') {
                    return res.status(400).json({
                        success: false,
                        message: 'isActive must be a boolean'
                    });
                }

                if (user._id.equals(req.user._id) && !isActive) {
                    return res.status(400).json({
                        success: false,
                        message: 'You cannot deactivate your own account'
                    });
                }

                if (!isActive && user.isActive) {
                    const assignedProject = await Project.exists({
                        assignedEmployees: user._id,
                        isActive: true,
                        status: { $in: ['Planning', 'Active', 'On Hold'] }
                    });

                    if (assignedProject) {
                        return res.status(400).json({
                            success: false,
                            message: 'Cannot deactivate a user assigned to an ongoing project'
                        });
                    }
                }

                user.isActive = isActive;
            }

            if (password !== undefined && password !== '') {
                if (String(password).length < 8) {
                    return res.status(400).json({
                        success: false,
                        message: 'Password must contain at least 8 characters'
                    });
                }

                user.password = await bcrypt.hash(String(password), 12);
            }
        }

        await user.save();

        const updatedUser = await User.findById(user._id)
            .select('-password')
            .populate('department', 'name');

        return res.status(200).json({
            success: true,
            message: 'User updated successfully',
            user: {
                _id: updatedUser._id,
                id: updatedUser._id,
                username: updatedUser.username,
                email: updatedUser.email,
                fullName: updatedUser.fullName,
                role: updatedUser.role,
                department: updatedUser.department,
                isActive: updatedUser.isActive,
                createdAt: updatedUser.createdAt
            }
        });
    } catch (error) {
        next(error);
    }
};

const deleteUser = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID'
            });
        }

        const user = await User.findById(req.params.id);

        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (user._id.equals(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: 'You cannot delete your own account'
            });
        }

        if (user.role === 'Admin') {
            return res.status(400).json({
                success: false,
                message: 'Admin accounts cannot be deleted through this operation'
            });
        }

        const assignedProject = await Project.exists({
            assignedEmployees: user._id,
            isActive: true,
            status: { $in: ['Planning', 'Active', 'On Hold'] }
        });

        if (assignedProject) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete a user assigned to an active project'
            });
        }

        user.isActive = false;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'User deactivated successfully'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getUsers,
    getUserById,
    updateUser,
    deleteUser
};
