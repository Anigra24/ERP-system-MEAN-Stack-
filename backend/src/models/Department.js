const mongoose = require('mongoose');
const departmentSchema = new mongoose.Schema({
    name:{
        type: String,
        required: true,
        unique: true,
        trim: true,
        maxlength: 100
    },
    description:{
        type:String,
        trim: true,
        maxlength: 500,
        default: ''
    },
    isActive:{
        type:Boolean,
        default: true
    },
    createdBy:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
},{
    timestamps: true
});
module.exports = mongoose.model('Department',departmentSchema)