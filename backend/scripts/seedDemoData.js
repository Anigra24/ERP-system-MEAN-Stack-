require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Department = require('../src/models/Department');
const Project = require('../src/models/Project');
const Transaction = require('../src/models/Transaction');
const ActivityLog = require('../src/models/ActivityLog');

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'DemoPass@123';

const daysAgo = (days) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d;
};

const daysFromNow = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
};

const seedDemoData = async () => {
    try {
        await connectDB();

        let admin = await User.findOne({ role: 'Admin', isActive: true });
        if (!admin) {
            if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
                throw new Error('No Admin account found. Run "npm run seed:admin" first.');
            }
            const hashedAdminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
            admin = await User.create({
                username: process.env.ADMIN_USERNAME.trim().toLowerCase(),
                email: process.env.ADMIN_EMAIL.trim().toLowerCase(),
                password: hashedAdminPassword,
                fullName: 'ERP Administrator',
                role: 'Admin'
            });
            console.log('Created initial Admin account.');
        }

        // Departments
        const departmentSpecs = [
            {
                name: 'Engineering',
                description: 'Software development, cloud infrastructure, and platform architecture.'
            },
            {
                name: 'Finance & Operations',
                description: 'Corporate accounting, budgeting, procurement, and vendor billing.'
            },
            {
                name: 'Human Resources',
                description: 'Talent acquisition, onboarding, employee relations, and payroll coordination.'
            },
            {
                name: 'Marketing & Sales',
                description: 'Brand campaigns, customer acquisition, and enterprise account management.'
            },
            {
                name: 'Product Design',
                description: 'UX research, interface systems, prototyping, and accessibility standards.'
            },
            {
                name: 'Customer Success',
                description: 'Client onboarding, technical support, renewals, and account health.'
            }
        ];

        const deptMap = {};
        for (const spec of departmentSpecs) {
            let dept = await Department.findOne({
                name: { $regex: `^${spec.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
            });
            if (!dept) {
                dept = await Department.create({
                    name: spec.name,
                    description: spec.description,
                    isActive: true,
                    createdBy: admin._id
                });
                console.log(`Created department: ${dept.name}`);
            }
            deptMap[spec.name] = dept;
        }

        // Managers and employees
        const hashedDemoPassword = await bcrypt.hash(DEMO_PASSWORD, 12);
        const userSpecs = [
            // Managers (4)
            {
                username: 'mgr_eng',
                email: 'mgr.eng@erp-demo.local',
                fullName: 'Siddharth Mehta',
                role: 'Manager',
                department: deptMap['Engineering']._id
            },
            {
                username: 'mgr_fin',
                email: 'mgr.fin@erp-demo.local',
                fullName: 'Meera Nair',
                role: 'Manager',
                department: deptMap['Finance & Operations']._id
            },
            {
                username: 'mgr_mkt',
                email: 'mgr.mkt@erp-demo.local',
                fullName: 'Rakesh Verma',
                role: 'Manager',
                department: deptMap['Marketing & Sales']._id
            },
            {
                username: 'mgr_design',
                email: 'mgr.design@erp-demo.local',
                fullName: 'Nandini Rao',
                role: 'Manager',
                department: deptMap['Product Design']._id
            },
            // Engineering Users (6)
            {
                username: 'dev_aarav',
                email: 'aarav.sharma@erp-demo.local',
                fullName: 'Aarav Sharma',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            {
                username: 'dev_priya',
                email: 'priya.iyer@erp-demo.local',
                fullName: 'Priya Iyer',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            {
                username: 'dev_rohan',
                email: 'rohan.kulkarni@erp-demo.local',
                fullName: 'Rohan Kulkarni',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            {
                username: 'dev_kavya',
                email: 'kavya.menon@erp-demo.local',
                fullName: 'Kavya Menon',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            {
                username: 'dev_nikhil',
                email: 'nikhil.bansal@erp-demo.local',
                fullName: 'Nikhil Bansal',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            {
                username: 'dev_diya',
                email: 'diya.chatterjee@erp-demo.local',
                fullName: 'Diya Chatterjee',
                role: 'User',
                department: deptMap['Engineering']._id
            },
            // Finance & Operations Users (3)
            {
                username: 'fin_neha',
                email: 'neha.kapoor@erp-demo.local',
                fullName: 'Neha Kapoor',
                role: 'User',
                department: deptMap['Finance & Operations']._id
            },
            {
                username: 'fin_sanjay',
                email: 'sanjay.gupta@erp-demo.local',
                fullName: 'Sanjay Gupta',
                role: 'User',
                department: deptMap['Finance & Operations']._id
            },
            {
                username: 'fin_ritika',
                email: 'ritika.jain@erp-demo.local',
                fullName: 'Ritika Jain',
                role: 'User',
                department: deptMap['Finance & Operations']._id
            },
            // Human Resources Users (2)
            {
                username: 'hr_kabir',
                email: 'kabir.joshi@erp-demo.local',
                fullName: 'Kabir Joshi',
                role: 'User',
                department: deptMap['Human Resources']._id
            },
            {
                username: 'hr_isha',
                email: 'isha.malhotra@erp-demo.local',
                fullName: 'Isha Malhotra',
                role: 'User',
                department: deptMap['Human Resources']._id
            },
            // Marketing & Sales Users (3)
            {
                username: 'mkt_ananya',
                email: 'ananya.bose@erp-demo.local',
                fullName: 'Ananya Bose',
                role: 'User',
                department: deptMap['Marketing & Sales']._id
            },
            {
                username: 'mkt_vikram',
                email: 'vikram.singh@erp-demo.local',
                fullName: 'Vikram Singh',
                role: 'User',
                department: deptMap['Marketing & Sales']._id
            },
            {
                username: 'mkt_rahul',
                email: 'rahul.desai@erp-demo.local',
                fullName: 'Rahul Desai',
                role: 'User',
                department: deptMap['Marketing & Sales']._id
            },
            // Product Design Users (2)
            {
                username: 'des_tara',
                email: 'tara.khanna@erp-demo.local',
                fullName: 'Tara Khanna',
                role: 'User',
                department: deptMap['Product Design']._id
            },
            {
                username: 'des_arjun',
                email: 'arjun.patel@erp-demo.local',
                fullName: 'Arjun Patel',
                role: 'User',
                department: deptMap['Product Design']._id
            },
            // Customer Success Users (2)
            {
                username: 'cs_maya',
                email: 'maya.saxena@erp-demo.local',
                fullName: 'Maya Saxena',
                role: 'User',
                department: deptMap['Customer Success']._id
            },
            {
                username: 'cs_om',
                email: 'om.trivedi@erp-demo.local',
                fullName: 'Om Trivedi',
                role: 'User',
                department: deptMap['Customer Success']._id
            }
        ];

        const userMap = {};
        for (const spec of userSpecs) {
            let user = await User.findOne({ username: spec.username });
            if (!user) {
                user = await User.create({
                    ...spec,
                    password: hashedDemoPassword,
                    isActive: true
                });
                console.log(`Created ${spec.role}: ${spec.username}`);
            }
            userMap[spec.username] = user;
        }

        // Projects
        const projectSpecs = [
            {
                title: 'Customer Portal v2',
                description: 'Rebuild client self-service portal using Angular 19 and role-based APIs.',
                department: deptMap['Engineering']._id,
                assignedEmployees: [userMap['dev_aarav']._id, userMap['dev_priya']._id],
                deadline: daysFromNow(21),
                status: 'Active',
                progress: 65,
                createdBy: userMap['mgr_eng']._id
            },
            {
                title: 'API Gateway Migration',
                description: 'Consolidate internal microservices behind JWT authentication and rate limiting.',
                department: deptMap['Engineering']._id,
                assignedEmployees: [userMap['dev_priya']._id, userMap['dev_rohan']._id],
                deadline: daysFromNow(35),
                status: 'Planning',
                progress: 15,
                createdBy: userMap['mgr_eng']._id
            },
            {
                title: 'Legacy Billing Cleanup',
                description: 'Archive deprecated invoicing scripts and reconcile historical logs.',
                department: deptMap['Engineering']._id,
                assignedEmployees: [userMap['dev_aarav']._id],
                deadline: daysFromNow(10),
                status: 'On Hold',
                progress: 40,
                createdBy: admin._id
            },
            {
                title: 'Zero-Downtime CI/CD Pipeline',
                description: 'Automate integration testing, container builds, and staged rollouts.',
                department: deptMap['Engineering']._id,
                assignedEmployees: [userMap['dev_kavya']._id, userMap['dev_nikhil']._id],
                deadline: daysFromNow(45),
                status: 'Active',
                progress: 50,
                createdBy: userMap['mgr_eng']._id
            },
            {
                title: 'Mobile Telemetry SDK',
                description: 'Lightweight error and performance telemetry library for mobile clients.',
                department: deptMap['Engineering']._id,
                assignedEmployees: [userMap['dev_diya']._id],
                deadline: daysFromNow(60),
                status: 'Completed',
                progress: 100,
                createdBy: userMap['mgr_eng']._id
            },
            {
                title: 'Q4 Audit Automation',
                description: 'Automated ledger reconciliation and monthly expense categorization.',
                department: deptMap['Finance & Operations']._id,
                assignedEmployees: [userMap['fin_neha']._id, userMap['fin_sanjay']._id],
                deadline: daysFromNow(18),
                status: 'Active',
                progress: 55,
                createdBy: userMap['mgr_fin']._id
            },
            {
                title: 'Vendor Procurement Portal',
                description: 'Standardize purchase orders, vendor approvals, and GST invoice matching.',
                department: deptMap['Finance & Operations']._id,
                assignedEmployees: [userMap['fin_ritika']._id],
                deadline: daysFromNow(32),
                status: 'Planning',
                progress: 20,
                createdBy: userMap['mgr_fin']._id
            },
            {
                title: 'Employee Onboarding Playbook',
                description: 'Standardize IT provisioning and HR orientation checklist.',
                department: deptMap['Human Resources']._id,
                assignedEmployees: [userMap['hr_kabir']._id],
                deadline: daysFromNow(14),
                status: 'Completed',
                progress: 100,
                createdBy: admin._id
            },
            {
                title: 'Annual Engagement Survey',
                description: 'Company-wide workplace satisfaction survey and retention analytics.',
                department: deptMap['Human Resources']._id,
                assignedEmployees: [userMap['hr_kabir']._id, userMap['hr_isha']._id],
                deadline: daysFromNow(27),
                status: 'Active',
                progress: 45,
                createdBy: admin._id
            },
            {
                title: 'Enterprise Launch Campaign',
                description: 'Product launch webinars, partner outreach, and landing page conversion tracking.',
                department: deptMap['Marketing & Sales']._id,
                assignedEmployees: [userMap['mkt_ananya']._id, userMap['mkt_vikram']._id],
                deadline: daysFromNow(28),
                status: 'Active',
                progress: 70,
                createdBy: userMap['mgr_mkt']._id
            },
            {
                title: 'Partner Referral Program',
                description: 'Co-marketing collateral and channel partner commission structure.',
                department: deptMap['Marketing & Sales']._id,
                assignedEmployees: [userMap['mkt_rahul']._id],
                deadline: daysFromNow(40),
                status: 'Cancelled',
                progress: 10,
                createdBy: userMap['mgr_mkt']._id
            },
            {
                title: 'ERP Design System 2.0',
                description: 'Unified accessible UI tokens, tables, and form components across modules.',
                department: deptMap['Product Design']._id,
                assignedEmployees: [userMap['des_tara']._id, userMap['des_arjun']._id],
                deadline: daysFromNow(24),
                status: 'Active',
                progress: 80,
                createdBy: userMap['mgr_design']._id
            },
            {
                title: 'Accessibility WCAG Audit',
                description: 'Keyboard navigation, contrast verification, and ARIA landmark fixes.',
                department: deptMap['Product Design']._id,
                assignedEmployees: [userMap['des_tara']._id],
                deadline: daysFromNow(42),
                status: 'Planning',
                progress: 10,
                createdBy: userMap['mgr_design']._id
            },
            {
                title: 'Enterprise SLA Helpdesk',
                description: 'Tiered response workflows and automated escalation alerts for priority clients.',
                department: deptMap['Customer Success']._id,
                assignedEmployees: [userMap['cs_maya']._id, userMap['cs_om']._id],
                deadline: daysFromNow(19),
                status: 'Active',
                progress: 60,
                createdBy: admin._id
            }
        ];

        for (const spec of projectSpecs) {
            const existing = await Project.findOne({ title: spec.title });
            if (!existing) {
                await Project.create({ ...spec, isActive: true });
                console.log(`Created project: ${spec.title}`);
            }
        }

        // Financial transactions (mix of recent and >30 days old)
        const transactionSpecs = [
            {
                title: 'Enterprise SaaS Retainer — Q4',
                amount: 425000,
                date: daysAgo(2),
                category: 'Sales',
                type: 'Income',
                description: 'Annual platform subscription milestone payment.'
            },
            {
                title: 'Cloud Infrastructure Hosting',
                amount: 48500,
                date: daysAgo(4),
                category: 'Utilities',
                type: 'Expense',
                description: 'Production database and application server hosting charges.'
            },
            {
                title: 'Annual Support Renewal — Northstar Corp',
                amount: 215000,
                date: daysAgo(5),
                category: 'Sales',
                type: 'Income',
                description: 'Enterprise SLA support renewal for 12 months.'
            },
            {
                title: 'Engineering Workstations',
                amount: 135000,
                date: daysAgo(7),
                category: 'Equipment',
                type: 'Expense',
                description: 'Laptops and monitors for newly onboarded engineers.'
            },
            {
                title: 'UX Design Tooling Licenses',
                amount: 28000,
                date: daysAgo(9),
                category: 'Other',
                type: 'Expense',
                description: 'Annual prototyping and design collaboration seats.'
            },
            {
                title: 'Consulting Implementation Fee',
                amount: 190000,
                date: daysAgo(11),
                category: 'Sales',
                type: 'Income',
                description: 'Custom ERP integration milestone invoice.'
            },
            {
                title: 'Treasury Bond Interest Payout',
                amount: 42000,
                date: daysAgo(12),
                category: 'Investment',
                type: 'Income',
                description: 'Monthly corporate reserve interest credit.'
            },
            {
                title: 'Monthly Payroll Disbursement',
                amount: 310000,
                date: daysAgo(14),
                category: 'Salary',
                type: 'Expense',
                description: 'Staff salaries across Engineering, Finance, HR, Design, and Marketing.'
            },
            {
                title: 'Partner Enablement Workshop Revenue',
                amount: 95000,
                date: daysAgo(15),
                category: 'Sales',
                type: 'Income',
                description: 'Paid enterprise training and certification cohort.'
            },
            {
                title: 'Digital Ad Campaign Spend',
                amount: 36000,
                date: daysAgo(18),
                category: 'Marketing',
                type: 'Expense',
                description: 'LinkedIn and search lead-generation campaigns.'
            },
            {
                title: 'Fiber Internet & Telecom Lease',
                amount: 14500,
                date: daysAgo(20),
                category: 'Utilities',
                type: 'Expense',
                description: 'Dedicated office leased line and VoIP trunks.'
            },
            {
                title: 'Client Onsite Workshop Travel',
                amount: 22400,
                date: daysAgo(22),
                category: 'Travel',
                type: 'Expense',
                description: 'Airfare and accommodation for client discovery sprint.'
            },
            {
                title: 'Office Supplies & Pantry',
                amount: 9800,
                date: daysAgo(25),
                category: 'Office',
                type: 'Expense',
                description: 'Monthly office stationery and workspace supplies.'
            },
            {
                title: 'Server Room UPS Battery Servicing',
                amount: 16200,
                date: daysAgo(27),
                category: 'Maintenance',
                type: 'Expense',
                description: 'Preventive maintenance for backup power units.'
            },
            {
                title: 'Mid-Market Platform License — Apex Ltd',
                amount: 165000,
                date: daysAgo(29),
                category: 'Sales',
                type: 'Income',
                description: 'New customer annual license onboarding.'
            },
            // Older than 30 days (locked by 30-day audit rule)
            {
                title: 'Seed Venture Interest Dividend',
                amount: 75000,
                date: daysAgo(35),
                category: 'Investment',
                type: 'Income',
                description: 'Historical treasury yield (>30 days old, locked from edit/delete).'
            },
            {
                title: 'Previous Month Payroll Settlement',
                amount: 295000,
                date: daysAgo(38),
                category: 'Salary',
                type: 'Expense',
                description: 'Historical payroll run (>30 days old, locked from edit/delete).'
            },
            {
                title: 'HVAC & Facility Maintenance',
                amount: 18500,
                date: daysAgo(42),
                category: 'Maintenance',
                type: 'Expense',
                description: 'Quarterly office maintenance (>30 days old, locked from edit/delete).'
            },
            {
                title: 'Enterprise Migration Retainer — Vega',
                amount: 280000,
                date: daysAgo(45),
                category: 'Sales',
                type: 'Income',
                description: 'Legacy data migration engagement (>30 days old).'
            },
            {
                title: 'Trade Expo Booth & Sponsorship',
                amount: 64000,
                date: daysAgo(49),
                category: 'Marketing',
                type: 'Expense',
                description: 'B2B software summit exhibition booth (>30 days old).'
            },
            {
                title: 'Conference Room AV Upgrade',
                amount: 52000,
                date: daysAgo(53),
                category: 'Equipment',
                type: 'Expense',
                description: 'Video conferencing display and microphone array (>30 days old).'
            },
            {
                title: 'Regional Sales Roadshow Travel',
                amount: 31500,
                date: daysAgo(58),
                category: 'Travel',
                type: 'Expense',
                description: 'Multi-city client executive briefings (>30 days old).'
            },
            {
                title: 'Q3 Enterprise Expansion — Orion Inc',
                amount: 340000,
                date: daysAgo(64),
                category: 'Sales',
                type: 'Income',
                description: 'Additional 150-seat expansion contract (>30 days old).'
            },
            {
                title: 'Legal & Compliance Filing Fee',
                amount: 24000,
                date: daysAgo(70),
                category: 'Other',
                type: 'Expense',
                description: 'Annual statutory audit and compliance filing (>30 days old).'
            }
        ];

        for (const spec of transactionSpecs) {
            const existing = await Transaction.findOne({ title: spec.title });
            if (!existing) {
                await Transaction.create({ ...spec, createdBy: admin._id });
                console.log(`Created transaction: ${spec.title}`);
            }
        }

        // Seed initial activity logs on a fresh database
        const existingLogCount = await ActivityLog.countDocuments();
        if (existingLogCount < 10) {
            await ActivityLog.insertMany([
                {
                    user: admin._id,
                    action: 'CREATE',
                    module: 'departments',
                    description: 'Initialized 6 organization departments',
                    method: 'POST',
                    endpoint: '/api/departments',
                    statusCode: 201
                },
                {
                    user: admin._id,
                    action: 'CREATE',
                    module: 'users',
                    description: 'Provisioned managers and staff accounts across departments',
                    method: 'POST',
                    endpoint: '/api/auth/users',
                    statusCode: 201
                },
                {
                    user: userMap['mgr_eng']._id,
                    action: 'CREATE',
                    module: 'projects',
                    description: 'Created Engineering sprint projects and assigned developers',
                    method: 'POST',
                    endpoint: '/api/projects',
                    statusCode: 201
                },
                {
                    user: userMap['mgr_fin']._id,
                    action: 'UPDATE',
                    module: 'projects',
                    description: 'Updated Q4 Audit Automation assignments',
                    method: 'PUT',
                    endpoint: '/api/projects',
                    statusCode: 200
                },
                {
                    user: userMap['dev_aarav']._id,
                    action: 'UPDATE',
                    module: 'projects',
                    description: 'Updated progress on Customer Portal v2 to 65%',
                    method: 'PATCH',
                    endpoint: '/api/projects/progress',
                    statusCode: 200
                },
                {
                    user: admin._id,
                    action: 'CREATE',
                    module: 'finance',
                    description: 'Recorded income and expense ledger transactions',
                    method: 'POST',
                    endpoint: '/api/finance',
                    statusCode: 201
                }
            ]);
            console.log('Seeded initial activity log entries.');
        }

        const [deptCount, userCount, projCount, txCount] = await Promise.all([
            Department.countDocuments(),
            User.countDocuments(),
            Project.countDocuments(),
            Transaction.countDocuments()
        ]);

        console.log('\nDemo seed complete!');
        console.log(`Totals in DB -> Departments: ${deptCount}, Users: ${userCount}, Projects: ${projCount}, Transactions: ${txCount}`);
        console.log(`Demo password for seeded Manager/User accounts: ${DEMO_PASSWORD}`);
    } catch (error) {
        console.error('Demo seeding failed:', error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.connection.close();
    }
};

seedDemoData();
