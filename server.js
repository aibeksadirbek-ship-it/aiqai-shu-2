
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
<style>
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
</style>
</head>
<body>

<h2>🏁 AIQAI SHU 2.0</h2>
<h3>ЖАРЫСҚА ҚОСЫЛУ</h3>

<input id="playerName" maxlength="20"
placeholder="Есіміңізді жазыңыз">

<button id="joinBtn" onclick="joinGame()">ҚОСЫЛУ</button>

<button id="micBtn" onclick="startMicrophone()" disabled>
🎤 МИКРОФОНДЫ ҚОСУ
</button>

<p id="micStatus">Алдымен ойынға қосылыңыз</p>

<script src="/socket.io/socket.io.js"></script>
<script>
const socket = io();

let joined = false;
let audioContext;
let microphoneStream;
let micInterval;

function joinGame() {
    const name = document.getElementById("playerName").value.trim();

    if (!name) {
        alert("Есіміңізді жазыңыз!");
        return;
    }

    if (joined) return;

    socket.emit("joinGame", name);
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

socket.on("disconnect", () => {
    joined = false;

    document.getElementById("joinBtn").disabled = false;
    document.getElementById("micBtn").disabled = true;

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

    document.getElementById("micStatus").textContent =
        "🔴 СЕРВЕРМЕН БАЙЛАНЫС ҮЗІЛДІ";
});
</script>

</body>
</html>
    `);
});
app.get("/race", (req, res) => {
    res.send(`
<!DOCTYPE html>
<html lang="kk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AIQAI SHU 2.0 RACE</title>

<style>
* {
    box-sizing: border-box;
}

body {
    margin: 0;
    background: #050916;
    color: white;
    font-family: Arial, sans-serif;
}

header {
    text-align: center;
    padding: 25px;
    background: #101a35;
    border-bottom: 3px solid #00eaff;
}

h1 {
    color: #00eaff;
    font-size: 42px;
    letter-spacing: 5px;
    margin: 0;
}

#countdown {
    text-align: center;
    font-size: 110px;
    font-weight: bold;
    color: #00eaff;
    margin: 30px;
    text-shadow: 0 0 30px #00eaff;
}

#raceStatus {
    text-align: center;
    font-size: 30px;
    color: #00ff75;
}

#racePlayers {
    padding: 25px;
}

.racer {
    background: #111d39;
    border: 2px solid #25436b;
    border-radius: 15px;
    padding: 15px;
    margin-bottom: 18px;
}

.racerName {
    font-size: 23px;
    color: #00eaff;
    margin-bottom: 12px;
}

.track {
    position: relative;
    height: 65px;
    background: #263653;
    border: 2px solid #536887;
    border-radius: 12px;
    overflow: hidden;
}

.trackFill {
    height: 100%;
    background: linear-gradient(90deg,#0066ff,#00eaff);
    opacity: 0.35;
}

.racerCar {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translate(-50%,-50%);
    font-size: 40px;
    transition: left 0.15s linear;
}

.finish {
    position: absolute;
    right: 0;
    top: 0;
    height: 100%;
    width: 14px;
    background: repeating-conic-gradient(
        white 0% 25%,
        black 0% 50%
    ) 0 0 / 14px 14px;
}

#raceWinner {
    text-align: center;
    color: gold;
    font-size: 45px;
    margin: 30px;
}

</style>
</head>

<body>

<header>
    <h1>🏁 AIQAI SHU 2.0 🏁</h1>
    <p>ҮЛКЕН ЖАРЫС АЛАҢЫ</p>
</header>

<div id="countdown">ДАЙЫНБЫЗ БА?</div>

<div id="raceStatus">🔴 ЖАРЫС ӘЛІ БАСТАЛҒАН ЖОҚ</div>

<div id="racePlayers"></div>

<div id="raceWinner"></div>

<script src="/socket.io/socket.io.js"></script>

<script>
const socket = io();

