const Department = require('../models/Department');
const User = require('../models/User');
const Project = require('../models/Project');

const MAX_ACTIVE_PROJECTS_PER_EMPLOYEE = Number(
    process.env.MAX_ACTIVE_PROJECTS_PER_EMPLOYEE || 3
);

const getProjectOptions = async (req, res, next) => {
    try {
        const isAdmin = req.user.role === 'Admin';
        const managerDepartment = req.user.department;

        if (!isAdmin && !managerDepartment) {
            return res.status(400).json({
                success: false,
                message: 'Your account is not assigned to a department.'
            });
        }

        const departmentFilter = isAdmin
            ? { isActive: true }
            : { _id: managerDepartment, isActive: true };

        const departments = await Department.find(departmentFilter)
            .select('_id name')
            .sort({ name: 1 })
            .lean();

        const departmentIds = departments.map(
            department => department._id
        );

        const employees = await User.find({
            isActive: true,
            role: { $in: ['User', 'Manager'] },
            department: { $in: departmentIds }
        })
            .select('_id fullName username email role department')
            .populate('department', 'name')
            .sort({ fullName: 1 })
            .lean();

        const employeeIds = employees.map(employee => employee._id);

        const workloadAgg = await Project.aggregate([
            {
                $match: {
                    isActive: true,
                    status: { $in: ['Planning', 'Active', 'On Hold'] },
                    assignedEmployees: { $in: employeeIds }
                }
            },
            { $unwind: '$assignedEmployees' },
            {
                $group: {
                    _id: '$assignedEmployees',
                    activeProjectCount: { $sum: 1 }
                }
            }
        ]);

        const workloadMap = new Map(
            workloadAgg.map(item => [item._id.toString(), item.activeProjectCount])
        );

        const employeesWithWorkload = employees.map(employee => ({
            ...employee,
            activeProjectCount: workloadMap.get(employee._id.toString()) || 0,
            maxWorkload: MAX_ACTIVE_PROJECTS_PER_EMPLOYEE
        }));

        return res.status(200).json({
            success: true,
            data: {
                departments,
                employees: employeesWithWorkload,
                maxEmployeeWorkload: MAX_ACTIVE_PROJECTS_PER_EMPLOYEE
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { getProjectOptions };
