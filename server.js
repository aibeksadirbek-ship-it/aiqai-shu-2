
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

const players = new Map();

let gameActive = false;
let gameStartTime = null;
let gameTimer = null;
let countdownTimer = null;
let winner = null;

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ҚАТЫСУШЫЛАРДЫ ЭКРАНҒА ЖІБЕРУ
function sendPlayers() {
    io.emit("playersUpdate", Array.from(players.values()));
}

// ТАЙМЕРДІ ТОҚТАТУ
function stopTimer() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
}

// КЕРІ САНАУДЫ ТОҚТАТУ
function stopCountdown() {
    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
    }

    io.emit("countdownCancelled");
}

// ҚАТЫСУШЫЛАР БЕТІ
app.get("/join", (req, res) => {
    res.send(`
<!DOCTYPE html>
<html lang="kk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AIQAI SHU 2.0</title>
<style>
* { box-sizing: border-box; }

body {
    margin: 0;
    padding: 25px;
    background: #080b18;
    color: white;
    font-family: Arial, sans-serif;
    text-align: center;
}

h2 { color: #00eaff; }

input, button {
    display: block;
    width: 100%;
    max-width: 350px;
    margin: 15px auto;
    padding: 15px;
    border: none;
    border-radius: 10px;
    font-size: 18px;
}

button {
    background: #00aaff;
    color: white;
    font-weight: bold;
    cursor: pointer;
}

button:disabled {
    opacity: 0.4;
}

#micStatus {
    margin-top: 25px;
    color: #00eaff;
}
#vehicleList {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    max-width: 350px;
    margin: 15px auto;
}

#vehicleList button {
    width: 100%;
    margin: 0;
    padding: 12px 5px;
    font-size: 30px;
    background: #172b4d;
    border: 2px solid transparent;
    border-radius: 12px;
    transition: 0.2s;
}

#vehicleList button:active {
    transform: scale(0.92);
}
</style>
</head>
<body>

<h2>🏁 AIQAI SHU 2.0</h2>
<h3>ЖАРЫСҚА ҚОСЫЛУ</h3>

<input id="playerName" maxlength="20"
placeholder="Есіміңізді жазыңыз">
<h3>🚘 КӨЛІГІҢДІ ТАҢДА</h3>

<div id="vehicleList">
    <button type="button" onclick="selectVehicle('🏎️', this)">🏎️</button>
    <button type="button" onclick="selectVehicle('🚗', this)">🚗</button>
    <button type="button" onclick="selectVehicle('🚕', this)">🚕</button>
    <button type="button" onclick="selectVehicle('🚙', this)">🚙</button>
    <button type="button" onclick="selectVehicle('🚓', this)">🚓</button>
    <button type="button" onclick="selectVehicle('🚒', this)">🚒</button>
    <button type="button" onclick="selectVehicle('🚑', this)">🚑</button>
    <button type="button" onclick="selectVehicle('🚜', this)">🚜</button>
    <button type="button" onclick="selectVehicle('🏍️', this)">🏍️</button>
    <button type="button" onclick="selectVehicle('🚘', this)">🚘</button>
    <button type="button" onclick="selectVehicle('🚐', this)">🚐</button>
    <button type="button" onclick="selectVehicle('🚛', this)">🚛</button>
    <button type="button" onclick="selectVehicle('🚀', this)">🚀</button>
    <button type="button" onclick="selectVehicle('🛸', this)">🛸</button>
    <button type="button" onclick="selectVehicle('✈️', this)">✈️</button>
    <button type="button" onclick="selectVehicle('🚁', this)">🚁</button>
</div>
<button id="joinBtn" onclick="joinGame()">ҚОСЫЛУ</button>

<button id="micBtn" onclick="startMicrophone()" disabled>
🎤 МИКРОФОНДЫ ҚОСУ
</button>

<p id="micStatus">Алдымен ойынға қосылыңыз</p>

<script src="/socket.io/socket.io.js"></script>
<script>
const socket = io();

let joined = false;
let selectedVehicle = "🏎️";

function selectVehicle(vehicle, button) {
    selectedVehicle = vehicle;

    document.querySelectorAll("#vehicleList button").forEach(btn => {
        btn.style.border = "2px solid transparent";
        btn.style.background = "#1b2945";
    });

    button.style.border = "2px solid #00e5ff";
    button.style.background = "#07506b";
}
let audioContext = null;
let microphoneStream = null;
let micInterval = null;

function joinGame() {
    const name = document.getElementById("playerName").value.trim();

    if (!name) {
        alert("Есіміңізді жазыңыз!");
        return;
    }

    if (joined) return;

    socket.emit("joinGame", name, selectedVehicle);
}

socket.on("joined", () => {
    joined = true;

    document.getElementById("joinBtn").disabled = true;
    document.getElementById("micBtn").disabled = false;

    document.getElementById("micStatus").textContent =
        "🟢 ОЙЫНҒА ҚОСЫЛДЫҢЫЗ! МИКРОФОНДЫ ҚОСЫҢЫЗ.";
});

socket.on("joinError", message => {
    alert(message);
});

async function startMicrophone() {
    if (!joined || micInterval) return;

    try {
        microphoneStream =
            await navigator.mediaDevices.getUserMedia({ audio: true });

        audioContext = new AudioContext();

        await audioContext.resume();

        const source =
            audioContext.createMediaStreamSource(microphoneStream);

        const analyser = audioContext.createAnalyser();

        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);

        micInterval = setInterval(() => {
            analyser.getByteFrequencyData(data);

            const average =
                data.reduce((a, b) => a + b, 0) / data.length;

            socket.emit("voiceLevel", average / 255);
        }, 100);

        document.getElementById("micStatus").textContent =
            "🟢 МИКРОФОН ЖҰМЫС ІСТЕП ТҰР";

        document.getElementById("micBtn").disabled = true;

    } catch (error) {
        alert("Микрофонға рұқсат беріңіз!");
    }
}

function stopMicrophone() {
    if (micInterval) {
        clearInterval(micInterval);
        micInterval = null;
    }

    if (microphoneStream) {
        microphoneStream.getTracks().forEach(track => track.stop());
        microphoneStream = null;
    }

    if (audioContext) {
        audioContext.close();
        audioContext = null;
    }
}

socket.on("disconnect", () => {
    joined = false;
    stopMicrophone();

    document.getElementById("joinBtn").disabled = false;
    document.getElementById("micBtn").disabled = true;

    document.getElementById("micStatus").textContent =
        "🔴 СЕРВЕРМЕН БАЙЛАНЫС ҮЗІЛДІ";
});
</script>

</body>
</html>
    `);
});

