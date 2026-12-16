const mongoose = require('mongoose');

const Project = require('../models/Project');
const Department = require('../models/Department');
const User = require('../models/User');

const MAX_ACTIVE_PROJECTS_PER_DEPARTMENT = Number(
    process.env.MAX_ACTIVE_PROJECTS_PER_DEPARTMENT || 10
);

const MAX_ACTIVE_PROJECTS_PER_EMPLOYEE = Number(
    process.env.MAX_ACTIVE_PROJECTS_PER_EMPLOYEE || 3
);

const MAX_DEPARTMENT_DEADLINES_PER_WEEK = Number(
    process.env.MAX_DEPARTMENT_DEADLINES_PER_WEEK || 5
);

const ACTIVE_STATUSES = ['Planning', 'Active', 'On Hold'];
const ALL_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'];

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const canManageDepartment = (user, departmentId) => {
    if (user.role === 'Admin') return true;

    return (
        user.role === 'Manager' &&
        user.department &&
        user.department.toString() === departmentId.toString()
    );
};

const validateDepartmentWorkloadAndDeadline = async (
    departmentId,
    deadline,
    status,
    excludedProjectId = null
) => {
    if (!ACTIVE_STATUSES.includes(status)) {
        return { valid: true };
    }

    const baseQuery = {
        department: departmentId,
        status: { $in: ACTIVE_STATUSES },
        isActive: true
    };

    if (excludedProjectId) {
        baseQuery._id = { $ne: excludedProjectId };
    }

    const departmentWorkload = await Project.countDocuments(baseQuery);
    if (departmentWorkload >= MAX_ACTIVE_PROJECTS_PER_DEPARTMENT) {
        return {
            valid: false,
            message: `Department has reached its maximum active project capacity (${MAX_ACTIVE_PROJECTS_PER_DEPARTMENT})`
        };
    }

    const windowStart = new Date(deadline);
    windowStart.setDate(windowStart.getDate() - 3);
    windowStart.setHours(0, 0, 0, 0);

    const windowEnd = new Date(deadline);
    windowEnd.setDate(windowEnd.getDate() + 3);
    windowEnd.setHours(23, 59, 59, 999);

    const nearbyDeadlines = await Project.countDocuments({
        ...baseQuery,
        deadline: { $gte: windowStart, $lte: windowEnd }
    });

    if (nearbyDeadlines >= MAX_DEPARTMENT_DEADLINES_PER_WEEK) {
        return {
            valid: false,
            message: `Department already has ${nearbyDeadlines} active project deadlines scheduled within this 7-day window`
        };
    }

    return { valid: true };
};

const validateEmployees = async (employeeIds, departmentId, excludedProjectId = null) => {
    const uniqueIds = [...new Set(employeeIds.map(id => id.toString()))];

    if (uniqueIds.length !== employeeIds.length) {
        return {
            valid: false,
            message: 'Duplicate employee assignments are not allowed'
        };
    }

    if (uniqueIds.some(id => !mongoose.isValidObjectId(id))) {
        return {
            valid: false,
            message: 'One or more employee IDs are invalid'
        };
    }

    if (uniqueIds.length === 0) {
        return { valid: true, employeeIds: uniqueIds };
    }

    const employees = await User.find({
        _id: { $in: uniqueIds },
        department: departmentId,
        role: { $in: ['Manager', 'User'] },
        isActive: true
    }).select('_id');

    if (employees.length !== uniqueIds.length) {
        return {
            valid: false,
            message: 'All assigned employees must be active members of the project department'
        };
    }

    for (const employeeId of uniqueIds) {
        const workloadQuery = {
            assignedEmployees: employeeId,
            status: { $in: ACTIVE_STATUSES },
            isActive: true
        };

        if (excludedProjectId) {
            workloadQuery._id = { $ne: excludedProjectId };
        }

        const workload = await Project.countDocuments(workloadQuery);

        if (workload >= MAX_ACTIVE_PROJECTS_PER_EMPLOYEE) {
            const employee = await User.findById(employeeId).select('fullName');

            return {
                valid: false,
                message: `${employee?.fullName || 'An employee'} has reached the maximum active project workload (${MAX_ACTIVE_PROJECTS_PER_EMPLOYEE})`
            };
        }
    }

    return { valid: true, employeeIds: uniqueIds };
};

