const mongoose = require('mongoose')
const { type } = require('os')

const chatRoomSchema = new mongoose.Schema({
    room_id: {
        type: String,
        required: true,
        unique: true
    },
    tribe_id: {
        type: String,
        required: false
    },
    tribe_name: {
        type: String,
        required: false
    },
    participants: {
        type: [String],  // user_id references
        required: false
    },
    last5Messages: {
        type: [String], // message_id references
        default: []
    },
    isPersonal: {
        type: Boolean,
        required: true,
        default: true
    },
    profile_pic: {
        type: String,
		required: false
    },
    admins: {
        type: [String], // user_ids of admins
        default: []
    },
    blocked_by:{
        type: [String], // user_ids of users who blocked this chat room
        default: []
    },
    lastMessageId:{
        type: String, // message_id of the last message
        required: false,
        default: "0"
    }
}, { timestamps: true })

const ChatRoom = mongoose.model('ChatRoom', chatRoomSchema)
module.exports = ChatRoom
