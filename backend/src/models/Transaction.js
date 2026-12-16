const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
    title:{
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    amount:{
        type: Number,
        required: true,
        min:0.01
    },
    date:{
        type: Date,
        required: true,
        default: Date.now
    },
    category:{
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    type:{
        type: String,
        enum:['Income','Expense'],
        required: true
    },
    description:{
        type: String,
        trim: true,
        default:'',
        maxlength: 1000
    },
    createdBy:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
},{
    timestamps: true
});

transactionSchema.index({ date: -1});
transactionSchema.index({ type: 1,date: -1});
transactionSchema.index({ category: 1});

module.exports = mongoose.model('Transaction', transactionSchema);