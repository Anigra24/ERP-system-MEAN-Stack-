const { recordActivity, getRequestIp } = require('../utils/activityLogger');

const SKIPPED_AUTH_PATHS = [
    '/api/auth/login',
    '/api/auth/logout',
    '/api/auth/change-password'
];

const logActivity = (req, res, next) => {
    const method = req.method.toUpperCase();

    const actionByMethod = {
        POST: 'CREATE',
        PUT: 'UPDATE',
        PATCH: 'UPDATE',
        DELETE: 'DELETE'
    };

    const action = actionByMethod[method];

    if (!action) {
        return next();
    }

    const requestPath = (req.originalUrl || '').split('?')[0];
    if (SKIPPED_AUTH_PATHS.includes(requestPath)) {
        return next();
    }

    res.on('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 400) {
            return;
        }

        const pathParts = (req.baseUrl || '').split('/').filter(Boolean);
        let moduleName = pathParts[1] || pathParts[0] || 'system';
        if (moduleName === 'auth' && requestPath.startsWith('/api/auth/users')) {
            moduleName = 'users';
        }

        recordActivity({
            userId: req.user?._id || null,
            action,
            module: moduleName,
            description: `${action} operation on ${requestPath}`,
            method,
            endpoint: requestPath,
            statusCode: res.statusCode,
            ipAddress: getRequestIp(req),
            userAgent: req.get('user-agent') || ''
        });
    });

    next();
};

module.exports = { logActivity };
