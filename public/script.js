const socket = io('/');
const videoGrid = document.getElementById('video-grid');

// Optimized PeerJS Configuration for Dev Tunnels
const myPeer = new Peer(undefined, {
    path: '/peerjs',
    host: '/',
    secure: true
});

const myVideo = document.createElement('video');
myVideo.muted = true;
const peers = {};
let myStream;
let currentFacingMode = 'user';

// 1. Initial Camera/Mic Access with 'ideal' fallback
navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: currentFacingMode } },
    audio: true
}).then(stream => {
    myStream = stream;
    addVideoStream(myVideo, stream, true);

    // Handle incoming calls
    myPeer.on('call', call => {
        call.answer(stream);
        const video = document.createElement('video');
        call.on('stream', userVideoStream => {
            addVideoStream(video, userVideoStream, false);
        });
        
        // Cleanup on close for incoming calls
        call.on('close', () => video.remove());
        peers[call.peer] = call;
    });

    socket.on('user-connected', userId => {
        setTimeout(() => connectToNewUser(userId, stream), 1000);
    });

}).catch(err => {
    console.error("Access Error:", err);
    alert("Camera access is required.");
});

// 2. Handle User Disconnection
socket.on('user-disconnected', userId => {
    if (peers[userId]) {
        peers[userId].close();
        delete peers[userId];
    }
});

myPeer.on('open', id => {
    socket.emit('join-room', ROOM_ID, id);
});

// 3. Connect to New User with safer sender logic
function connectToNewUser(userId, stream) {
    const call = myPeer.call(userId, stream);
    const video = document.createElement('video');

    call.on('stream', userVideoStream => {
        addVideoStream(video, userVideoStream, false);
    });

    call.on('close', () => video.remove());
    peers[userId] = call;
}

function addVideoStream(video, stream, isLocal) {
    video.srcObject = stream;
    if (isLocal) video.classList.add('local-video');
    video.addEventListener('loadedmetadata', () => video.play());
    videoGrid.append(video);
}

// 4. Robust Camera Switching
async function switchCamera() {
    if (!myStream) return;
    currentFacingMode = (currentFacingMode === 'user') ? 'environment' : 'user';

    try {
        const newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: currentFacingMode } },
            audio: true
        });

        const newVideoTrack = newStream.getVideoTracks()[0];

        // Safe replaceTrack with Optional Chaining
        for (let userId in peers) {
            const call = peers[userId];
            const videoSender = call.peerConnection?.getSenders()
                ?.find(s => s.track?.kind === 'video');
            
            if (videoSender) {
                videoSender.replaceTrack(newVideoTrack);
            }
        }

        myStream.getVideoTracks().forEach(track => track.stop());
        myVideo.srcObject = newStream;
        myStream = newStream;

    } catch (err) {
        console.error("Switch Error:", err);
    }
}

// 5. UI-Synced Toggle Functions
function toggleAudio() {
    const track = myStream.getAudioTracks()[0];
    track.enabled = !track.enabled;
    document.getElementById("mic-icon").className = 
        track.enabled ? "fas fa-microphone" : "fas fa-microphone-slash";
}

function toggleVideo() {
    const track = myStream.getVideoTracks()[0];
    track.enabled = !track.enabled;
    document.getElementById("video-icon").className = 
        track.enabled ? "fas fa-video" : "fas fa-video-slash";
}

myPeer.on('error', err => console.error("PeerJS Error:", err));