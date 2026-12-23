const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});
app.get("/join", (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html lang="kk">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>AIQAI SHU 2.0</title>
        </head>
        <body>
            <h2>🏁 AIQAI SHU 2.0</h2>
            <h3>Жарысқа қосылу</h3>

            <input id="playerName" placeholder="Есіміңізді жазыңыз">
            <button onclick="joinGame()">ҚОСЫЛУ</button>
<button id="micBtn" onclick="startMicrophone()" disabled>
    🎤 МИКРОФОНДЫ ҚОСУ
</button>

<p id="micStatus">Алдымен ойынға қосылыңыз</p>
            <script src="/socket.io/socket.io.js"></script>
            <script>
                const socket = io();
                socket.on("joinError", message => {
    alert(message);
});

socket.on("connect", () => {
    console.log("Серверге қосылды!");
});
let audioContext;
let microphoneStream;
let micInterval;

function startMicrophone() {
    navigator.mediaDevices.getUserMedia({ audio: true })
    .then(stream => {
        microphoneStream = stream;

        audioContext = new AudioContext();

        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();

        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);

        micInterval = setInterval(() => {
            analyser.getByteFrequencyData(data);

            const average = data.reduce((a, b) => a + b, 0) / data.length;

            socket.emit("voiceLevel", average / 255);
        }, 100);

        document.getElementById("micStatus").textContent =
            "🟢 МИКРОФОН ҚОСЫЛДЫ";
    })
    .catch(() => {
        alert("Микрофонға рұқсат беріңіз!");
    });
}
                function joinGame() {
                    const name = document.getElementById("playerName").value.trim();

                    if (!name) {
                        alert("Есіміңізді жазыңыз!");
                        return;
                    }

                    socket.emit("joinGame", name);
                   document.getElementById("micBtn").disabled = false;

document.getElementById("micStatus").textContent =
    "Енді микрофонды қосыңыз!";
                    alert("Қосылу сұранысы жіберілді!");
                }
            </script>
        </body>
        </html>
    `);
});
const players = new Map();
let gameActive = false;
let gameStartTime = null;
let gameTimer = null;
let winner = null;
io.on("connection", (socket) => {
socket.on("startGame", () => {
    if (gameActive) return;

    gameActive = true;
    winner = null;
    gameStartTime = Date.now();

    players.forEach(player => {
        player.progress = 0;
    });

    io.emit("playersUpdate", Array.from(players.values()));
    io.emit("gameStarted");
});

socket.on("stopGame", () => {
    gameActive = false;
    clearInterval(gameTimer);
    gameTimer = null;

    io.emit("gameStopped");
});

socket.on("replayGame", () => {
    gameActive = false;
    clearInterval(gameTimer);
    gameTimer = null;
    winner = null;
    gameStartTime = null;

    players.forEach(player => {
        player.progress = 0;
    });

    io.emit("playersUpdate", Array.from(players.values()));
    io.emit("gameReset");
});
    if (gameActive) return;

    gameActive = true;
    winner = null;
    gameStartTime = Date.now();

    players.forEach(player => {
        player.progress = 0;
    });

    io.emit("playersUpdate", Array.from(players.values()));
    io.emit("gameStarted");
});
    socket.on("voiceLevel", (level) => {
   if (!gameActive) return;

const player = players.get(socket.id);

if (!player) return;

    const strength = Math.max(0, Math.min(1, Number(level) || 0));

    if (strength > 0.12) {
        player.progress = Math.min(100, player.progress + strength * 2);
    }

    io.emit("playersUpdate", Array.from(players.values()));
});
    socket.on("joinGame", (name) => {
        if (players.size >= 150) {
            socket.emit("joinError", "Ойыншылар саны толды!");
            return;
        }

        const player = {
            id: socket.id,
            name: String(name).trim().slice(0, 20),
            progress: 0
        };

        players.set(socket.id, player);

        io.emit("playersUpdate", Array.from(players.values()));
    });

    socket.on("disconnect", () => {
        players.delete(socket.id);
        io.emit("playersUpdate", Array.from(players.values()));
    });

});
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`AIQAI SHU 2.0 іске қосылды: ${PORT}`);
});
