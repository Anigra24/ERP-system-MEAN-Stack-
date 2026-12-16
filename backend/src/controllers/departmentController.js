const mongoose = require('mongoose');

const Department = require('../models/Department');
const Project = require('../models/Project');
const User = require('../models/User');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createDepartment = async (req, res, next) => {
    try {
        const { name, description = '', isActive = true } = req.body;

        if (!name || !String(name).trim()) {
            return res.status(400).json({
                success: false,
                message: 'Department name is required'
            });
        }

        const trimmedName = String(name).trim();
        if (trimmedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Department name cannot exceed 100 characters'
            });
        }

        const existing = await Department.findOne({
            name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' }
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: 'Department already exists'
            });
        }

        const department = await Department.create({
            name: trimmedName,
            description: String(description || '').trim(),
            isActive: typeof isActive === 'boolean' ? isActive : true,
            createdBy: req.user._id
        });

        const populated = await Department.findById(department._id)
            .populate('createdBy', 'fullName username');

        return res.status(201).json({
            success: true,
            message: 'Department created successfully',
            department: populated
        });
    } catch (error) {
        next(error);
    }
};

const getDepartments = async (req, res, next) => {
    try {
        const {
            search = '',
            isActive = 'true',
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            order = 'desc'
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

        const filter = {};
        if (isActive === 'true') {
            filter.isActive = true;
        } else if (isActive === 'false') {
            filter.isActive = false;
        }

        const trimmedSearch = String(search || '').trim();
        if (trimmedSearch) {
            const escaped = escapeRegex(trimmedSearch);
            filter.$or = [
                { name: { $regex: escaped, $options: 'i' } },
                { description: { $regex: escaped, $options: 'i' } }
            ];
        }

        const allowedSortFields = ['name', 'createdAt', 'isActive'];
        const field = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
        const direction = order === 'asc' ? 1 : -1;

        const [departments, total] = await Promise.all([
            Department.find(filter)
                .populate('createdBy', 'fullName username')
                .sort({ [field]: direction })
                .skip((currentPage - 1) * pageSize)
                .limit(pageSize),
            Department.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            departments,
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

const updateDepartment = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        const { name, description, isActive } = req.body;
        const department = await Department.findById(req.params.id);

        if (!department) {
            return res.status(404).json({
                success: false,
                message: 'Department not found'
            });
        }

        if (name !== undefined) {
            const trimmedName = String(name).trim();
            if (!trimmedName) {
                return res.status(400).json({
                    success: false,
                    message: 'Department name cannot be empty'
                });
            }

            if (trimmedName.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: 'Department name cannot exceed 100 characters'
                });
            }

            const duplicate = await Department.findOne({
                name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' },
                _id: { $ne: department._id }
            });

            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: 'Department name already exists'
                });
            }

            department.name = trimmedName;
        }

        if (description !== undefined) {
            department.description = String(description || '').trim();
        }

        if (isActive !== undefined) {
            if (typeof isActive !== 'boolean') {
                return res.status(400).json({
                    success: false,
                    message: 'isActive must be a boolean'
                });
            }

            if (!isActive && department.isActive) {
                const activeProjects = await Project.exists({
                    department: department._id,
                    isActive: true,
                    status: { $in: ['Planning', 'Active', 'On Hold'] }
                });

                if (activeProjects) {
                    return res.status(400).json({
                        success: false,
                        message: 'Cannot deactivate department with active projects'
                    });
                }

                const assignedUsers = await User.exists({
                    department: department._id,
                    isActive: true
                });

                if (assignedUsers) {
                    return res.status(400).json({
                        success: false,
                        message: 'Cannot deactivate department with active users assigned'
                    });
                }
            }

            department.isActive = isActive;
        }

        await department.save();

        const populated = await Department.findById(department._id)
            .populate('createdBy', 'fullName username');

        return res.status(200).json({
            success: true,
            message: 'Department updated successfully',
            department: populated
        });
    } catch (error) {
        next(error);
    }
};

const deleteDepartment = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        const department = await Department.findById(req.params.id);

        if (!department || !department.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Department not found'
            });
        }

        const activeProjects = await Project.exists({
            department: department._id,
            isActive: true,
            status: { $in: ['Planning', 'Active', 'On Hold'] }
        });

        if (activeProjects) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete department with active projects'
            });
        }

        const assignedUsers = await User.exists({
            department: department._id,
            isActive: true
        });

        if (assignedUsers) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete department with active users assigned'
            });
        }

        department.isActive = false;
        await department.save();

        return res.status(200).json({
            success: true,
            message: 'Department deactivated successfully'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createDepartment,
    getDepartments,
    updateDepartment,
    deleteDepartment
};
