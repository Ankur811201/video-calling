const express = require('express');
const app = express();
const server = require('http').Server(app);
const io = require('socket.io')(server);
const { ExpressPeerServer } = require('peer'); // Import PeerServer
const cors = require('cors');


app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(cors()); // Allow all cross-origin requests


// Setup PeerServer
const peerServer = ExpressPeerServer(server, {
  debug: true,
  path: '/'
});

// Middleware to use PeerServer at the /peerjs route
app.use('/peerjs', peerServer);

app.get('/', (req, res) => {
  res.render('index');
});

app.get('/:room', (req, res) => {
  res.render('room', { roomId: req.params.room });
});

io.on('connection', socket => {
  socket.on('join-room', (roomId, userId) => {
    socket.join(roomId);
    socket.to(roomId).emit('user-connected', userId);
    
    socket.on('disconnect', () => {
      socket.to(roomId).emit('user-disconnected', userId);
    });
  });
});

server.listen(3000, () => console.log('Server running on port 3000'));