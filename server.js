// server.js
require('dotenv').config();
const http = require('http');
const socketIo = require('socket.io');

// Import database connection
const connectDB = require('./src/config/database');

// Import app
const app = require('./src/app');

// Connect to database
connectDB();

const PORT = process.env.PORT || 5000;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io for real-time features
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL?.split(',') || ['http://localhost:3000'],
    credentials: true
  }
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('New client connected');
  
  // Join user to their personal room for private notifications
  socket.on('join', (userId) => {
    socket.join(`user:${userId}`);
    console.log(`User ${userId} joined their room`);
  });
  
  // Handle bidding events
  socket.on('join-auction', (productId) => {
    socket.join(`auction:${productId}`);
    console.log(`Client joined auction room for product ${productId}`);
  });
  
  socket.on('leave-auction', (productId) => {
    socket.leave(`auction:${productId}`);
  });
  
  // Handle chat messages
  socket.on('join-chat', (chatId) => {
    socket.join(`chat:${chatId}`);
  });
  
  socket.on('send-message', (data) => {
    const { chatId, message, sender } = data;
    io.to(`chat:${chatId}`).emit('new-message', {
      chatId,
      message,
      sender,
      timestamp: new Date()
    });
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});

// Make io accessible to routes
app.set('io', io);

// Start server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.log('Unhandled Rejection:', err.message);
  console.log(err.stack);
  
  // Close server & exit process
  server.close(() => process.exit(1));
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.log('Uncaught Exception:', err.message);
  console.log(err.stack);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Process terminated');
  });
});