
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
let gameStartTime = 0;
let gameTimer = null;
let countdownTimer = null;
let winner = null;

const MAX_PLAYERS = 150;

const allowedVehicles = [
    "🏎️", "🚗", "🚕", "🚙",
    "🚓", "🚒", "🚑", "🚜",
    "🏍️", "🚘", "🚐", "🚛",
    "🚀", "🛸", "✈️", "🚁"
];

// ҚАТЫСУШЫЛАР ТІЗІМІН ЖІБЕРУ
function sendPlayers() {
    io.emit("playersUpdate", [...players.values()]);
}

// ТАЙМЕРДІ ТОҚТАТУ
function stopTimer() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
}

// КЕРІ САНАҚТЫ ТОҚТАТУ
function stopCountdown() {
    if (countdownTimer) {
        clearTimeout(countdownTimer);
        countdownTimer = null;
    }

    io.emit("countdownCancelled");
}

// ОЙЫН ТАЙМЕРІ
function startTimer() {
    stopTimer();

    gameTimer = setInterval(() => {
        if (!gameActive) return;

        const elapsed = Math.floor(
            (Date.now() - gameStartTime) / 1000
        );

        io.emit("timerUpdate", elapsed);
    }, 1000);
}

// БАРЛЫҒЫ МӘРЕГЕ ЖЕТКЕНІН ТЕКСЕРУ
function checkAllFinished() {
    if (!gameActive || players.size === 0) return;

    const allFinished = [...players.values()].every(
        player => player.progress >= 100
    );

    if (!allFinished) return;

    gameActive = false;

    stopTimer();

    if (winner) {
        io.emit("gameWinner", {
            name: winner.name,
            id: winner.id,
            vehicle: winner.vehicle
        });
    }

    io.emit("gameStopped");
    sendPlayers();
}

// НЕГІЗГІ БЕТ
app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "public", "index.html")
    );
});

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
* {
    box-sizing: border-box;
}

body {
    margin: 0;
    padding: 20px;
    min-height: 100vh;
    background: #080d20;
    color: white;
    font-family: Arial, sans-serif;
    text-align: center;
}

h1 {
    color: #00eaff;
    font-size: 34px;
    text-shadow: 0 0 15px #00eaff;
}

.subtitle {
    color: #aaa;
    margin-bottom: 25px;
}

.panel {
    max-width: 500px;
    margin: auto;
    padding: 22px;
    background: #111a35;
    border: 1px solid #174d83;
    border-radius: 18px;
    box-shadow: 0 0 25px #003c75;
}

input {
    width: 100%;
    padding: 16px;
    margin: 10px 0 20px;
    border: 1px solid #00d9ff;
    border-radius: 10px;
    background: #080d20;
    color: white;
    font-size: 18px;
    text-align: center;
}

.vehicles {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin: 15px 0 25px;
}

.vehicle {
    padding: 12px 4px;
    font-size: 30px;
    border: 2px solid #26395f;
    border-radius: 12px;
    background: #101b38;
    cursor: pointer;
}

.vehicle.selected {
    border-color: #00eaff;
    background: #123b5b;
    box-shadow: 0 0 15px #00eaff;
}

button {
    cursor: pointer;
}

#joinButton {
    width: 100%;
    padding: 17px;
    border: none;
    border-radius: 12px;
    background: linear-gradient(90deg, #007bff, #00eaff);
    color: white;
    font-size: 20px;
    font-weight: bold;
}

#micButton {
    width: 100%;
    padding: 15px;
    margin-top: 12px;
    border: 1px solid #00eaff;
    border-radius: 12px;
    background: #101b38;
    color: white;
    font-size: 17px;
}

#status {
    margin-top: 18px;
    color: #00eaff;
    font-weight: bold;
}

#micLevel {
    height: 12px;
    margin-top: 15px;
    background: #26395f;
    border-radius: 20px;
    overflow: hidden;
}

#micBar {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, #00eaff, #00ff75);
    transition: width 0.1s;
}
</style>
</head>

<body>

<h1>🏁 AIQAI SHU 2.0</h1>
<div class="subtitle">Асаба Мұқағали - DJ Айбек</div>

<div class="panel">

    <h2>ЖАРЫСҚА ҚОСЫЛ!</h2>

    <input
        id="playerName"
        maxlength="20"
        placeholder="Есіміңді жаз..."
    >

    <h3>КӨЛІГІҢДІ ТАҢДА</h3>

    <div class="vehicles" id="vehicles"></div>

    <button id="joinButton" onclick="joinGame()">
        ЖАРЫСҚА ҚОСЫЛУ
    </button>

    <button id="micButton" onclick="enableMicrophone()" disabled>
        🎤 МИКРОФОНДЫ ҚОСУ
    </button>

    <div id="status">Алдымен жарысқа қосыл</div>

    <div id="micLevel">
        <div id="micBar"></div>
    </div>

</div>

<script src="/socket.io/socket.io.js"></script>

<script>
const socket = io();

const vehicleList = [
    "🏎️", "🚗", "🚕", "🚙",
    "🚓", "🚒", "🚑", "🚜",
    "🏍️", "🚘", "🚐", "🚛",
    "🚀", "🛸", "✈️", "🚁"
];

let selectedVehicle = "🏎️";
let joined = false;
let audioContext = null;
let analyser = null;
let microphone = null;
let animationFrame = null;

const vehiclesElement = document.getElementById("vehicles");
const statusElement = document.getElementById("status");
const micBar = document.getElementById("micBar");

