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
        <h2>🏁 AIQAI SHU 2.0</h2>
        <p>Ойынға қосылу</p>
        <input id="playerName" placeholder="Атыңызды жазыңыз">
        <button onclick="joinGame()">ҚОСЫЛУ</button>

        <script src="/socket.io/socket.io.js"></script>
        <script>
            const socket = io();

            function joinGame() {
                const name = document.getElementById("playerName").value.trim();

                if (!name) {
                    alert("Атыңызды жазыңыз!");
                    return;
                }

                socket.emit("joinGame", name);
                alert("Қосылу сұранысы жіберілді!");
            }
        </script>
    `);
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

            <script src="/socket.io/socket.io.js"></script>
            <script>
                const socket = io();

                function joinGame() {
                    const name = document.getElementById("playerName").value.trim();

                    if (!name) {
                        alert("Есіміңізді жазыңыз!");
                        return;
                    }

                    socket.emit("joinGame", name);
                    alert("Қосылу сұранысы жіберілді!");
                }
            </script>
        </body>
        </html>
    `);
});
const players = new Map();

io.on("connection", (socket) => {
socket.on("voiceLevel", (level) => {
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
