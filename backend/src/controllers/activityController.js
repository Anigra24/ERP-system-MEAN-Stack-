const ActivityLog = require('../models/ActivityLog');
const mongoose = require('mongoose');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getActivityLogs = async (req, res, next) => {
    try {
        const {
            search = '',
            action,
            module,
            user,
            startDate,
            endDate,
            page = 1,
            limit = 20
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

        const query = {};

        if (action) query.action = String(action).trim().toUpperCase();
        if (module) query.module = String(module).trim().toLowerCase();

        if (search && String(search).trim()) {
            const escaped = escapeRegex(String(search).trim());
            query.$or = [
                { description: { $regex: escaped, $options: 'i' } },
                { endpoint: { $regex: escaped, $options: 'i' } },
                { action: { $regex: escaped, $options: 'i' } },
                { module: { $regex: escaped, $options: 'i' } }
            ];
        }

        if (user) {
            if (!mongoose.isValidObjectId(user)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid user ID filter'
                });
            }

            query.user = user;
        }

        if (startDate || endDate) {
            query.createdAt = {};

            if (startDate) {
                const start = new Date(startDate);

                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid start date'
                    });
                }

                start.setHours(0, 0, 0, 0);
                query.createdAt.$gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);

                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid end date'
                    });
                }

                end.setHours(23, 59, 59, 999);
                query.createdAt.$lte = end;
            }

            if (
                query.createdAt.$gte &&
                query.createdAt.$lte &&
                query.createdAt.$gte > query.createdAt.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Start date cannot be after end date'
                });
            }
        }

        const [logs, total] = await Promise.all([
            ActivityLog.find(query)
                .populate('user', 'fullName username role')
                .sort({ createdAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize),
            ActivityLog.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            logs,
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

module.exports = { getActivityLogs };
