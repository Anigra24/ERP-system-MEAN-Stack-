
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        minlength: 3,
        maxlength: 30
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: true,
        minlength: 8,
        select: false
    },

    fullName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    role: {
        type: String,
        enum: ['Admin', 'Manager', 'User'],
        default: 'User',
        required: true
    },

    department: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Department',
        default: null
    },

    isActive: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);
