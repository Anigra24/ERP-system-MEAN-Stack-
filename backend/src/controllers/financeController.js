const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

const EDIT_DELETE_WINDOW_DAYS = 30;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const ALLOWED_TYPES = ['Income', 'Expense'];
const ALLOWED_CATEGORIES = [
    'Salary',
    'Sales',
    'Investment',
    'Office',
    'Travel',
    'Equipment',
    'Utilities',
    'Marketing',
    'Maintenance',
    'Other'
];

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isOlderThanAllowedWindow = (transactionDate) => {
    const age = Date.now() - new Date(transactionDate).getTime();

    return age > EDIT_DELETE_WINDOW_DAYS * DAY_IN_MS;
};

const validateTransactionInput = (data, isUpdate = false) => {
    const errors = [];

    if (!isUpdate || data.title !== undefined) {
        if (
            typeof data.title !== 'string' ||
            !data.title.trim() ||
            data.title.trim().length > 150
        ) {
            errors.push('A valid title is required (maximum 150 characters)');
        }
    }

    if (!isUpdate || data.amount !== undefined) {
        const amount = Number(data.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            errors.push('Amount must be a number greater than zero');
        }
    }

    if (!isUpdate || data.category !== undefined) {
        if (
            typeof data.category !== 'string' ||
            !ALLOWED_CATEGORIES.includes(data.category.trim())
        ) {
            errors.push(`Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`);
        }
    }

    if (!isUpdate || data.type !== undefined) {
        if (!ALLOWED_TYPES.includes(data.type)) {
            errors.push('Transaction type must be Income or Expense');
        }
    }

    if (data.date !== undefined) {
        const date = new Date(data.date);
        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);

        if (Number.isNaN(date.getTime())) {
            errors.push('A valid transaction date is required');
        } else if (date > endOfToday) {
            errors.push('Transaction date cannot be in the future');
        }
    }

    if (
        data.description !== undefined &&
        (
            typeof data.description !== 'string' ||
            data.description.length > 1000
        )
    ) {
        errors.push('Description must be text with at most 1000 characters');
    }

    return errors;
};

const createTransaction = async (req, res, next) => {
    try {
        const {
            title,
            amount,
            date,
            category,
            type,
            description
        } = req.body;

        const errors = validateTransactionInput(req.body);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join('. ')
            });
        }

        const transaction = await Transaction.create({
            title: title.trim(),
            amount: Number(amount),
            date: date ? new Date(date) : new Date(),
            category: category.trim(),
            type,
            description: (description || '').trim(),
            createdBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: 'Transaction created successfully',
            transaction
        });
    } catch (error) {
        next(error);
    }
};

const getTransactions = async (req, res, next) => {
    try {
        const {
            search = '',
            type,
            category,
            startDate,
            endDate,
            page = 1,
            limit = 10,
            sortBy = 'date',
            order,
            sortOrder
        } = req.query;

        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

        const query = {};

        if (type) {
            if (!ALLOWED_TYPES.includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid transaction type filter'
                });
            }

            query.type = type;
        }

        if (category) {
            if (!ALLOWED_CATEGORIES.includes(category)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid transaction category filter'
                });
            }
            query.category = category;
        }

        if (search && String(search).trim()) {
            const escaped = escapeRegex(String(search).trim());
            query.$or = [
                { title: { $regex: escaped, $options: 'i' } },
                { description: { $regex: escaped, $options: 'i' } },
                { category: { $regex: escaped, $options: 'i' } }
            ];
        }

        if (startDate || endDate) {
            query.date = {};

            if (startDate) {
                const start = new Date(startDate);

                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid start date'
                    });
                }

                start.setHours(0, 0, 0, 0);
                query.date.$gte = start;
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
                query.date.$lte = end;
            }

            if (
                query.date.$gte &&
                query.date.$lte &&
                query.date.$gte > query.date.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Start date cannot be after end date'
                });
            }
        }

        const allowedSortFields = [
            'title',
            'amount',
            'date',
            'category',
            'type',
            'createdAt'
        ];

        const sortField = allowedSortFields.includes(sortBy)
            ? sortBy
            : 'date';

        const effectiveOrder = order || sortOrder || 'desc';
        const sortDirection = effectiveOrder === 'asc' ? 1 : -1;

        const [transactions, total] = await Promise.all([
            Transaction.find(query)
                .populate('createdBy', 'fullName username')
                .sort({ [sortField]: sortDirection })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize),
            Transaction.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            transactions,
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

const updateTransaction = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid transaction ID'
            });
        }

        const transaction = await Transaction.findById(req.params.id);

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found'
            });
        }

        if (isOlderThanAllowedWindow(transaction.date)) {
            return res.status(403).json({
                success: false,
                message: 'Transactions older than 30 days cannot be edited'
            });
        }

        const errors = validateTransactionInput(req.body, true);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join('. ')
            });
        }

        const allowedFields = [
            'title',
            'amount',
            'date',
            'category',
            'type',
            'description'
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                transaction[field] = field === 'amount'
                    ? Number(req.body[field])
                    : field === 'date'
                        ? new Date(req.body[field])
                        : typeof req.body[field] === 'string' &&
                          ['title', 'category', 'description'].includes(field)
                            ? req.body[field].trim()
                            : req.body[field];
            }
        }

        await transaction.save();

        return res.status(200).json({
            success: true,
            message: 'Transaction updated successfully',
            transaction
        });
    } catch (error) {
        next(error);
    }
};

const deleteTransaction = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid transaction ID'
            });
        }

        const transaction = await Transaction.findById(req.params.id);

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found'
            });
        }

        if (isOlderThanAllowedWindow(transaction.date)) {
            return res.status(403).json({
                success: false,
                message: 'Transactions older than 30 days cannot be deleted'
            });
        }

        await transaction.deleteOne();

        return res.status(200).json({
            success: true,
            message: 'Transaction deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

const getFinancialReport = async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;

        const match = {};

        if (startDate) {
            const start = new Date(startDate);

            if (Number.isNaN(start.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid start date'
                });
            }

            start.setHours(0, 0, 0, 0);
            match.date = { ...match.date, $gte: start };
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
            match.date = { ...match.date, $lte: end };
        }

        if (
            match.date?.$gte &&
            match.date?.$lte &&
            match.date.$gte > match.date.$lte
        ) {
            return res.status(400).json({
                success: false,
                message: 'Start date cannot be after end date'
            });
        }

        const [report, categoryBreakdown] = await Promise.all([
            Transaction.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$type',
                        total: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                }
            ]),
            Transaction.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: { category: '$category', type: '$type' },
                        total: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { total: -1 } }
            ])
        ]);

        const income = report.find(item => item._id === 'Income');
        const expense = report.find(item => item._id === 'Expense');

        const totalIncome = income?.total || 0;
        const totalExpenses = expense?.total || 0;

        return res.status(200).json({
            success: true,
            report: {
                startDate: startDate || null,
                endDate: endDate || null,
                totalIncome,
                totalExpenses,
                netBalance: totalIncome - totalExpenses,
                incomeTransactions: income?.count || 0,
                expenseTransactions: expense?.count || 0,
                totalTransactions: (income?.count || 0) + (expense?.count || 0),
                categoryBreakdown: categoryBreakdown.map(item => ({
                    category: item._id.category,
                    type: item._id.type,
                    total: item.total,
                    count: item.count
                }))
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createTransaction,
    getTransactions,
    updateTransaction,
    deleteTransaction,
    getFinancialReport
};
