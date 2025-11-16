const mongoose = require('mongoose')

const messageSchema = new mongoose.Schema({
    message_id: {
        type: String,
        required: true,
        unique: true
    },
    sentBy: {
        type: String, // user_id
        required: true
    },
    room_id: {
        type: String,
        required: true
    },
    sentAt: {
        type: Date,
        default: Date.now
    },
    messageContent: {
        type: String,
        required: false
    },
    attachments: {
        type: [String], // URLs or file references
        required: false
    },
    referencedTo: {
        type: String, // reply-to message_id
        required: false
    }
}, { timestamps: true })

messageSchema.pre('validate', function (next) {
    if (!this.messageContent && (!this.attachments || this.attachments.length === 0)) {
        return next(new Error('Message must contain either text or an attachment'))
    }
    next()
})

const Message = mongoose.model('Message', messageSchema)
module.exports = Message

