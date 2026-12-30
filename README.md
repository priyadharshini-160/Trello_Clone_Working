# Trello Clone – Working Prototype

A clean-room Trello-inspired task board prototype built with:
- React + Vite (frontend)
- Python Flask REST API (backend)
- SQLite (persistent storage)

## Features
- Create, rename and delete boards
- Create, edit and delete task cards
- Move cards between To Do, Doing and Done by dragging
- Add descriptions, labels and due dates
- Search tasks by title or description
- Filter tasks by label
- Data persists in SQLite after refresh
- Basic empty, loading and error states

## Requirements
- Python 3.10+
- Node.js 18+

## Run the backend (Terminal 1)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
py app.py
```
Backend runs at http://127.0.0.1:5000

## Run the frontend (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (usually http://localhost:5173).

## Notes
- This is a working prototype, not a complete production-grade Trello replacement.
- It uses original implementation code and does not include Trello source code or compiled assets.
- SQLite database is created automatically at `backend/trello_clone.db`.
- Keep both terminals running while using the app.