socket.on("playersUpdate", players => {
    const container = document.getElementById("racePlayers");

    const sorted = [...players].sort(
        (a, b) => b.progress - a.progress
    );

    container.innerHTML = "";

    sorted.forEach((player, index) => {
        const card = document.createElement("div");
        card.className = "racer";

        card.innerHTML = \`
            <div class="racerName"></div>

            <div class="track">
                <div class="trackFill" style="width:\${player.progress}%"></div>

                <div class="racerCar" style="left:calc(\${Math.min(player.progress, 95)}% + 12px)">
                    🏎️
                </div>

                <div class="finish"></div>
            </div>

            <p>🏆 \${index + 1}-ОРЫН</p>
            <p>🎤 МИКРОФОН: \${player.voiceLevel || 0}%</p>
        \`;

        card.querySelector(".racerName").textContent =
            "👤 " + player.name;

        container.appendChild(card);
    });
});
socket.on("countdownUpdate", value => {
    const countdown = document.getElementById("countdown");

    countdown.textContent = value;

    if (value === "GO!") {
        countdown.style.color = "#00ff75";
        countdown.style.transform = "scale(1.3)";
    } else {
        countdown.style.color = "#00eaff";
        countdown.style.transform = "scale(1)";
    }
});
socket.on("gameStarted", () => {
    document.getElementById("raceStatus").textContent =
        "🟢 ЖАРЫС ЖҮРІП ЖАТЫР!";
});

socket.on("gameStopped", () => {
    document.getElementById("raceStatus").textContent =
        "🏁 ЖАРЫС АЯҚТАЛДЫ!";
});

socket.on("gameWinner", data => {
    document.getElementById("raceWinner").textContent =
        "🏆 ЖЕҢІМПАЗ: " + data.name;
});

socket.on("gameReset", () => {
    document.getElementById("raceWinner").textContent = "";
    document.getElementById("countdown").textContent = "ДАЙЫНБЫЗ БА?";
    document.getElementById("countdown").style.color = "#00eaff";
    document.getElementById("countdown").style.transform = "scale(1)";
    document.getElementById("raceStatus").textContent =
        "🔴 ЖАРЫС ӘЛІ БАСТАЛҒАН ЖОҚ";
});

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
let countdownTimer = null;
function sendPlayers() {
    io.emit("playersUpdate", Array.from(players.values()));
}

function stopTimer() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
}

// SOCKET CONNECTION
io.on("connection", (socket) => {

    // ЖАРЫСТЫ БАСТАУ
   socket.on("startGame", () => {
if (players.size === 0) {
    socket.emit("startError", "Алдымен кемінде бір қатысушы қосылуы керек!");
    return;
}

if (gameActive || winner || countdownTimer) {
    socket.emit("startError", "Ойын басталған немесе кері санау жүріп жатыр!");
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

    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        io.emit("countdownCancelled");
    }

    stopTimer();

    io.emit("gameStopped");
});
    // ҚАЙТА БАСТАУ
  socket.on("replayGame", () => {
    gameActive = false;

    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        io.emit("countdownCancelled");
    }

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

    // МИКРОФОН ДЫБЫСЫ
  socket.on("voiceLevel", (level) => {
    const player = players.get(socket.id);

    if (!player) return;

    const strength = Math.max(
        0,
        Math.min(1, Number(level) || 0)
    );

    // МИКРОФОН ШКАЛАСЫ
    player.voiceLevel = Math.round(strength * 100);

    // КӨЛІКТІ ҚОЗҒАУ
    if (gameActive && !winner && strength > 0.12) {
        player.progress = Math.min(
            100,
            player.progress + strength * 2
        );
    }

    // ЖЕҢІМПАЗДЫ АНЫҚТАУ
    if (gameActive && player.progress >= 100 && !winner) {
        player.progress = 100;
        winner = player;
        gameActive = false;

        stopTimer();

        io.emit("gameWinner", {
            name: winner.name,
            id: winner.id
        });

        io.emit("gameStopped");
    }

    sendPlayers();
});
    // ОЙЫНШЫНЫ ҚОСУ
    socket.on("joinGame", (name) => {
        const cleanName = String(name || "").trim().slice(0, 20);

        if (!cleanName) {
            socket.emit("joinError", "Есіміңізді жазыңыз!");
            return;
        }

        if (players.size >= 150) {
            socket.emit("joinError", "Ойыншылар саны толды!");
            return;
        }

        if (gameActive || winner) {
            socket.emit("joinError", "Қазір жарыс жүріп жатыр!");
            return;
        }

        if (players.has(socket.id)) return;

        const player = {
            id: socket.id,
            name: cleanName,
            progress: 0
        };

        players.set(socket.id, player);

        socket.emit("joined");
        sendPlayers();
    });

    // ОЙЫНШЫ ШЫҚҚАНДА
    socket.on("disconnect", () => {
        players.delete(socket.id);
        sendPlayers();
    });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log("AIQAI SHU 2.0 іске қосылды: " + PORT);
});
