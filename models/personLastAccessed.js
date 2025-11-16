const mongoose = require('mongoose')

const personLastAccessedSchema = new mongoose.Schema({
    room_id: {
        type: String,
        required: false
    },
    user_id: {
        type: String,
        required: true
    },
    mobile_no: {
        type: String,
        required: true
    },
    lastAccessedTime: {
        type: Date,
        required: false,
        default: Date.now
    },
	hasBlocked:{
		type: Boolean,
		default: false
	}
}, { timestamps: true })

const PersonLastAccessed = mongoose.model('PersonLastAccessed', personLastAccessedSchema)
module.exports = PersonLastAccessed
