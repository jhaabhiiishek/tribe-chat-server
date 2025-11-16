import 'dotenv/config'

import express from 'express';
import { Server } from 'socket.io';
import {createServer} from 'http';
import cors from 'cors';
import {mongoose} from 'mongoose'
import bodyParser from "body-parser"
import cookieParser from 'cookie-parser';

import student from './models/student.js';
import Message from './models/message.js';
import ChatRoom from './models/chatRoom.js';
import PersonLastAccessed from './models/personLastAccessed.js';

const PORT = process.env.PORT || 8888;

const app = express();
const server = createServer(app);
const io = new Server(server,{
	cors: {
		// origin: "http://localhost:3000",
		origin: "https://tribein.netlify.app/",
		methods: ["GET", "POST"]
	}});


app.use(cookieParser());
app.use(bodyParser.urlencoded({
    extended:true
}))


const DB = process.env.MONGOCOMMAND
mongoose.connect(DB, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(() =>{
    console.log('Database connected..')
})



// app.use(cors({
// 	origin: "http://localhost:5173",
// 	methods: ["GET", "POST"]
// }))

app.get("/",(req,res)=>{
	res.send("Hello World!");
})

io.on("connection",(socket)=>{
	const chat_user_id= socket.handshake.query.user_id;
	console.log(`User connected: ${chat_user_id} (ID: ${socket.id})`);
	socket.on('initiate', async (data) => {
        const { 
			user_id,
		} = data;

		if(!user_id) {
			socket.emit('error', { message: 'user_id is required' });
		}

		const studentVal = await student.findOne({ user_id: user_id })
		const last_seen = new Date(studentVal.last_seen);
		if(!last_seen){
			new Date();
		}
		const reload_data = await ChatRoom.find({ participants: { $in: [user_id] } }).sort({ updatedAt: -1 });
		socket.emit('reload', reload_data);
		const messages = await Message.find({
			room_id: { $in: reload_data.map(room => room.room_id) },
			blocked_by: { $nin: [user_id] },
			sentAt:{ $gt: new Date(last_seen)} // last 24 hours
		});
		const userUpdate = await student.findOneAndUpdate({ user_id: user_id }, { last_seen: "online" });
		console.log("new messages while you were away:", messages)
		socket.emit('load_chats_while_away', messages);
	})

	socket.emit("welcome",`Welcome to the chat server ${socket.id}`)
	// socket.broadcast.emit("welcome",`${socket.id} joined the server`)

	socket.on('register_phone_number', (phoneNumber) => {
        // Sanitize and validate the phone number before using it as a room name
        const roomName = phoneNumber; 
        
        // 2. Make the current socket join a room named after the phone number
        socket.join(roomName); 
        
        console.log(`Socket ${socket.id} joined room: ${roomName}`);
        
        // Optional: Send a confirmation back to the client
        socket.emit('registration_success', { message: `Registered to receive messages for ${phoneNumber}` });
    });

	socket.on("message",async (data,callback)=>{

		try {
            const {
				sentBy,
				room_id,
				sentAt,
				messageContent,
				attachments,
				referencedTo
			} = data;

			const roomToLookFor = await ChatRoom.findOne({ room_id: room_id });
			if (!roomToLookFor) {
				console.log('Chat room does not exist');
			}
			if(roomToLookFor.isPersonal){
				const otherGuy = roomToLookFor.participants.find(p=>p!==sentBy)
				const user1 = await student.findOne({ user_id: otherGuy });
				if(!user1){
					console.log('The other user does not exist');
				}
				const lastMsg = parseInt(roomToLookFor.lastMessageId)+1
				if(user1.last_seen !== "online"){
					const newMessage = await Message.create({
						message_id:lastMsg.toString(),
						sentBy:sentBy,
						room_id:room_id,
						sentAt:sentAt,
						messageContent:messageContent,
						attachments:attachments,
						referencedTo:referencedTo
					})
				}else{
					const messageData = {
						message_id:lastMsg.toString(),
						sentBy:sentBy,
						room_id:room_id,
						sentAt:sentAt,
						messageContent:messageContent,
						referencedTo:referencedTo,
						attachments:attachments
					};
					socket.to(room_id).emit("receive_messages",messageData)
				}
				const updateR = await ChatRoom.findOneAndUpdate({ room_id: room_id },{ lastMessageId: lastMsg.toString() } );
			}


			// socket.broadcast.emit("receive-message", data.message);
            if (callback) callback({ success: true, message: "OTP sent" });
        } catch (err) {
            console.error("❌ Error in email_otp:", err);
            if (callback) callback({ success: false, message: "Error sending OTP" });
        }

	})

	socket.on("join-room", async (room) => {
		socket.join(room);
		const joinBy = {
			user_id: chat_user_id,
			leftAt: new Date(),
			room_id: room
		}
		socket.to(room).emit('roomJoined',joinBy);
		console.log(`User ${socket.id} joined room: ${room}`);
	});

	socket.on("call-user", (data) => {
        const chat_user_id = data.user_id;
        console.log(`User ${chat_user_id} is calling room ${data.room_id}`);
        socket.to(data.room_id).emit("call-incoming", {
            signal: data.signal,
            from: chat_user_id
        });
    });

	socket.on("call-answered", (data) => {
        const chat_user_id = data.user_id;
        console.log(`User ${chat_user_id} answered call in room ${data.room_id}`);
        socket.to(data.room_id).emit("call-accepted", {
            signal: data.signal,
            from: chat_user_id
        });
    });

	socket.on("hang-up", (data) => {
        const chat_user_id = socket.handshake.query.user_id;
        console.log(`User ${chat_user_id} hung up in room ${data.room_id}`);
        
        // Inform everyone else in the room that the call ended
        socket.to(data.room_id).emit("call-ended", { from: chat_user_id });
    });

	socket.on('disconnecting', () => {
		socket.rooms.forEach((room) => {
			if(room!== socket.id){
				const leftBy = {
					user_id: chat_user_id,
					leftAt: new Date(),
					room_id: room
				}
				console.log('User disconnecting from rooms:', leftBy,socket.rooms);
				socket.to(room).emit('leftroom',leftBy);
			}
		})
  })
	socket.on("disconnect", async () => {
		const studentUpd = await student.findOneAndUpdate({ user_id:chat_user_id }, { last_seen: new Date().toString() });
		console.log("User Disconnected",socket.id,chat_user_id);
		// console.log("rooms the:",socket.rooms);
	})

	socket.on("create-chat",async (data)=>{
		const userExists = await student.findOne({ user_id: data.phoneNumber });
		const user = await student.findOne({ user_id: data.user_id });
		if(!user || !userExists){
			socket.emit('error', { message: 'The User doesnt exist.' });
			return;
		}
		const existingChat = await ChatRoom.findOne({
			room_id: data.user_id+data.phoneNumber
		});
		if(existingChat){
			socket.emit('reload',existingChat);
		}else{
			const chatRoom = await ChatRoom.create({
				room_id:data.user_id+data.phoneNumber,
				participants:[data.user_id,data.phoneNumber],
				isPersonal:true
			});
			if(chatRoom){
				socket.emit('reload',chatRoom);
			}
		}
	})
})

server.listen(PORT,()=>{
	console.log(`Server is running on port ${PORT}`);
})