const createProject = async (req, res, next) => {
    try {
        const {
            title,
            description = '',
            department,
            deadline,
            assignedEmployees = [],
            status = 'Planning',
            progress
        } = req.body;

        if (!title || !String(title).trim() || !department || !deadline) {
            return res.status(400).json({
                success: false,
                message: 'Project title, department and deadline are required'
            });
        }

        const trimmedTitle = String(title).trim();
        if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
            return res.status(400).json({
                success: false,
                message: 'Project title must be between 3 and 150 characters'
            });
        }

        if (!mongoose.isValidObjectId(department)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        if (!canManageDepartment(req.user, department)) {
            return res.status(403).json({
                success: false,
                message: 'You cannot create projects outside your department'
            });
        }

        const parsedDeadline = new Date(deadline);

        if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline <= new Date()) {
            return res.status(400).json({
                success: false,
                message: 'Project deadline must be a valid future date'
            });
        }

        if (!ALL_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project status'
            });
        }

        const departmentExists = await Department.exists({
            _id: department,
            isActive: true
        });

        if (!departmentExists) {
            return res.status(400).json({
                success: false,
                message: 'Department does not exist or is inactive'
            });
        }

        const workloadCheck = await validateDepartmentWorkloadAndDeadline(
            department,
            parsedDeadline,
            status
        );

        if (!workloadCheck.valid) {
            return res.status(400).json({
                success: false,
                message: workloadCheck.message
            });
        }

        if (!Array.isArray(assignedEmployees)) {
            return res.status(400).json({
                success: false,
                message: 'Assigned employees must be provided as an array'
            });
        }

        const employeeValidation = await validateEmployees(
            assignedEmployees,
            department
        );

        if (!employeeValidation.valid) {
            return res.status(400).json({
                success: false,
                message: employeeValidation.message
            });
        }

        let initialProgress = 0;
        if (progress !== undefined) {
            const numericProgress = Number(progress);
            if (!Number.isFinite(numericProgress) || numericProgress < 0 || numericProgress > 100) {
                return res.status(400).json({
                    success: false,
                    message: 'Progress must be between 0 and 100'
                });
            }
            initialProgress = numericProgress;
        }
        if (status === 'Completed') {
            initialProgress = 100;
        }

        const project = await Project.create({
            title: trimmedTitle,
            description: String(description || '').trim(),
            department,
            deadline: parsedDeadline,
            assignedEmployees: employeeValidation.employeeIds,
            status,
            progress: initialProgress,
            createdBy: req.user._id
        });

        const populatedProject = await Project.findById(project._id)
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username email role')
            .populate('createdBy', 'fullName username');

        return res.status(201).json({
            success: true,
            message: 'Project created successfully',
            project: populatedProject
        });
    } catch (error) {
        next(error);
    }
};

const getProjects = async (req, res, next) => {
    try {
        const {
            search = '',
            status,
            department,
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            order,
            sortOrder
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

        const query = { isActive: true };

        if (req.user.role === 'Manager' || req.user.role === 'User') {
            query.department = req.user.department;
        } else if (department) {
            if (!mongoose.isValidObjectId(department)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid department filter'
                });
            }
            query.department = department;
        }

        if (status) {
            if (!ALL_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status filter'
                });
            }
            query.status = status;
        }

        if (search && String(search).trim()) {
            const escaped = escapeRegex(String(search).trim());
            query.$or = [
                { title: { $regex: escaped, $options: 'i' } },
                { description: { $regex: escaped, $options: 'i' } }
            ];
        }

        if (req.user.role === 'User') {
            query.assignedEmployees = req.user._id;
        }

        const allowedSortFields = [
            'title',
            'deadline',
            'status',
            'progress',
            'createdAt'
        ];

        const sortField = allowedSortFields.includes(sortBy)
            ? sortBy
            : 'createdAt';

        const effectiveOrder = order || sortOrder || 'desc';
        const sortDirection = effectiveOrder === 'asc' ? 1 : -1;

        const [projects, total] = await Promise.all([
            Project.find(query)
                .populate('department', 'name')
                .populate('assignedEmployees', 'fullName username email role')
                .populate('createdBy', 'fullName username')
                .sort({ [sortField]: sortDirection })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize),
            Project.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            projects,
            pagination: {
                total,
                page: pageNumber,
                limit: pageSize,
                totalPages: Math.max(1, Math.ceil(total / pageSize))
            }
        });
    } catch (error) {
        next(error);
    }
};

