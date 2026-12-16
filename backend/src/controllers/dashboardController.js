const User = require('../models/User');
const Department = require('../models/Department');
const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const ActivityLog = require('../models/ActivityLog');

const getAdminDashboard = async () => {
    const [
        totalUsers,
        totalManagers,
        totalEmployees,
        totalDepartments,
        totalProjects,
        activeProjects,
        completedProjects,
        recentProjects,
        financialSummary,
        recentActivity
    ] = await Promise.all([
        User.countDocuments({ isActive: true }),
        User.countDocuments({ isActive: true, role: 'Manager' }),
        User.countDocuments({ isActive: true, role: 'User' }),
        Department.countDocuments({ isActive: true }),
        Project.countDocuments({ isActive: true }),
        Project.countDocuments({
            isActive: true,
            status: { $in: ['Planning', 'Active', 'On Hold'] }
        }),
        Project.countDocuments({
            isActive: true,
            status: 'Completed'
        }),
        Project.find({ isActive: true })
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username')
            .sort({ createdAt: -1 })
            .limit(25)
            .select('title status progress deadline department assignedEmployees'),
        Transaction.aggregate([
            {
                $group: {
                    _id: '$type',
                    total: { $sum: '$amount' },
                    count: { $sum: 1 }
                }
            }
        ]),
        ActivityLog.find({})
            .populate('user', 'fullName username role')
            .sort({ createdAt: -1 })
            .limit(8)
            .select('user action module description method endpoint statusCode createdAt')
    ]);

    const income = financialSummary.find(item => item._id === 'Income');
    const expense = financialSummary.find(item => item._id === 'Expense');

    const totalIncome = income?.total || 0;
    const totalExpenses = expense?.total || 0;

    return {
        statistics: {
            totalUsers,
            totalManagers,
            totalEmployees,
            totalDepartments,
            totalProjects,
            activeProjects,
            completedProjects,
            totalIncome,
            totalExpenses,
            netBalance: totalIncome - totalExpenses
        },
        recentProjects,
        recentActivity
    };
};

const getManagerDashboard = async (user) => {
    if (!user.department) {
        return {
            department: null,
            statistics: {
                totalEmployees: 0,
                totalProjects: 0,
                activeProjects: 0,
                onHoldProjects: 0,
                completedProjects: 0,
                completionRate: 0
            },
            projects: [],
            employees: []
        };
    }

    const departmentId = user.department;

    const [
        departmentDoc,
        totalEmployees,
        totalProjects,
        activeProjects,
        onHoldProjects,
        completedProjects,
        projects,
        employees
    ] = await Promise.all([
        Department.findById(departmentId).select('name description'),
        User.countDocuments({
            department: departmentId,
            role: 'User',
            isActive: true
        }),
        Project.countDocuments({
            department: departmentId,
            isActive: true
        }),
        Project.countDocuments({
            department: departmentId,
            isActive: true,
            status: { $in: ['Planning', 'Active', 'On Hold'] }
        }),
        Project.countDocuments({
            department: departmentId,
            isActive: true,
            status: 'On Hold'
        }),
        Project.countDocuments({
            department: departmentId,
            isActive: true,
            status: 'Completed'
        }),
        Project.find({
            department: departmentId,
            isActive: true
        })
            .populate('department', 'name')
            .populate('assignedEmployees', 'fullName username')
            .sort({ deadline: 1 })
            .limit(10),
        User.find({
            department: departmentId,
            role: 'User',
            isActive: true
        }).select('fullName username email')
    ]);

    const employeeIds = employees.map(employee => employee._id);

    const workload = await Project.aggregate([
        {
            $match: {
                department: departmentId,
                isActive: true,
                status: { $in: ['Planning', 'Active', 'On Hold'] }
            }
        },
        { $unwind: '$assignedEmployees' },
        {
            $group: {
                _id: '$assignedEmployees',
                activeProjectCount: { $sum: 1 }
            }
        },
        {
            $match: {
                _id: { $in: employeeIds }
            }
        }
    ]);

    const workloadMap = new Map(
        workload.map(item => [
            item._id.toString(),
            item.activeProjectCount
        ])
    );

    const maxEmployeeWorkload = Number(
        process.env.MAX_ACTIVE_PROJECTS_PER_EMPLOYEE || 3
    );

    const employeesWithWorkload = employees.map(employee => ({
        ...employee.toObject(),
        activeProjectCount: workloadMap.get(employee._id.toString()) || 0,
        maxWorkload: maxEmployeeWorkload
    }));

    return {
        department: departmentDoc,
        statistics: {
            totalEmployees,
            totalProjects,
            activeProjects,
            onHoldProjects,
            completedProjects,
            completionRate: totalProjects
                ? Math.round((completedProjects / totalProjects) * 100)
                : 0
        },
        projects,
        employees: employeesWithWorkload
    };
};

const getUserDashboard = async (user) => {
    const projects = await Project.find({
        assignedEmployees: user._id,
        isActive: true
    })
        .populate('department', 'name')
        .populate('createdBy', 'fullName')
        .sort({ deadline: 1 });

    const activeProjects = projects.filter(project =>
        ['Planning', 'Active', 'On Hold'].includes(project.status)
    );

    const completedProjects = projects.filter(
        project => project.status === 'Completed'
    );

    const averageProgress = projects.length
        ? Math.round(
            projects.reduce(
                (total, project) => total + project.progress,
                0
            ) / projects.length
        )
        : 0;

    const profile = await User.findById(user._id)
        .populate('department', 'name')
        .select('fullName username email role department createdAt');

    return {
        profile,
        statistics: {
            totalProjects: projects.length,
            activeProjects: activeProjects.length,
            completedProjects: completedProjects.length,
            averageProgress
        },
        projects
    };
};

const getDashboard = async (req, res, next) => {
    try {
        let dashboard;

        switch (req.user.role) {
            case 'Admin':
                dashboard = await getAdminDashboard();
                break;

            case 'Manager':
                dashboard = await getManagerDashboard(req.user);
                break;

            case 'User':
                dashboard = await getUserDashboard(req.user);
                break;

            default:
                return res.status(403).json({
                    success: false,
                    message: 'Unsupported user role'
                });
        }

        return res.status(200).json({
            success: true,
            role: req.user.role,
            dashboard
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { getDashboard };