vehicleList.forEach((vehicle, index) => {
    const button = document.createElement("button");

    button.className = "vehicle" + (
        index === 0 ? " selected" : ""
    );

    button.textContent = vehicle;

    button.onclick = () => {
        selectedVehicle = vehicle;

        document.querySelectorAll(".vehicle").forEach(
            item => item.classList.remove("selected")
        );

        button.classList.add("selected");
    };

    vehiclesElement.appendChild(button);
});

// ЖАРЫСҚА ҚОСЫЛУ
function joinGame() {
    const name = document
        .getElementById("playerName")
        .value.trim();

    if (!name) {
        statusElement.textContent = "Есіміңді жаз!";
        return;
    }

    socket.emit("joinGame", {
        name: name,
        vehicle: selectedVehicle
    });
}

// МИКРОФОНДЫ ҚОСУ
async function enableMicrophone() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: true
        });

        audioContext = new (
            window.AudioContext ||
            window.webkitAudioContext
        )();

        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;

        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);

        statusElement.textContent = "🎤 МИКРОФОН ДАЙЫН!";

        readMicrophone();

    } catch (error) {
        statusElement.textContent =
            "Микрофонға рұқсат берілмеді!";
    }
}

// ДЫБЫСТЫ ӨЛШЕУ
function readMicrophone() {
    if (!analyser) return;

    const data = new Uint8Array(
        analyser.frequencyBinCount
    );

    analyser.getByteFrequencyData(data);

    let total = 0;

    for (let i = 0; i < data.length; i++) {
        total += data[i];
    }

    const average = total / data.length;
    const strength = Math.min(1, average / 100);

    micBar.style.width = (strength * 100) + "%";

    socket.emit("voiceLevel", strength);

    animationFrame = requestAnimationFrame(readMicrophone);
}

// СЕРВЕРДЕН ҚОСЫЛУ ЖАУАБЫ
socket.on("joinSuccess", () => {
    joined = true;

    statusElement.textContent =
        "✅ ЖАРЫСҚА ҚОСЫЛДЫҢ!";

    document.getElementById("joinButton").disabled = true;
    document.getElementById("micButton").disabled = false;
});

socket.on("joinError", (message) => {
    statusElement.textContent = message;
});

socket.on("gameStarted", () => {
    statusElement.textContent = "🏁 ЖАРЫС БАСТАЛДЫ!";
});

socket.on("gameStopped", () => {
    statusElement.textContent = "ЖАРЫС АЯҚТАЛДЫ";
});

socket.on("gameReset", () => {
    statusElement.textContent = "ҚАЙТА БАСТАЛДЫ";
});
</script>

</body>
</html>
    `);
});

// ҚОСЫМША RACE БЕТІ
app.get("/race", (req, res) => {
    res.redirect("/");
});

// SOCKET.IO
io.on("connection", (socket) => {

    sendPlayers();

    // ҚАТЫСУШЫНЫ ҚОСУ
    socket.on("joinGame", (data = {}) => {
        if (gameActive || countdownTimer || winner) {
            socket.emit(
                "joinError",
                "Жарыс басталған немесе аяқталған!"
            );
            return;
        }

        if (players.size >= MAX_PLAYERS) {
            socket.emit(
                "joinError",
                "Қатысушылар саны 150-ге жетті!"
            );
            return;
        }

        const name = String(data.name || "")
            .trim()
            .slice(0, 20);

        const vehicle = allowedVehicles.includes(data.vehicle)
            ? data.vehicle
            : "🏎️";

        if (!name) {
            socket.emit("joinError", "Есіміңді жаз!");
            return;
        }

        const player = {
            id: socket.id,
            name: name,
            vehicle: vehicle,
            progress: 0,
            voiceLevel: 0
        };

        players.set(socket.id, player);

        socket.emit("joinSuccess");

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

        // КӨЛІКТІҢ БАЯУ ҚОЗҒАЛУЫ
        if (gameActive && strength > 0.12) {
            player.progress = Math.min(
                100,
                player.progress + strength * 0.3
            );
        }

        // БІРІНШІ ЖЕҢІМПАЗДЫ САҚТАУ
        if (gameActive && player.progress >= 100) {
            player.progress = 100;

            if (!winner) {
                winner = {
                    id: player.id,
                    name: player.name,
                    vehicle: player.vehicle
                };
            }
        }

        sendPlayers();

        // БАРЛЫҒЫ МӘРЕГЕ ЖЕТТІ МЕ?
        checkAllFinished();
    });

    // ЖАРЫСТЫ БАСТАУ
    socket.on("startGame", () => {
        if (gameActive || countdownTimer || winner) return;

        if (players.size === 0) {
            socket.emit("noPlayers");
            return;
        }

        stopTimer();

        winner = null;

        players.forEach(player => {
            player.progress = 0;
            player.voiceLevel = 0;
        });

        sendPlayers();

        // ҮЛКЕН КЕРІ САНАҚ
        io.emit("countdownStart");

        countdownTimer = setTimeout(() => {
            countdownTimer = null;

            gameActive = true;
            gameStartTime = Date.now();

            io.emit("gameStarted");

            startTimer();
        }, 3500);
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
        gameStartTime = 0;

        players.forEach(player => {
            player.progress = 0;
            player.voiceLevel = 0;
        });

        io.emit("timerUpdate", 0);

        sendPlayers();

        io.emit("gameReset");
    });

    // ҚАТЫСУШЫ ШЫҒЫП КЕТТІ
    socket.on("disconnect", () => {
        players.delete(socket.id);

        sendPlayers();

        checkAllFinished();
    });
});

// СЕРВЕРДІ ІСКЕ ҚОСУ
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log("AIQAI SHU 2.0 іске қосылды!");
    console.log("PORT:", PORT);
});