const getProjectById = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project ID'
            });
        }

        const project = await Project.findOne({
            _id: req.params.id,
            isActive: true
        })
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username email role department')
            .populate('createdBy', 'fullName username');

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        if (req.user.role === 'Manager' || req.user.role === 'User') {
            if (
                !req.user.department ||
                project.department._id.toString() !== req.user.department.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: 'You cannot access this project'
                });
            }
        }

        if (
            req.user.role === 'User' &&
            !project.assignedEmployees.some(
                employee => employee._id.toString() === req.user._id.toString()
            )
        ) {
            return res.status(403).json({
                success: false,
                message: 'You are not assigned to this project'
            });
        }

        return res.status(200).json({
            success: true,
            project
        });
    } catch (error) {
        next(error);
    }
};

const updateProject = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project ID'
            });
        }

        const project = await Project.findOne({
            _id: req.params.id,
            isActive: true
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        if (!canManageDepartment(req.user, project.department)) {
            return res.status(403).json({
                success: false,
                message: 'You cannot update this project'
            });
        }

        const {
            title,
            description,
            department,
            deadline,
            assignedEmployees,
            status,
            progress
        } = req.body;

        const nextDepartment = department || project.department;

        if (!mongoose.isValidObjectId(nextDepartment)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        if (!canManageDepartment(req.user, nextDepartment)) {
            return res.status(403).json({
                success: false,
                message: 'You cannot move a project outside your department'
            });
        }

        const departmentExists = await Department.exists({
            _id: nextDepartment,
            isActive: true
        });

        if (!departmentExists) {
            return res.status(400).json({
                success: false,
                message: 'Department does not exist or is inactive'
            });
        }

        if (title !== undefined) {
            const trimmedTitle = String(title).trim();
            if (!trimmedTitle || trimmedTitle.length < 3 || trimmedTitle.length > 150) {
                return res.status(400).json({
                    success: false,
                    message: 'Project title must be between 3 and 150 characters'
                });
            }
        }

        let nextDeadline = project.deadline;

        if (deadline !== undefined) {
            const parsed = new Date(deadline);
            if (Number.isNaN(parsed.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid project deadline'
                });
            }

            const diffMs = Math.abs(parsed.getTime() - project.deadline.getTime());
            const isSameDeadlineDay = diffMs < 24 * 60 * 60 * 1000;

            if (!isSameDeadlineDay && parsed <= new Date()) {
                return res.status(400).json({
                    success: false,
                    message: 'Project deadline must be a valid future date'
                });
            }

            if (!isSameDeadlineDay) {
                nextDeadline = parsed;
            }
        }

        const nextStatus = status || project.status;

        if (!ALL_STATUSES.includes(nextStatus)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project status'
            });
        }

        const isActiveAfter = ACTIVE_STATUSES.includes(nextStatus);
        const wasActiveBefore = ACTIVE_STATUSES.includes(project.status);
        const deptChanged = nextDepartment.toString() !== project.department.toString();
        const deadlineChanged = nextDeadline.getTime() !== project.deadline.getTime();

        if (isActiveAfter && (!wasActiveBefore || deptChanged || deadlineChanged)) {
            const workloadCheck = await validateDepartmentWorkloadAndDeadline(
                nextDepartment,
                nextDeadline,
                nextStatus,
                project._id
            );

            if (!workloadCheck.valid) {
                return res.status(400).json({
                    success: false,
                    message: workloadCheck.message
                });
            }
        }

        const nextEmployees = assignedEmployees === undefined
            ? project.assignedEmployees.map(id => id.toString())
            : assignedEmployees;

        if (!Array.isArray(nextEmployees)) {
            return res.status(400).json({
                success: false,
                message: 'Assigned employees must be an array'
            });
        }

        if (isActiveAfter || assignedEmployees !== undefined || deptChanged) {
            const employeeValidation = await validateEmployees(
                nextEmployees,
                nextDepartment,
                project._id
            );

            if (!employeeValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: employeeValidation.message
                });
            }

            project.assignedEmployees = employeeValidation.employeeIds;
        }

        if (title !== undefined) project.title = String(title).trim();
        if (description !== undefined) project.description = String(description || '').trim();
        project.department = nextDepartment;
        project.deadline = nextDeadline;
        project.status = nextStatus;

        if (progress !== undefined) {
            const numericProgress = Number(progress);

            if (
                !Number.isFinite(numericProgress) ||
                numericProgress < 0 ||
                numericProgress > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Progress must be between 0 and 100'
                });
            }

            project.progress = numericProgress;
        }

        if (nextStatus === 'Completed') {
            project.progress = 100;
        } else if (project.progress === 100 && nextStatus !== 'Completed') {
            project.progress = 99;
        }

        await project.save();

        const updatedProject = await Project.findById(project._id)
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username email role')
            .populate('createdBy', 'fullName username');

        return res.status(200).json({
            success: true,
            message: 'Project updated successfully',
            project: updatedProject
        });
    } catch (error) {
        next(error);
    }
};

