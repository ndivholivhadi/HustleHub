const mongoose = require('mongoose');

const GIG_CATEGORIES = [
    'Design',
    'Development',
    'Writing',
    'Photography',
    'Marketing',
    'Other',
];

const gigSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 100
        },

        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 2000
        },

        price: {
            type: Number,
            required: true,
            min: 1,
            max: 1000000
        },

        category: {
            type: String,
            required: true,
            enum: GIG_CATEGORIES
        },

    
        freelancerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model('Gig', gigSchema);
module.exports.GIG_CATEGORIES = GIG_CATEGORIES;