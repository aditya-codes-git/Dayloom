CREATE TABLE workspace (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL CHECK (json_valid(data))
);
INSERT INTO workspace VALUES (1, '{"tasks":[],"projects":[],"blocks":[],"habits":[]}');
PRAGMA user_version = 1;
