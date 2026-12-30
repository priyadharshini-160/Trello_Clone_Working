from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
from pathlib import Path
from datetime import datetime

app = Flask(__name__)
CORS(app)
DB_PATH = Path(__file__).with_name("trello_clone.db")
DEFAULT_LISTS = ["To Do", "Doing", "Done"]

def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with db() as con:
        con.execute("""CREATE TABLE IF NOT EXISTS boards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""")
        con.execute("""CREATE TABLE IF NOT EXISTS lists (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            position INTEGER NOT NULL,
            FOREIGN KEY(board_id) REFERENCES boards(id) ON DELETE CASCADE
        )""")
        con.execute("""CREATE TABLE IF NOT EXISTS cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL,
            list_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            label TEXT DEFAULT 'General',
            due_date TEXT DEFAULT '',
            position INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY(board_id) REFERENCES boards(id) ON DELETE CASCADE,
            FOREIGN KEY(list_id) REFERENCES lists(id) ON DELETE CASCADE
        )""")
        count = con.execute("SELECT COUNT(*) FROM boards").fetchone()[0]
        if count == 0:
            cur = con.execute("INSERT INTO boards(name, created_at) VALUES (?, ?)",
                               ("My First Board", datetime.now().isoformat(timespec="seconds")))
            board_id = cur.lastrowid
            list_ids = []
            for i, name in enumerate(DEFAULT_LISTS):
                c = con.execute("INSERT INTO lists(board_id, name, position) VALUES (?, ?, ?)",
                                (board_id, name, i))
                list_ids.append(c.lastrowid)
            samples = [
                (list_ids[0], "Explore the board", "Create, edit and move cards between lists.", "Learning", ""),
                (list_ids[1], "Plan the prototype", "Review the features and split the work.", "Work", ""),
                (list_ids[2], "Launch a first version", "Run the app locally and test the main flow.", "Done", "")
            ]
            for i, item in enumerate(samples):
                con.execute("""INSERT INTO cards(board_id, list_id, title, description, label, due_date, position, created_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                            (board_id, *item, i, datetime.now().isoformat(timespec="seconds")))

def board_payload(con, board):
    lists = con.execute("SELECT * FROM lists WHERE board_id=? ORDER BY position, id", (board["id"],)).fetchall()
    result_lists = []
    for lst in lists:
        cards = con.execute("SELECT * FROM cards WHERE list_id=? ORDER BY position, id", (lst["id"],)).fetchall()
        result_lists.append({"id": lst["id"], "name": lst["name"], "cards": [dict(c) for c in cards]})
    return {"id": board["id"], "name": board["name"], "lists": result_lists}

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "message": "Trello Clone API is running"})

@app.get("/api/boards")
def get_boards():
    with db() as con:
        boards = con.execute("SELECT * FROM boards ORDER BY id").fetchall()
        return jsonify([{"id": b["id"], "name": b["name"]} for b in boards])

@app.post("/api/boards")
def create_board():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Board name cannot be empty."}), 400
    with db() as con:
        cur = con.execute("INSERT INTO boards(name, created_at) VALUES (?, ?)",
                           (name, datetime.now().isoformat(timespec="seconds")))
        board_id = cur.lastrowid
        for i, list_name in enumerate(DEFAULT_LISTS):
            con.execute("INSERT INTO lists(board_id, name, position) VALUES (?, ?, ?)",
                        (board_id, list_name, i))
        board = con.execute("SELECT * FROM boards WHERE id=?", (board_id,)).fetchone()
        return jsonify(board_payload(con, board)), 201

@app.get("/api/boards/<int:board_id>")
def get_board(board_id):
    with db() as con:
        board = con.execute("SELECT * FROM boards WHERE id=?", (board_id,)).fetchone()
        if not board:
            return jsonify({"error": "Board not found."}), 404
        return jsonify(board_payload(con, board))

@app.patch("/api/boards/<int:board_id>")
def rename_board(board_id):
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Board name cannot be empty."}), 400
    with db() as con:
        cur = con.execute("UPDATE boards SET name=? WHERE id=?", (name, board_id))
        if cur.rowcount == 0:
            return jsonify({"error": "Board not found."}), 404
        board = con.execute("SELECT * FROM boards WHERE id=?", (board_id,)).fetchone()
        return jsonify(board_payload(con, board))

@app.delete("/api/boards/<int:board_id>")
def delete_board(board_id):
    with db() as con:
        con.execute("PRAGMA foreign_keys = ON")
        cur = con.execute("DELETE FROM boards WHERE id=?", (board_id,))
        if cur.rowcount == 0:
            return jsonify({"error": "Board not found."}), 404
        return jsonify({"message": "Board deleted."})

@app.post("/api/boards/<int:board_id>/cards")
def create_card(board_id):
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    list_id = data.get("list_id")
    if not title:
        return jsonify({"error": "Task title cannot be empty."}), 400
    with db() as con:
        target = con.execute("SELECT * FROM lists WHERE id=? AND board_id=?", (list_id, board_id)).fetchone()
        if not target:
            return jsonify({"error": "Choose a valid list."}), 400
        position = con.execute("SELECT COALESCE(MAX(position), -1)+1 FROM cards WHERE list_id=?", (list_id,)).fetchone()[0]
        cur = con.execute("""INSERT INTO cards(board_id,list_id,title,description,label,due_date,position,created_at)
                             VALUES(?,?,?,?,?,?,?,?)""",
                          (board_id, list_id, title, data.get("description","").strip(),
                           data.get("label","General"), data.get("due_date",""), position,
                           datetime.now().isoformat(timespec="seconds")))
        card = con.execute("SELECT * FROM cards WHERE id=?", (cur.lastrowid,)).fetchone()
        return jsonify(dict(card)), 201

@app.patch("/api/cards/<int:card_id>")
def update_card(card_id):
    data = request.get_json(silent=True) or {}
    allowed = {"title", "description", "label", "due_date", "list_id", "position"}
    updates = {k: v for k, v in data.items() if k in allowed}
    if "title" in updates and not str(updates["title"]).strip():
        return jsonify({"error": "Task title cannot be empty."}), 400
    if not updates:
        return jsonify({"error": "No valid fields supplied."}), 400
    with db() as con:
        card = con.execute("SELECT * FROM cards WHERE id=?", (card_id,)).fetchone()
        if not card:
            return jsonify({"error": "Task not found."}), 404
        if "title" in updates:
            updates["title"] = updates["title"].strip()
        assignments = ", ".join(f"{key}=?" for key in updates)
        con.execute(f"UPDATE cards SET {assignments} WHERE id=?", (*updates.values(), card_id))
        updated = con.execute("SELECT * FROM cards WHERE id=?", (card_id,)).fetchone()
        return jsonify(dict(updated))

@app.delete("/api/cards/<int:card_id>")
def delete_card(card_id):
    with db() as con:
        cur = con.execute("DELETE FROM cards WHERE id=?", (card_id,))
        if cur.rowcount == 0:
            return jsonify({"error": "Task not found."}), 404
        return jsonify({"message": "Task deleted."})

@app.get("/api/boards/<int:board_id>/export")
def export_board(board_id):
    with db() as con:
        board = con.execute("SELECT * FROM boards WHERE id=?", (board_id,)).fetchone()
        if not board:
            return jsonify({"error": "Board not found."}), 404
        return jsonify(board_payload(con, board))

init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)