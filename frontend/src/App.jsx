import React, { useEffect, useMemo, useState } from 'react'
import { Plus, Search, MoreHorizontal, CalendarDays, LayoutGrid, Pencil, Trash2, X, Check, PanelLeft, Sparkles } from 'lucide-react'
const API = 'https://trello-clone-backend-7d19.onrender.com/api'
const labels = ['General', 'Work', 'Learning', 'Urgent', 'Done']
const emptyForm = { title: '', description: '', label: 'General', due_date: '' }

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data
}

export default function App() {
  const [boards, setBoards] = useState([])
  const [board, setBoard] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All labels')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [activeList, setActiveList] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)

  async function loadBoards(preferredId) {
    const list = await api('/boards')
    setBoards(list)
    const chosen = list.find(b => b.id === (preferredId || board?.id)) || list[0]
    if (chosen) setBoard(await api(`/boards/${chosen.id}`))
    else setBoard(null)
  }

  useEffect(() => {
    loadBoards().catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [])

  async function refresh(id = board?.id) {
    if (id) setBoard(await api(`/boards/${id}`))
    setBoards(await api('/boards'))
  }

  async function createBoard() {
    const name = prompt('Enter a name for your new board:')
    if (!name?.trim()) return
    try { const created = await api('/boards', { method: 'POST', body: JSON.stringify({ name }) }); await loadBoards(created.id) }
    catch (e) { setError(e.message) }
  }

  async function renameBoard() {
    const name = prompt('Rename board:', board.name)
    if (!name?.trim()) return
    try { await api(`/boards/${board.id}`, { method: 'PATCH', body: JSON.stringify({ name }) }); await refresh() }
    catch (e) { setError(e.message) }
  }

  async function deleteBoard() {
    if (!confirm(`Delete "${board.name}" and all its tasks?`)) return
    try { await api(`/boards/${board.id}`, { method: 'DELETE' }); setBoard(null); await loadBoards() }
    catch (e) { setError(e.message) }
  }

  function openNewCard(listId) {
    setActiveList(listId); setForm(emptyForm); setModal({ type: 'new' })
  }
  function openEditCard(card) {
    setActiveList(card.list_id)
    setForm({ title: card.title, description: card.description || '', label: card.label || 'General', due_date: card.due_date || '', id: card.id })
    setModal({ type: 'edit' })
  }

  async function saveCard(e) {
    e.preventDefault()
    if (!form.title.trim()) return setError('Please enter a task title.')
    try {
      if (modal.type === 'new') {
        await api(`/boards/${board.id}/cards`, { method: 'POST', body: JSON.stringify({ ...form, list_id: activeList }) })
      } else {
        await api(`/cards/${form.id}`, { method: 'PATCH', body: JSON.stringify(form) })
      }
      setModal(null); setError(''); await refresh()
    } catch (e) { setError(e.message) }
  }

  async function removeCard(cardId) {
    if (!confirm('Delete this task?')) return
    try { await api(`/cards/${cardId}`, { method: 'DELETE' }); await refresh() }
    catch (e) { setError(e.message) }
  }

  async function moveCard(card, targetListId) {
    if (card.list_id === targetListId) return
    try {
      await api(`/cards/${card.id}`, { method: 'PATCH', body: JSON.stringify({ list_id: targetListId }) })
      await refresh()
    } catch (e) { setError(e.message) }
  }

  const visibleCount = useMemo(() => board?.lists.reduce((n, l) => n + l.cards.filter(c => {
    const matchesQuery = `${c.title} ${c.description}`.toLowerCase().includes(query.toLowerCase())
    const matchesLabel = filter === 'All labels' || c.label === filter
    return matchesQuery && matchesLabel
  }).length, 0) || 0, [board, query, filter])

  if (loading) return <div className="center-state"><div className="spinner" />Loading your workspace…</div>

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><LayoutGrid size={19}/></div><span>taskflow</span></div>
      <div className="workspace-label"><span>WORKSPACE</span><MoreHorizontal size={17}/></div>
      <button className="nav-item active"><PanelLeft size={17}/> Boards</button>
      <div className="board-heading"><span>YOUR BOARDS</span><button onClick={createBoard} title="Create board"><Plus size={16}/></button></div>
      <div className="board-list">
        {boards.map(b => <button key={b.id} className={`board-link ${board?.id === b.id ? 'selected' : ''}`} onClick={async () => { try { setBoard(await api(`/boards/${b.id}`)); setError('') } catch(e) { setError(e.message) } }}><span className="board-dot"/> {b.name}</button>)}
        {!boards.length && <p className="muted small">No boards yet.</p>}
      </div>
      <button className="create-board" onClick={createBoard}><Plus size={16}/> Create a board</button>
      <div className="sidebar-bottom"><div className="avatar">P</div><div><strong>Workspace member</strong><small>Personal workspace</small></div></div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="breadcrumb">Workspace <span>/</span> <strong>{board?.name || 'Boards'}</strong></div>
        <div className="top-actions"><div className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search tasks..." /></div><div className="avatar small-avatar">P</div></div>
      </header>

      {error && <div className="error-banner">{error}<button onClick={() => setError('')}><X size={15}/></button></div>}

      {!board ? <section className="empty-workspace"><div className="empty-icon"><LayoutGrid size={28}/></div><h2>Your workspace is ready</h2><p>Create your first board to start organising tasks.</p><button className="primary" onClick={createBoard}><Plus size={16}/> Create board</button></section> :
      <>
        <section className="board-header">
          <div><div className="eyebrow"><Sparkles size={13}/> PROJECT WORKSPACE</div><h1>{board.name}</h1><p>Plan clearly. Work together. Get things done.</p></div>
          <div className="board-actions"><span className="task-count">{visibleCount} tasks</span><button className="icon-button" onClick={renameBoard} title="Rename board"><Pencil size={16}/></button><div className="menu-wrap"><button className="icon-button" onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal size={18}/></button>{menuOpen && <div className="dropdown"><button onClick={() => {setMenuOpen(false); renameBoard()}}>Rename board</button><button className="danger-text" onClick={() => {setMenuOpen(false); deleteBoard()}}>Delete board</button></div>}</div></div>
        </section>

        <div className="toolbar"><div className="filter-label">Showing <strong>{filter === 'All labels' ? 'all tasks' : filter}</strong></div><select value={filter} onChange={e => setFilter(e.target.value)}><option>All labels</option>{labels.map(l => <option key={l}>{l}</option>)}</select></div>

        <section className="board-columns">
          {board.lists.map(list => {
            const cards = list.cards.filter(c => `${c.title} ${c.description}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'All labels' || c.label === filter))
            return <div className="column" key={list.id} onDragOver={e => e.preventDefault()} onDrop={e => { const raw = e.dataTransfer.getData('text/plain'); if (raw) moveCard(JSON.parse(raw), list.id) }}>
              <div className="column-header"><div className="column-title"><span className={`status-dot ${list.name.toLowerCase().replaceAll(' ','-')}`}/><h3>{list.name}</h3><span className="count">{cards.length}</span></div><button className="subtle-icon" onClick={() => openNewCard(list.id)}><Plus size={17}/></button></div>
              <div className="cards">
                {cards.map(card => <article className="task-card" key={card.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', JSON.stringify(card))}>
                  <div className="card-top"><span className={`label label-${(card.label || 'General').toLowerCase()}`}>{card.label || 'General'}</span><button className="subtle-icon" onClick={() => openEditCard(card)} title="Edit task"><MoreHorizontal size={17}/></button></div>
                  <h4>{card.title}</h4>
                  {card.description && <p className="card-description">{card.description}</p>}
                  {card.due_date && <div className="due-date"><CalendarDays size={13}/> {card.due_date}</div>}
                  <div className="card-footer"><span className="mini-avatar">P</span><button className="delete-card" onClick={() => removeCard(card.id)} title="Delete task"><Trash2 size={13}/></button></div>
                </article>)}
                {!cards.length && <div className="column-empty">{query || filter !== 'All labels' ? 'No matching tasks' : 'No tasks here yet'}</div>}
              </div>
              <button className="add-card" onClick={() => openNewCard(list.id)}><Plus size={16}/> Add a task</button>
            </div>
          })}
        </section>
      </>}
      <footer className="footer-note">TaskFlow prototype <span>•</span> Your changes are saved automatically</footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setModal(null)}}>
      <form className="modal" onSubmit={saveCard}>
        <div className="modal-heading"><div><span className="eyebrow">TASK DETAILS</span><h2>{modal.type === 'new' ? 'Create a task' : 'Edit task'}</h2></div><button type="button" className="icon-button" onClick={() => setModal(null)}><X size={18}/></button></div>
        <label>Task title<input autoFocus value={form.title} onChange={e => setForm({...form, title:e.target.value})} placeholder="e.g. Design the dashboard" /></label>
        <label>Description<textarea value={form.description} onChange={e => setForm({...form, description:e.target.value})} placeholder="Add a few details..." rows="3"/></label>
        <div className="form-row"><label>Label<select value={form.label} onChange={e => setForm({...form, label:e.target.value})}>{labels.map(l => <option key={l}>{l}</option>)}</select></label><label>Due date<input type="date" value={form.due_date} onChange={e => setForm({...form, due_date:e.target.value})}/></label></div>
        <div className="modal-actions"><button type="button" className="secondary" onClick={() => setModal(null)}>Cancel</button><button className="primary" type="submit"><Check size={16}/>{modal.type === 'new' ? 'Create task' : 'Save changes'}</button></div>
      </form>
    </div>}
  </div>
}
