const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const dbPath = path.join(DATA_DIR, 'aachtal.sqlite');
const db = new Database(dbPath);

// Initialize database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rounds (
    id TEXT PRIMARY KEY,
    game TEXT NOT NULL,
    teams TEXT NOT NULL,
    scores TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed default teams if empty
const countTeams = db.prepare('SELECT COUNT(*) as count FROM teams').get();
if (countTeams.count === 0) {
  const insertTeam = db.prepare('INSERT INTO teams (id, name) VALUES (?, ?)');
  ['Team A', 'Team B', 'Team C', 'Team D'].forEach((name, i) => {
    insertTeam.run(i, name);
  });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Get current state
app.get('/api/state', (req, res) => {
  try {
    const teamsRows = db.prepare('SELECT id, name FROM teams ORDER BY id ASC').all();
    const names = ['Team A', 'Team B', 'Team C', 'Team D'];
    teamsRows.forEach(row => {
      if (row.id >= 0 && row.id < 4) {
        names[row.id] = row.name;
      }
    });

    const roundsRows = db.prepare('SELECT id, game, teams, scores FROM rounds ORDER BY rowid ASC').all();
    const rounds = roundsRows.map(row => ({
      id: row.id,
      game: row.game,
      teams: JSON.parse(row.teams),
      scores: row.scores ? JSON.parse(row.scores) : undefined
    }));

    res.json({ names, rounds });
  } catch (err) {
    console.error('Error reading state:', err);
    res.status(500).json({ error: 'Failed to read state' });
  }
});

// Sync full state
app.post('/api/state', (req, res) => {
  try {
    const { names, rounds } = req.body;

    if (Array.isArray(names) && names.length === 4) {
      const updateTeam = db.prepare('INSERT INTO teams (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name');
      names.forEach((name, i) => {
        updateTeam.run(i, name);
      });
    }

    if (Array.isArray(rounds)) {
      db.prepare('DELETE FROM rounds').run();
      const insertRound = db.prepare('INSERT INTO rounds (id, game, teams, scores) VALUES (?, ?, ?, ?)');
      rounds.forEach(r => {
        insertRound.run(
          r.id,
          r.game,
          JSON.stringify(r.teams),
          r.scores ? JSON.stringify(r.scores) : null
        );
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error saving state:', err);
    res.status(500).json({ error: 'Failed to save state' });
  }
});

// Single round upsert
app.post('/api/rounds', (req, res) => {
  try {
    const r = req.body;
    if (!r || !r.id || !r.game || !Array.isArray(r.teams)) {
      return res.status(400).json({ error: 'Invalid round payload' });
    }
    const upsert = db.prepare(`
      INSERT INTO rounds (id, game, teams, scores)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        game=excluded.game,
        teams=excluded.teams,
        scores=excluded.scores
    `);
    upsert.run(
      r.id,
      r.game,
      JSON.stringify(r.teams),
      r.scores ? JSON.stringify(r.scores) : null
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Error upserting round:', err);
    res.status(500).json({ error: 'Failed to save round' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', db: 'connected' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Aachtal Turnierpult running on port ${PORT}`);
});
