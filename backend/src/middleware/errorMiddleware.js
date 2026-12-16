const { recordActivity, getRequestIp } = require('../utils/activityLogger');

const notFound = (req, res, next) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.originalUrl}`
    });
};

const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal server error';

    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors)
            .map(e => e.message)
            .join('. ');
    } else if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid resource identifier';
    } else if (err.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyPattern || {})[0] || 'Record';
        message = `${field} already exists`;
    }

    if (statusCode >= 500) {
        console.error(err.stack);
        recordActivity({
            userId: req.user?._id || null,
            action: 'ERROR',
            module: 'system',
            description: `Server error on ${req.method} ${(req.originalUrl || '').split('?')[0]}: ${message}`,
            method: req.method,
            endpoint: (req.originalUrl || '').split('?')[0],
            statusCode,
            ipAddress: getRequestIp(req),
            userAgent: req.get('user-agent') || ''
        });
        message = 'Internal server error';
    }

    res.status(statusCode).json({
        success: false,
        message
    });
};

module.exports = {
    notFound,
    errorHandler
};
