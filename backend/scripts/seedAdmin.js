
require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');

const seedAdmin = async () => {
    try {
        if (
            !process.env.ADMIN_USERNAME ||
            !process.env.ADMIN_EMAIL ||
            !process.env.ADMIN_PASSWORD
        ) {
            throw new Error('Admin environment variables are required');
        }

        await connectDB();

        const existingAdmin = await User.findOne({
            role: 'Admin'
        });

        if (existingAdmin) {
            console.log('An Admin account already exists.');
            return;
        }

        const hashedPassword = await bcrypt.hash(
            process.env.ADMIN_PASSWORD,
            12
        );

        await User.create({
            username: process.env.ADMIN_USERNAME,
            email: process.env.ADMIN_EMAIL,
            password: hashedPassword,
            fullName: 'ERP Administrator',
            role: 'Admin'
        });

        console.log('Initial Admin account created successfully.');

    } catch (error) {
        console.error('Admin seeding failed:', error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.connection.close();
    }
};

seedAdmin();
