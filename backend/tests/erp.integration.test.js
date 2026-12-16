require('dotenv').config();

const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Department = require('../src/models/Department');
const Project = require('../src/models/Project');
const Transaction = require('../src/models/Transaction');
const ActivityLog = require('../src/models/ActivityLog');

const run = async () => {
    const suffix = Date.now();
    const createdIds = {
        departments: [],
        users: [],
        projects: [],
        transactions: []
    };

    await connectDB();
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const request = async (path, { method = 'GET', token, body } = {}) => {
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        if (body !== undefined) headers['Content-Type'] = 'application/json';

        const res = await fetch(`${baseUrl}${path}`, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
        const data = await res.json();
        return { status: res.status, data };
    };

    try {
        console.log('1. Testing Health & Auth...');
        const health = await request('/health');
        assert.equal(health.status, 200);
        assert.equal(health.data.database, 'connected');

        const badLogin = await request('/auth/login', {
            method: 'POST',
            body: { username: process.env.ADMIN_USERNAME, password: 'WrongPassword123' }
        });
        assert.equal(badLogin.status, 401);

        const noAuth = await request('/users');
        assert.equal(noAuth.status, 401);

        const badToken = await request('/users', { token: 'invalid.jwt.token' });
        assert.equal(badToken.status, 401);

        const adminLogin = await request('/auth/login', {
            method: 'POST',
            body: {
                username: process.env.ADMIN_USERNAME,
                password: process.env.ADMIN_PASSWORD
            }
        });
        assert.equal(adminLogin.status, 200);
        assert.ok(adminLogin.data.token);
        const adminToken = adminLogin.data.token;
        const adminId = adminLogin.data.user._id;

        console.log('2. Testing Department CRUD & Business Rules...');
        const deptA = await request('/departments', {
            method: 'POST',
            token: adminToken,
            body: { name: `TestEng_${suffix}`, description: 'Engineering QA' }
        });
        assert.equal(deptA.status, 201);
        const deptAId = deptA.data.department._id;
        createdIds.departments.push(deptAId);

        const deptB = await request('/departments', {
            method: 'POST',
            token: adminToken,
            body: { name: `TestHR_${suffix}`, description: 'HR QA' }
        });
        assert.equal(deptB.status, 201);
        const deptBId = deptB.data.department._id;
        createdIds.departments.push(deptBId);

        const dupDept = await request('/departments', {
            method: 'POST',
            token: adminToken,
            body: { name: `testeng_${suffix}` }
        });
        assert.equal(dupDept.status, 409);

        const listDepts = await request(`/departments?search=TestEng_${suffix}&sortBy=name&order=asc`, {
            token: adminToken
        });
        assert.equal(listDepts.status, 200);
        assert.equal(listDepts.data.departments.length, 1);

        console.log('3. Testing User CRUD, Roles & Profile Rules...');
        const mgrRes = await request('/auth/users', {
            method: 'POST',
            token: adminToken,
            body: {
                username: `mgr_${suffix}`,
                email: `mgr_${suffix}@example.com`,
                password: 'Password123!',
                fullName: 'QA Manager',
                role: 'Manager',
                department: deptAId
            }
        });
        assert.equal(mgrRes.status, 201);
        assert.equal(mgrRes.data.user.password, undefined);
        const mgrId = mgrRes.data.user._id;
        createdIds.users.push(mgrId);

        const u1Res = await request('/auth/users', {
            method: 'POST',
            token: adminToken,
            body: {
                username: `user1_${suffix}`,
                email: `user1_${suffix}@example.com`,
                password: 'Password123!',
                fullName: 'QA User One',
                role: 'User',
                department: deptAId
            }
        });
        assert.equal(u1Res.status, 201);
        const user1Id = u1Res.data.user._id;
        createdIds.users.push(user1Id);

        const u2Res = await request('/auth/users', {
            method: 'POST',
            token: adminToken,
            body: {
                username: `user2_${suffix}`,
                email: `user2_${suffix}@example.com`,
                password: 'Password123!',
                fullName: 'QA User Two',
                role: 'User',
                department: deptBId
            }
        });
        assert.equal(u2Res.status, 201);
        const user2Id = u2Res.data.user._id;
        createdIds.users.push(user2Id);

        const dupUser = await request('/auth/users', {
            method: 'POST',
            token: adminToken,
            body: {
                username: `user1_${suffix}`,
                email: `other_${suffix}@example.com`,
                password: 'Password123!',
                fullName: 'Dup',
                role: 'User',
                department: deptAId
            }
        });
        assert.equal(dupUser.status, 409);

        const selfDemote = await request(`/users/${adminId}`, {
            method: 'PUT',
            token: adminToken,
            body: { role: 'User' }
        });
        assert.equal(selfDemote.status, 400);

        const mgrLogin = await request('/auth/login', {
            method: 'POST',
            body: { username: `mgr_${suffix}`, password: 'Password123!' }
        });
        assert.equal(mgrLogin.status, 200);
        const mgrToken = mgrLogin.data.token;

        const u1Login = await request('/auth/login', {
            method: 'POST',
            body: { username: `user1_${suffix}`, password: 'Password123!' }
        });
        assert.equal(u1Login.status, 200);
        const user1Token = u1Login.data.token;

        const u2Login = await request('/auth/login', {
            method: 'POST',
            body: { username: `user2_${suffix}`, password: 'Password123!' }
        });
        assert.equal(u2Login.status, 200);
        const user2Token = u2Login.data.token;

        // Role enforcement
        assert.equal((await request('/users', { token: mgrToken })).status, 403);
        assert.equal((await request('/departments', { token: mgrToken })).status, 403);
        assert.equal((await request('/finance', { token: mgrToken })).status, 403);
        assert.equal((await request('/activity', { token: mgrToken })).status, 403);

        // User self profile & forbidden role elevation
        const selfUpdate = await request(`/users/${user1Id}`, {
            method: 'PUT',
            token: user1Token,
            body: { fullName: 'QA User One Updated' }
        });
        assert.equal(selfUpdate.status, 200);

        const selfEscalate = await request(`/users/${user1Id}`, {
            method: 'PUT',
            token: user1Token,
            body: { role: 'Admin' }
        });
        assert.equal(selfEscalate.status, 403);

        // Password change requires current password
        const badPwd = await request('/auth/change-password', {
            method: 'PATCH',
            token: user1Token,
            body: { currentPassword: 'WrongPassword', newPassword: 'NewPassword123!' }
        });
        assert.equal(badPwd.status, 400);

        const goodPwd = await request('/auth/change-password', {
            method: 'PATCH',
            token: user1Token,
            body: { currentPassword: 'Password123!', newPassword: 'NewPassword123!' }
        });
        assert.equal(goodPwd.status, 200);

        console.log('4. Testing Project CRUD, Workload & Restrictions...');
        const futureDate1 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
        const futureDate2 = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);

        const crossDeptProj = await request('/projects', {
            method: 'POST',
            token: mgrToken,
            body: {
                title: `CrossDept_${suffix}`,
                department: deptBId,
                deadline: futureDate1
            }
        });
        assert.equal(crossDeptProj.status, 403);

        const crossDeptEmp = await request('/projects', {
            method: 'POST',
            token: mgrToken,
            body: {
                title: `BadEmp_${suffix}`,
                department: deptAId,
                deadline: futureDate1,
                assignedEmployees: [user2Id]
            }
        });
        assert.equal(crossDeptEmp.status, 400);

        // Create 3 active projects with user1 (max workload = 3)
        for (let i = 1; i <= 3; i++) {
            const p = await request('/projects', {
                method: 'POST',
                token: mgrToken,
                body: {
                    title: `Proj${i}_${suffix}`,
                    department: deptAId,
                    deadline: i <= 2 ? futureDate1 : futureDate2,
                    assignedEmployees: [user1Id],
                    status: 'Active'
                }
            });
            assert.equal(p.status, 201);
            createdIds.projects.push(p.data.project._id);
        }

        // 4th project assigning user1 should fail workload validation
        const overloadProj = await request('/projects', {
            method: 'POST',
            token: mgrToken,
            body: {
                title: `Proj4_${suffix}`,
                department: deptAId,
                deadline: futureDate2,
                assignedEmployees: [user1Id],
                status: 'Active'
            }
        });
        assert.equal(overloadProj.status, 400);

        // Cannot delete active project with assigned employees
        const delActiveProj = await request(`/projects/${createdIds.projects[0]}`, {
            method: 'DELETE',
            token: mgrToken
        });
        assert.equal(delActiveProj.status, 400);

        // Cannot delete user assigned to active project
        const delAssignedUser = await request(`/users/${user1Id}`, {
            method: 'DELETE',
            token: adminToken
        });
        assert.equal(delAssignedUser.status, 400);

        // Cannot delete department with active projects/users
        const delActiveDept = await request(`/departments/${deptAId}`, {
            method: 'DELETE',
            token: adminToken
        });
        assert.equal(delActiveDept.status, 400);

        // Progress update permissions
        const u1Progress = await request(`/projects/${createdIds.projects[0]}/progress`, {
            method: 'PATCH',
            token: user1Token,
            body: { progress: 65 }
        });
        assert.equal(u1Progress.status, 200);
        assert.equal(u1Progress.data.project.progress, 65);

        const u1Tamper = await request(`/projects/${createdIds.projects[0]}/progress`, {
            method: 'PATCH',
            token: user1Token,
            body: { progress: 70, title: 'Hacked Title' }
        });
        assert.equal(u1Tamper.status, 403);

        const u2Progress = await request(`/projects/${createdIds.projects[0]}/progress`, {
            method: 'PATCH',
            token: user2Token,
            body: { progress: 50 }
        });
        assert.equal(u2Progress.status, 403);

        console.log('5. Testing Finance CRUD, 30-Day Lock & Reports...');
        const badAmount = await request('/finance', {
            method: 'POST',
            token: adminToken,
            body: { title: 'Bad', amount: 0, type: 'Income', category: 'Sales' }
        });
        assert.equal(badAmount.status, 400);

        const todayStr = new Date().toISOString().slice(0, 10);
        const inc = await request('/finance', {
            method: 'POST',
            token: adminToken,
            body: {
                title: `Income_${suffix}`,
                amount: 5000,
                type: 'Income',
                category: 'Sales',
                date: todayStr
            }
        });
        assert.equal(inc.status, 201);
        createdIds.transactions.push(inc.data.transaction._id);

        const exp = await request('/finance', {
            method: 'POST',
            token: adminToken,
            body: {
                title: `Expense_${suffix}`,
                amount: 1200,
                type: 'Expense',
                category: 'Office',
                date: todayStr
            }
        });
        assert.equal(exp.status, 201);
        createdIds.transactions.push(exp.data.transaction._id);

        // 30-day old transaction
        const oldDate = new Date(Date.now() - 35 * 86400000).toISOString().slice(0, 10);
        const oldTx = await request('/finance', {
            method: 'POST',
            token: adminToken,
            body: {
                title: `OldTx_${suffix}`,
                amount: 300,
                type: 'Expense',
                category: 'Utilities',
                date: oldDate
            }
        });
        assert.equal(oldTx.status, 201);
        const oldTxId = oldTx.data.transaction._id;
        createdIds.transactions.push(oldTxId);

        const editOld = await request(`/finance/${oldTxId}`, {
            method: 'PUT',
            token: adminToken,
            body: { amount: 999 }
        });
        assert.equal(editOld.status, 403);

        const delOld = await request(`/finance/${oldTxId}`, {
            method: 'DELETE',
            token: adminToken
        });
        assert.equal(delOld.status, 403);

        const badReportRange = await request('/finance/report?startDate=2026-12-20&endDate=2026-12-01', {
            token: adminToken
        });
        assert.equal(badReportRange.status, 400);

        const report = await request(`/finance/report?startDate=${todayStr}&endDate=${todayStr}`, {
            token: adminToken
        });
        assert.equal(report.status, 200);
        assert.ok(report.data.report.totalIncome >= 5000);
        assert.ok(report.data.report.totalExpenses >= 1200);
        assert.equal(
            report.data.report.netBalance,
            report.data.report.totalIncome - report.data.report.totalExpenses
        );

        console.log('6. Testing Dashboards, Logout & Activity Logs...');
        const adminDash = await request('/dashboard', { token: adminToken });
        assert.equal(adminDash.status, 200);
        assert.ok(adminDash.data.dashboard.statistics);
        assert.ok(Array.isArray(adminDash.data.dashboard.recentActivity));

        const mgrDash = await request('/dashboard', { token: mgrToken });
        assert.equal(mgrDash.status, 200);
        assert.equal(mgrDash.data.dashboard.employees.length, 1);
        assert.equal(mgrDash.data.dashboard.employees[0].activeProjectCount, 3);

        const userDash = await request('/dashboard', { token: user1Token });
        assert.equal(userDash.status, 200);
        assert.equal(userDash.data.dashboard.projects.length, 3);

        const logoutRes = await request('/auth/logout', { method: 'POST', token: user1Token });
        assert.equal(logoutRes.status, 200);

        const activityRes = await request('/activity?limit=20', { token: adminToken });
        assert.equal(activityRes.status, 200);
        assert.ok(activityRes.data.logs.length > 0);
        const serializedLogs = JSON.stringify(activityRes.data.logs);
        assert.ok(!serializedLogs.includes('Password123!'));
        assert.ok(!serializedLogs.includes('NewPassword123!'));

        console.log('ALL INTEGRATION & BUSINESS RULE TESTS PASSED!');
    } finally {
        console.log('Cleaning up synthetic test records...');
        await Project.deleteMany({ _id: { $in: createdIds.projects } });
        await Transaction.deleteMany({ _id: { $in: createdIds.transactions } });
        await ActivityLog.deleteMany({ user: { $in: createdIds.users } });
        await User.deleteMany({ _id: { $in: createdIds.users } });
        await Department.deleteMany({ _id: { $in: createdIds.departments } });
        server.close();
        await mongoose.connection.close();
    }
};

run().catch((err) => {
    console.error('Integration test failed:', err);
    process.exit(1);
});
