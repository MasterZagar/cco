const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const db = new sqlite3.Database("db.sqlite");

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Rota raiz
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Cria tabela se não existir
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT,
    date TEXT,
    status TEXT,
    priority TEXT,
    person TEXT,
    description TEXT,
    checklist TEXT,
    created TEXT
  )`);
});

// ================= API REST =================
app.get("/tasks", (req, res) => {
  db.all("SELECT * FROM tasks", [], (err, rows) => {
    if (err) return res.status(500).send(err);
    rows.forEach(r => r.checklist = JSON.parse(r.checklist || "[]"));
    res.json(rows);
  });
});

app.post("/tasks", (req, res) => {
  const { text, date, status, priority, person, description, checklist } = req.body;
  db.run(
    `INSERT INTO tasks (text, date, status, priority, person, description, checklist, created)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [text, date, status, priority, person, description || "", JSON.stringify(checklist || [])],
    function (err) {
      if (err) return res.status(500).send(err);
      const newTask = { id: this.lastID, ...req.body };
      io.emit("taskAdded", newTask);
      res.json(newTask);
    }
  );
});

app.put("/tasks/:id", (req, res) => {
  const { id } = req.params;
  const { text, date, status, priority, person, description, checklist } = req.body;
  db.run(
    `UPDATE tasks SET text=?, date=?, status=?, priority=?, person=?, description=?, checklist=? WHERE id=?`,
    [text, date, status, priority, person, description, JSON.stringify(checklist || []), id],
    function (err) {
      if (err) return res.status(500).send(err);
      io.emit("taskUpdated", { id, ...req.body });
      res.sendStatus(200);
    }
  );
});

app.delete("/tasks/:id", (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM tasks WHERE id=?", [id], function (err) {
    if (err) return res.status(500).send(err);
    io.emit("taskDeleted", id);
    res.sendStatus(200);
  });
});

// ================= WebSocket =================
io.on("connection", socket => {
  console.log("Cliente conectado:", socket.id);
});

// Start com porta do Render
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 Servidor rodando na porta ${PORT}`));
