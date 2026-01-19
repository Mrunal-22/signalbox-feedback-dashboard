CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT,
  text TEXT,
  sentiment TEXT,
  theme TEXT,
  urgency TEXT,
  timestamp TEXT
);
