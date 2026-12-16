const ActivityLog = require('../models/ActivityLog');

const recordActivity = async ({
    userId = null,
    action,
    module,
    description = '',
    method = '',
    endpoint = '',
    statusCode = null,
    ipAddress = '',
    userAgent = ''
}) => {
    try {
        if (!action || !module) {
            return;
        }

        await ActivityLog.create({
            user: userId,
            action,
            module,
            description,
            method,
            endpoint,
            statusCode,
            ipAddress,
            userAgent
        });
    } catch (error) {
        console.error('Activity logging failed:', error.message);
    }
};

const getRequestIp = (req) => {
    return req.ip || req.socket?.remoteAddress || '';
};

module.exports = {
    recordActivity,
    getRequestIp
};