// ЕСКІ RACE БЕТІНІҢ БАҒЫТЫ
app.get("/race", (req, res) => {
    res.redirect("/");
});

// SOCKET CONNECTION
io.on("connection", (socket) => {

    // ЖАҢА ҚОСЫЛҒАН ЭКРАНҒА ҚАТЫСУШЫЛАРДЫ ЖІБЕРУ
    socket.emit("playersUpdate", Array.from(players.values()));

    // ҚАТЫСУШЫ ҚОСУ
   socket.on("joinGame", (name, vehicle) => {
        const cleanName = String(name || "").trim().slice(0, 20);
const allowedVehicles = [
    "🏎️", "🚗", "🚕", "🚙",
    "🚓", "🚒", "🚑", "🚜",
    "🏍️", "🚘", "🚐", "🚛",
    "🚀", "🛸", "✈️", "🚁"
];

const cleanVehicle = allowedVehicles.includes(vehicle)
    ? vehicle
    : "🏎️";
        if (!cleanName) {
            socket.emit("joinError", "Есіміңізді жазыңыз!");
            return;
        }

        if (players.size >= 150) {
            socket.emit("joinError", "Ойыншылар саны толды!");
            return;
        }

        if (gameActive || winner || countdownTimer) {
            socket.emit("joinError", "Қазір жарыс жүріп жатыр!");
            return;
        }

        if (players.has(socket.id)) return;

       const player = {
    id: socket.id,
    name: cleanName,
    vehicle: cleanVehicle,
    progress: 0,
    voiceLevel: 0
};

        players.set(socket.id, player);

        socket.emit("joined");

        sendPlayers();
    });

    // МИКРОФОН ДЫБЫСЫ
    socket.on("voiceLevel", (level) => {
        const player = players.get(socket.id);

        if (!player) return;

        const strength = Math.max(
            0,
            Math.min(1, Number(level) || 0)
        );

        player.voiceLevel = Math.round(strength * 100);

        if (gameActive && !winner && strength > 0.12) {
            player.progress = Math.min(
                100,
                player.progress + strength * 2
            );
        }

       // БАРЛЫҚ ҚАТЫСУШЫ МӘРЕГЕ ЖЕТУІ КЕРЕК
if (gameActive && player.progress >= 100) {
    player.progress = 100;

    // Бірінші жеткен қатысушыны есте сақтау
    if (!winner) {
        winner = player;
    }

    // Барлық қатысушы мәреге жетті ме?
    const allFinished = [...players.values()].every(
        p => p.progress >= 100
    );

    // Барлығы жеткенде ғана ойынды аяқтау
    if (allFinished) {
        gameActive = false;

        stopTimer();

        io.emit("gameWinner", {
            name: winner.name,
            id: winner.id,
            vehicle: winner.vehicle
        });

        io.emit("gameStopped");
    }
}

        sendPlayers();
    });

    // ЖАРЫСТЫ БАСТАУ
    socket.on("startGame", () => {
        if (players.size === 0) {
            socket.emit(
                "startError",
                "Алдымен кемінде бір қатысушы қосылуы керек!"
            );
            return;
        }

        if (gameActive || winner || countdownTimer) {
            socket.emit(
                "startError",
                "Ойын басталған немесе кері санау жүріп жатыр!"
            );
            return;
        }

        players.forEach(player => {
            player.progress = 0;
        });

        sendPlayers();

        let count = 3;

        io.emit("countdownUpdate", count);

        countdownTimer = setInterval(() => {
            count--;

            if (count > 0) {
                io.emit("countdownUpdate", count);
            } else {
                clearInterval(countdownTimer);
                countdownTimer = null;

                io.emit("countdownUpdate", "GO!");

                gameActive = true;
                gameStartTime = Date.now();

                io.emit("gameStarted");

                stopTimer();

                gameTimer = setInterval(() => {
                    if (!gameActive) return;

                    const elapsed = Math.floor(
                        (Date.now() - gameStartTime) / 1000
                    );

                    io.emit("timerUpdate", elapsed);
                }, 1000);
            }
        }, 1000);
    });

    // ЖАРЫСТЫ ТОҚТАТУ
    socket.on("stopGame", () => {
        gameActive = false;

        stopCountdown();
        stopTimer();

        io.emit("gameStopped");
    });

    // ҚАЙТА БАСТАУ
    socket.on("replayGame", () => {
        gameActive = false;

        stopCountdown();
        stopTimer();

        winner = null;
        gameStartTime = null;

        players.forEach(player => {
            player.progress = 0;
            player.voiceLevel = 0;
        });

        io.emit("timerUpdate", 0);

        sendPlayers();

        io.emit("gameReset");
    });

    // ҚАТЫСУШЫ ШЫҚҚАНДА
    socket.on("disconnect", () => {
        if (players.has(socket.id)) {
            players.delete(socket.id);

            if (winner && winner.id === socket.id) {
                winner = null;
            }

            sendPlayers();
        }
    });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log("AIQAI SHU 2.0 іске қосылды: " + PORT);
});
