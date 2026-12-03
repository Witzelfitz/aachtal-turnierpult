const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');
const fs = require('node:fs');

const app = express();
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'aachtal.sqlite'));
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS teams (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rounds (id TEXT PRIMARY KEY, game TEXT NOT NULL, teams TEXT NOT NULL, scores TEXT);
  CREATE TABLE IF NOT EXISTS metadata (id INTEGER PRIMARY KEY CHECK(id = 1), revision INTEGER NOT NULL);
  INSERT OR IGNORE INTO metadata VALUES (1, 0);`);
const teamWrite = db.prepare('INSERT INTO teams (id,name) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name');
if (!db.prepare('SELECT COUNT(*) AS n FROM teams').get().n) {
  ['Team A', 'Team B', 'Team C', 'Team D'].forEach((name, id) => teamWrite.run(id, name));
}
const revision = () => db.prepare('SELECT revision FROM metadata WHERE id=1').get().revision;
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/api/state', (_req, res) => res.json({
  names: db.prepare('SELECT name FROM teams ORDER BY id').all().map(r => r.name),
  rounds: db.prepare('SELECT id,game,teams,scores FROM rounds ORDER BY rowid').all().map(r => ({
    id: r.id, game: r.game, teams: JSON.parse(r.teams), ...(r.scores ? { scores: JSON.parse(r.scores) } : {})
  })),
  revision: revision()
}));
function validState(s) {
  if (!s || !Array.isArray(s.names) || s.names.length !== 4 ||
      s.names.some(n => typeof n !== 'string' || !n.trim() || n.length > 32) ||
      new Set(s.names.map(n => n.trim().toLowerCase())).size !== 4 ||
      !Number.isSafeInteger(s.revision) || !Array.isArray(s.rounds) || s.rounds.length > 5000) return false;
  const ids = new Set();
  return s.rounds.every(r => {
    if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 100 || ids.has(r.id) ||
        !['rt', 'mk'].includes(r.game) || !Array.isArray(r.teams) || r.teams.length < 2 || r.teams.length > 4 ||
        r.teams.some(t => !Number.isInteger(t) || t < 0 || t > 3) || new Set(r.teams).size !== r.teams.length) return false;
    ids.add(r.id);
    return r.game === 'mk' || (r.teams.length === 2 && Array.isArray(r.scores) && r.scores.length === 2 &&
      r.scores.every(n => Number.isInteger(n) && n >= 0 && n <= 999));
  });
}
const roundWrite = db.prepare('INSERT INTO rounds (id,game,teams,scores) VALUES (?,?,?,?)');
const save = db.transaction(s => {
  if (revision() !== s.revision) return null;
  s.names.forEach((name, id) => teamWrite.run(id, name.trim()));
  db.prepare('DELETE FROM rounds').run();
  s.rounds.forEach(r => roundWrite.run(r.id, r.game, JSON.stringify(r.teams), r.game === 'rt' ? JSON.stringify(r.scores) : null));
  db.prepare('UPDATE metadata SET revision=revision+1 WHERE id=1').run();
  return revision();
});
app.post('/api/state', (req, res) => {
  if (!validState(req.body)) return res.status(400).json({ error: 'Ungültige Turnierdaten.' });
  const nextRevision = save(req.body);
  if (nextRevision === null) return res.status(409).json({ error: 'Der Stand wurde auf einem anderen Gerät geändert. Bitte neu laden.' });
  res.json({ success: true, revision: nextRevision });
});
app.get('/health', (_req, res) => { db.prepare('SELECT 1').get(); res.json({ status: 'ok', db: 'connected' }); });
app.use(express.static(path.join(__dirname, 'public')));
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ error: 'Speichern oder Laden fehlgeschlagen.' });
});
const server = app.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log(`Turnierpult listening on ${server.address().port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => { db.close(); process.exit(0); }));