const deleteProject = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project ID'
            });
        }

        const project = await Project.findOne({
            _id: req.params.id,
            isActive: true
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        if (!canManageDepartment(req.user, project.department)) {
            return res.status(403).json({
                success: false,
                message: 'You cannot delete this project'
            });
        }

        if (
            ACTIVE_STATUSES.includes(project.status) &&
            project.assignedEmployees.length > 0
        ) {
            return res.status(400).json({
                success: false,
                message: 'Remove assigned employees or close the active project before deleting it'
            });
        }

        project.isActive = false;
        await project.save();

        return res.status(200).json({
            success: true,
            message: 'Project deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

const updateProjectProgress = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid project ID'
            });
        }

        const { progress, status } = req.body;

        const restrictedFields = [
            'title',
            'description',
            'department',
            'deadline',
            'assignedEmployees',
            'createdBy',
            'isActive'
        ];

        if (
            req.user.role === 'User' &&
            restrictedFields.some(field => req.body[field] !== undefined)
        ) {
            return res.status(403).json({
                success: false,
                message: 'Users can only update progress on their assigned projects'
            });
        }

        const project = await Project.findOne({
            _id: req.params.id,
            isActive: true
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        const isManager = req.user.role === 'Manager' &&
            req.user.department &&
            req.user.department.toString() === project.department.toString();

        const isAssignedUser = req.user.role === 'User' &&
            project.assignedEmployees.some(
                id => id.toString() === req.user._id.toString()
            );

        if (req.user.role !== 'Admin' && !isManager && !isAssignedUser) {
            return res.status(403).json({
                success: false,
                message: 'You cannot update this project'
            });
        }

        if (progress === undefined && status === undefined) {
            return res.status(400).json({
                success: false,
                message: 'Progress value is required'
            });
        }

        if (progress !== undefined) {
            const numericProgress = Number(progress);

            if (
                !Number.isFinite(numericProgress) ||
                numericProgress < 0 ||
                numericProgress > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Progress must be between 0 and 100'
                });
            }

            project.progress = numericProgress;
        }

        if (status !== undefined) {
            if (!ALL_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid project status'
                });
            }

            if (req.user.role === 'User' && !['Active', 'On Hold'].includes(status)) {
                return res.status(403).json({
                    success: false,
                    message: 'Users cannot set this project status'
                });
            }

            project.status = status;
        }

        if (project.status === 'Completed') {
            project.progress = 100;
        }

        await project.save();

        const updatedProject = await Project.findById(project._id)
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username email role')
            .populate('createdBy', 'fullName username');

        return res.status(200).json({
            success: true,
            message: 'Project progress updated successfully',
            project: updatedProject
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject,
    updateProjectProgress
};
