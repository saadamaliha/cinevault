import { useState, useEffect } from "react";

// ── In-memory data stores ─────────────────────────────────────────────────────

class MovieStore {
  constructor() {
    this.byId = new Map();
    this.byDate = new Map();
    this.heap = []; // min-heap by rtScore
  }
  _heapInsert(movie) {
    this.heap.push(movie);
    let i = this.heap.length - 1;
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.heap[i].rtScore < this.heap[p].rtScore) {
        [this.heap[i], this.heap[p]] = [this.heap[p], this.heap[i]];
        i = p;
      } else break;
    }
  }
  _heapRemoveMin() {
    if (!this.heap.length) return null;
    const min = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length) {
      this.heap[0] = last;
      let i = 0;
      while (true) {
        let s = i, l = 2*i+1, r = 2*i+2;
        if (l < this.heap.length && this.heap[l].rtScore < this.heap[s].rtScore) s = l;
        if (r < this.heap.length && this.heap[r].rtScore < this.heap[s].rtScore) s = r;
        if (s === i) break;
        [this.heap[i], this.heap[s]] = [this.heap[s], this.heap[i]];
        i = s;
      }
    }
    return min;
  }
  add(movie) {
    this.byId.set(movie.id, movie);
    this.byDate.set(movie.releaseDate, movie);
    if (movie.isAvailable) this._heapInsert(movie);
  }
  findById(id) { return this.byId.get(id) || null; }
  findByDate(date) { return this.byDate.get(date) || null; }
  markAvailable(id) {
    const m = this.byId.get(id);
    if (m && !m.isAvailable) { m.isAvailable = true; this._heapInsert(m); }
  }
  markUnavailable(id) {
    const m = this.byId.get(id);
    if (m) {
      m.isAvailable = false;
      this.heap = this.heap.filter(h => h.id !== id);
      // re-heapify
      const tmp = [...this.heap]; this.heap = [];
      tmp.forEach(x => this._heapInsert(x));
    }
  }
  findLeastRated() { return this.heap[0] || null; }
  removeLeastRated() {
    const m = this._heapRemoveMin();
    if (m) { m.isAvailable = false; }
    return m;
  }
  allByDate() {
    return [...this.byId.values()].sort((a,b) => a.releaseDate - b.releaseDate);
  }
}

class CustomerStore {
  constructor() { this.map = new Map(); }
  add(c) { this.map.set(c.creditCard, { ...c, wishlist: [] }); }
  find(cc) { return this.map.get(cc) || null; }
  remove(cc) { this.map.delete(cc); }
  updateEmail(cc, email) { const c = this.map.get(cc); if (c) c.email = email; }
  updateName(cc, name) { const c = this.map.get(cc); if (c) c.name = name; }
  addToWishlist(cc, movie) {
    const c = this.map.get(cc);
    if (!c) return false;
    if (!movie.isAvailable) return "unavailable";
    if (c.wishlist.length >= 20) return "full";
    c.wishlist.push(movie);
    return true;
  }
  all() { return [...this.map.values()].sort((a,b) => a.creditCard - b.creditCard); }
}

// ── Seed data ─────────────────────────────────────────────────────────────────
const SEED_MOVIES = [
  { title: "The Shawshank Redemption", releaseDate: 19940914, id: 10001, rtScore: 91, isAvailable: true },
  { title: "The Godfather", releaseDate: 19720324, id: 10002, rtScore: 97, isAvailable: true },
  { title: "The Dark Knight", releaseDate: 20080718, id: 10003, rtScore: 94, isAvailable: true },
  { title: "Pulp Fiction", releaseDate: 19941014, id: 10004, rtScore: 92, isAvailable: false },
  { title: "Forrest Gump", releaseDate: 19940706, id: 10005, rtScore: 71, isAvailable: true },
  { title: "Inception", releaseDate: 20100716, id: 10006, rtScore: 87, isAvailable: true },
  { title: "Parasite", releaseDate: 20190530, id: 10007, rtScore: 99, isAvailable: true },
];
const SEED_CUSTOMERS = [
  { name: "Alice Smith", creditCard: 12345678, email: "alice@email.com" },
  { name: "Bob Jones", creditCard: 87654321, email: "bob@email.com" },
];

// ── Icons (inline SVG) ────────────────────────────────────────────────────────
const Icon = ({ name, size = 16 }) => {
  const icons = {
    film: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="2" y1="17" x2="7" y2="17"/></svg>,
    users: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    plus: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    search: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    star: <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
    trash: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>,
    list: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
    heart: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>,
    check: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
    x: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    chevron: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>,
    award: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>,
  };
  return icons[name] || null;
};

// ── Score badge ───────────────────────────────────────────────────────────────
const ScoreBadge = ({ score }) => {
  const color = score >= 90 ? "#22c55e" : score >= 70 ? "#f59e0b" : "#ef4444";
  return (
    <span style={{ background: color, color: "#fff", fontWeight: 700, fontSize: 11, padding: "2px 7px", borderRadius: 20, fontFamily: "monospace", letterSpacing: 1 }}>
      {score}%
    </span>
  );
};

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [movieStore] = useState(() => {
    const s = new MovieStore();
    SEED_MOVIES.forEach(m => s.add({ ...m }));
    return s;
  });
  const [customerStore] = useState(() => {
    const s = new CustomerStore();
    SEED_CUSTOMERS.forEach(c => s.add({ ...c }));
    return s;
  });

  const [tab, setTab] = useState("movies"); // "movies" | "customers"
  const [moviePanel, setMoviePanel] = useState("list"); // list | add | find | leastRated
  const [customerPanel, setCustomerPanel] = useState("list"); // list | add | find | wishlist
  const [, forceUpdate] = useState(0);
  const refresh = () => forceUpdate(n => n + 1);

  // Movie form state
  const [mForm, setMForm] = useState({ title: "", releaseDate: "", id: "", rtScore: "", isAvailable: true });
  const [mFindId, setMFindId] = useState("");
  const [mFindDate, setMFindDate] = useState("");
  const [foundMovie, setFoundMovie] = useState(null);
  const [mMsg, setMMsg] = useState(null);

  // Customer form state
  const [cForm, setCForm] = useState({ name: "", creditCard: "", email: "" });
  const [cFindCC, setCFindCC] = useState("");
  const [foundCustomer, setFoundCustomer] = useState(null);
  const [cMsg, setCMsg] = useState(null);
  const [wCC, setWCC] = useState("");
  const [wMovieId, setWMovieId] = useState("");

  const msg = (setter, text, type = "ok") => { setter({ text, type }); setTimeout(() => setter(null), 3200); };

  // ── Movie handlers ──
  const handleAddMovie = () => {
    if (!mForm.title || !mForm.releaseDate || !mForm.id || !mForm.rtScore) return msg(setMMsg, "Fill in all fields.", "err");
    const id = parseInt(mForm.id), rt = parseInt(mForm.rtScore), rd = parseInt(mForm.releaseDate);
    if (isNaN(id) || id < 10000) return msg(setMMsg, "ID must be 5+ digits.", "err");
    if (isNaN(rt) || rt < 0 || rt > 100) return msg(setMMsg, "RT Score must be 0–100.", "err");
    if (movieStore.findById(id)) return msg(setMMsg, "Movie ID already exists.", "err");
    movieStore.add({ title: mForm.title, releaseDate: rd, id, rtScore: rt, isAvailable: mForm.isAvailable });
    setMForm({ title: "", releaseDate: "", id: "", rtScore: "", isAvailable: true });
    msg(setMMsg, `"${mForm.title}" added!`);
    refresh();
  };

  const handleFindById = () => {
    const m = movieStore.findById(parseInt(mFindId));
    setFoundMovie(m);
    if (!m) msg(setMMsg, "No movie found with that ID.", "err");
  };

  // ── Customer handlers ──
  const handleAddCustomer = () => {
    if (!cForm.name || !cForm.creditCard || !cForm.email) return msg(setCMsg, "Fill in all fields.", "err");
    const cc = parseInt(cForm.creditCard);
    if (customerStore.find(cc)) return msg(setCMsg, "Credit card already registered.", "err");
    customerStore.add({ name: cForm.name, creditCard: cc, email: cForm.email });
    setCForm({ name: "", creditCard: "", email: "" });
    msg(setCMsg, `${cForm.name} added!`);
    refresh();
  };

  const handleFindCustomer = () => {
    const c = customerStore.find(parseInt(cFindCC));
    setFoundCustomer(c || null);
    if (!c) msg(setCMsg, "Customer not found.", "err");
  };

  const handleAddWishlist = () => {
    const c = customerStore.find(parseInt(wCC));
    if (!c) return msg(setCMsg, "Customer not found.", "err");
    const m = movieStore.findById(parseInt(wMovieId));
    if (!m) return msg(setCMsg, "Movie not found.", "err");
    const r = customerStore.addToWishlist(parseInt(wCC), m);
    if (r === true) { msg(setCMsg, `"${m.title}" added to ${c.name}'s wishlist!`); refresh(); }
    else if (r === "unavailable") msg(setCMsg, "Movie is unavailable.", "err");
    else if (r === "full") msg(setCMsg, "Wishlist is full (20 max).", "err");
  };

  const handleRemoveWishlistItem = (cc, idx) => {
    const c = customerStore.find(cc);
    if (c) { c.wishlist.splice(idx, 1); refresh(); }
  };

  const leastRated = movieStore.findLeastRated();
  const allMovies = movieStore.allByDate();
  const allCustomers = customerStore.all();

  const formatDate = (d) => {
    const s = String(d);
    if (s.length !== 8) return d;
    return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6)}`;
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const S = {
    app: { minHeight: "100vh", background: "#0a0a0f", color: "#e8e6f0", fontFamily: "'Georgia', 'Times New Roman', serif", display: "flex", flexDirection: "column" },
    header: { background: "linear-gradient(135deg, #1a0a2e 0%, #0d0d1a 100%)", borderBottom: "1px solid #2a1f4a", padding: "18px 32px", display: "flex", alignItems: "center", gap: 16 },
    logo: { fontSize: 22, fontWeight: 700, letterSpacing: 3, color: "#c084fc", textTransform: "uppercase", fontFamily: "monospace" },
    subtitle: { fontSize: 11, color: "#7c6fa0", letterSpacing: 4, textTransform: "uppercase", marginTop: 2 },
    body: { display: "flex", flex: 1 },
    sidebar: { width: 200, background: "#0f0f1a", borderRight: "1px solid #1e1a2e", padding: "24px 0" },
    sideSection: { marginBottom: 8 },
    sideSectionLabel: { fontSize: 9, letterSpacing: 3, color: "#4a3f6b", textTransform: "uppercase", padding: "0 20px", marginBottom: 8, fontFamily: "monospace" },
    sideBtn: (active) => ({ display: "flex", alignItems: "center", gap: 10, width: "100%", background: active ? "linear-gradient(90deg, #2d1b4e, #1a1030)" : "transparent", border: "none", borderLeft: active ? "3px solid #a855f7" : "3px solid transparent", color: active ? "#e2d9f3" : "#7c6fa0", padding: "10px 20px 10px 17px", cursor: "pointer", fontSize: 13, fontFamily: "inherit", transition: "all .15s", textAlign: "left" }),
    main: { flex: 1, padding: "28px 32px", overflowY: "auto" },
    panelTitle: { fontSize: 20, fontWeight: 700, color: "#c084fc", marginBottom: 20, letterSpacing: 1, display: "flex", alignItems: "center", gap: 10 },
    card: { background: "#12101e", border: "1px solid #1e1a2e", borderRadius: 10, padding: 20, marginBottom: 14 },
    label: { fontSize: 11, letterSpacing: 2, color: "#7c6fa0", textTransform: "uppercase", marginBottom: 5, display: "block", fontFamily: "monospace" },
    input: { width: "100%", background: "#0a0a14", border: "1px solid #2a2040", borderRadius: 6, color: "#e8e6f0", padding: "9px 12px", fontSize: 14, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
    row: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 },
    btn: (variant = "primary") => ({
      background: variant === "primary" ? "linear-gradient(135deg, #7c3aed, #a855f7)" : variant === "danger" ? "linear-gradient(135deg, #dc2626, #ef4444)" : variant === "ghost" ? "transparent" : "#1e1a2e",
      border: variant === "ghost" ? "1px solid #2a2040" : "none",
      color: "#fff", borderRadius: 7, padding: "9px 18px", cursor: "pointer", fontSize: 13, fontFamily: "inherit", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 7, transition: "opacity .15s",
    }),
    movieRow: { display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: "#0e0c1a", borderRadius: 8, marginBottom: 8, border: "1px solid #1a1630" },
    movieTitle: { fontWeight: 700, fontSize: 14, flex: 1, color: "#ddd6f3" },
    badge: (avail) => ({ fontSize: 10, padding: "2px 8px", borderRadius: 12, background: avail ? "#14532d" : "#450a0a", color: avail ? "#86efac" : "#fca5a5", fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }),
    toast: (type) => ({ position: "fixed", bottom: 24, right: 24, background: type === "err" ? "#450a0a" : "#14532d", border: `1px solid ${type === "err" ? "#ef4444" : "#22c55e"}`, color: type === "err" ? "#fca5a5" : "#86efac", padding: "10px 18px", borderRadius: 8, fontSize: 13, zIndex: 999, display: "flex", alignItems: "center", gap: 8 }),
    divider: { borderColor: "#1e1a2e", margin: "18px 0" },
    metaText: { fontSize: 12, color: "#6b5f8a" },
  };

  const MOVIE_PANELS = [
    { id: "list", label: "All Movies", icon: "list" },
    { id: "add", label: "Add Movie", icon: "plus" },
    { id: "find", label: "Find Movie", icon: "search" },
    { id: "leastRated", label: "Least Rated", icon: "award" },
  ];
  const CUSTOMER_PANELS = [
    { id: "list", label: "All Customers", icon: "list" },
    { id: "add", label: "Add Customer", icon: "plus" },
    { id: "find", label: "Find Customer", icon: "search" },
    { id: "wishlist", label: "Wishlist", icon: "heart" },
  ];

  return (
    <div style={S.app}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <div style={S.logo}>🎬 CineVault</div>
          <div style={S.subtitle}>Movie Archive & Customer Manager</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
          <span style={{ fontSize: 12, color: "#7c6fa0", background: "#1a1030", padding: "5px 12px", borderRadius: 20, fontFamily: "monospace" }}>{allMovies.length} movies</span>
          <span style={{ fontSize: 12, color: "#7c6fa0", background: "#1a1030", padding: "5px 12px", borderRadius: 20, fontFamily: "monospace" }}>{allCustomers.length} customers</span>
        </div>
      </div>

      <div style={S.body}>
        {/* Sidebar */}
        <div style={S.sidebar}>
          <div style={S.sideSection}>
            <div style={S.sideSectionLabel}>Movies</div>
            {MOVIE_PANELS.map(p => (
              <button key={p.id} style={S.sideBtn(tab === "movies" && moviePanel === p.id)}
                onClick={() => { setTab("movies"); setMoviePanel(p.id); setFoundMovie(null); setMMsg(null); }}>
                <Icon name={p.icon} size={14} />{p.label}
              </button>
            ))}
          </div>
          <div style={{ borderTop: "1px solid #1e1a2e", margin: "12px 0" }} />
          <div style={S.sideSection}>
            <div style={S.sideSectionLabel}>Customers</div>
            {CUSTOMER_PANELS.map(p => (
              <button key={p.id} style={S.sideBtn(tab === "customers" && customerPanel === p.id)}
                onClick={() => { setTab("customers"); setCustomerPanel(p.id); setFoundCustomer(null); setCMsg(null); }}>
                <Icon name={p.icon} size={14} />{p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main content */}
        <div style={S.main}>
          {/* ── MOVIE PANELS ── */}
          {tab === "movies" && moviePanel === "list" && (
            <>
              <div style={S.panelTitle}><Icon name="film" size={20} /> All Movies by Release Date</div>
              {allMovies.length === 0 && <p style={S.metaText}>No movies in archive.</p>}
              {allMovies.map(m => (
                <div key={m.id} style={S.movieRow}>
                  <div style={S.movieTitle}>{m.title}</div>
                  <span style={S.metaText}>{formatDate(m.releaseDate)}</span>
                  <ScoreBadge score={m.rtScore} />
                  <span style={S.badge(m.isAvailable)}>{m.isAvailable ? "Available" : "Unavailable"}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {!m.isAvailable
                      ? <button style={{ ...S.btn("ghost"), padding: "4px 10px", fontSize: 11 }} onClick={() => { movieStore.markAvailable(m.id); refresh(); }}>Mark Available</button>
                      : <button style={{ ...S.btn("ghost"), padding: "4px 10px", fontSize: 11 }} onClick={() => { movieStore.markUnavailable(m.id); refresh(); }}>Mark Unavailable</button>}
                  </div>
                </div>
              ))}
            </>
          )}

          {tab === "movies" && moviePanel === "add" && (
            <>
              <div style={S.panelTitle}><Icon name="plus" size={20} /> Add New Movie</div>
              <div style={S.card}>
                <div style={S.row}>
                  <div>
                    <label style={S.label}>Title</label>
                    <input style={S.input} placeholder="Movie title" value={mForm.title} onChange={e => setMForm(f => ({ ...f, title: e.target.value }))} />
                  </div>
                  <div>
                    <label style={S.label}>Release Date (yyyymmdd)</label>
                    <input style={S.input} placeholder="20231201" value={mForm.releaseDate} onChange={e => setMForm(f => ({ ...f, releaseDate: e.target.value }))} />
                  </div>
                </div>
                <div style={S.row}>
                  <div>
                    <label style={S.label}>Movie ID (5+ digits)</label>
                    <input style={S.input} placeholder="10008" value={mForm.id} onChange={e => setMForm(f => ({ ...f, id: e.target.value }))} />
                  </div>
                  <div>
                    <label style={S.label}>RT Score (0–100)</label>
                    <input style={S.input} placeholder="85" value={mForm.rtScore} onChange={e => setMForm(f => ({ ...f, rtScore: e.target.value }))} />
                  </div>
                </div>
                <div style={{ marginBottom: 18, display: "flex", alignItems: "center", gap: 10 }}>
                  <input type="checkbox" id="avail" checked={mForm.isAvailable} onChange={e => setMForm(f => ({ ...f, isAvailable: e.target.checked }))} style={{ accentColor: "#a855f7", width: 16, height: 16 }} />
                  <label htmlFor="avail" style={{ ...S.label, margin: 0 }}>Available now</label>
                </div>
                <button style={S.btn("primary")} onClick={handleAddMovie}><Icon name="plus" size={14} /> Add Movie</button>
              </div>
            </>
          )}

          {tab === "movies" && moviePanel === "find" && (
            <>
              <div style={S.panelTitle}><Icon name="search" size={20} /> Find Movie</div>
              <div style={S.card}>
                <label style={S.label}>Find by ID</label>
                <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                  <input style={{ ...S.input, flex: 1 }} placeholder="Movie ID" value={mFindId} onChange={e => setMFindId(e.target.value)} />
                  <button style={S.btn()} onClick={handleFindById}><Icon name="search" size={14} /></button>
                </div>
                <label style={S.label}>Find by Release Date</label>
                <div style={{ display: "flex", gap: 10 }}>
                  <input style={{ ...S.input, flex: 1 }} placeholder="yyyymmdd" value={mFindDate} onChange={e => setMFindDate(e.target.value)} />
                  <button style={S.btn()} onClick={() => { const m = movieStore.findByDate(parseInt(mFindDate)); setFoundMovie(m); if (!m) msg(setMMsg, "No movie found.", "err"); }}><Icon name="search" size={14} /></button>
                </div>
              </div>
              {foundMovie && (
                <div style={{ ...S.card, borderColor: "#3b2070" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#ddd6f3", marginBottom: 8 }}>{foundMovie.title}</div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                    <span style={S.metaText}>📅 {formatDate(foundMovie.releaseDate)}</span>
                    <span style={S.metaText}>🆔 {foundMovie.id}</span>
                    <ScoreBadge score={foundMovie.rtScore} />
                    <span style={S.badge(foundMovie.isAvailable)}>{foundMovie.isAvailable ? "Available" : "Unavailable"}</span>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "movies" && moviePanel === "leastRated" && (
            <>
              <div style={S.panelTitle}><Icon name="award" size={20} /> Least Rated Available Movie</div>
              {leastRated ? (
                <div style={{ ...S.card, borderColor: "#7c3a3a" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#ddd6f3", marginBottom: 10 }}>{leastRated.title}</div>
                  <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 16 }}>
                    <span style={S.metaText}>📅 {formatDate(leastRated.releaseDate)}</span>
                    <span style={S.metaText}>🆔 {leastRated.id}</span>
                    <ScoreBadge score={leastRated.rtScore} />
                    <span style={S.badge(true)}>Available</span>
                  </div>
                  <button style={S.btn("danger")} onClick={() => { movieStore.removeLeastRated(); msg(setMMsg, `"${leastRated.title}" removed from available.`); refresh(); }}>
                    <Icon name="trash" size={14} /> Remove from Available
                  </button>
                </div>
              ) : (
                <div style={S.card}><p style={S.metaText}>No available movies in the archive.</p></div>
              )}
            </>
          )}

          {/* ── CUSTOMER PANELS ── */}
          {tab === "customers" && customerPanel === "list" && (
            <>
              <div style={S.panelTitle}><Icon name="users" size={20} /> All Customers</div>
              {allCustomers.length === 0 && <p style={S.metaText}>No customers registered.</p>}
              {allCustomers.map(c => (
                <div key={c.creditCard} style={S.movieRow}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: "#ddd6f3", marginBottom: 2 }}>{c.name}</div>
                    <div style={S.metaText}>{c.email}</div>
                  </div>
                  <span style={{ fontFamily: "monospace", fontSize: 12, color: "#a855f7" }}>CC: {c.creditCard}</span>
                  <span style={{ ...S.badge(true), background: "#1e1a2e", color: "#7c6fa0" }}>{c.wishlist.length} in wishlist</span>
                </div>
              ))}
            </>
          )}

          {tab === "customers" && customerPanel === "add" && (
            <>
              <div style={S.panelTitle}><Icon name="plus" size={20} /> Add New Customer</div>
              <div style={S.card}>
                <div style={S.row}>
                  <div>
                    <label style={S.label}>Full Name</label>
                    <input style={S.input} placeholder="Jane Doe" value={cForm.name} onChange={e => setCForm(f => ({ ...f, name: e.target.value }))} />
                  </div>
                  <div>
                    <label style={S.label}>Credit Card Number</label>
                    <input style={S.input} placeholder="12345678" value={cForm.creditCard} onChange={e => setCForm(f => ({ ...f, creditCard: e.target.value }))} />
                  </div>
                </div>
                <div style={{ marginBottom: 18 }}>
                  <label style={S.label}>Email</label>
                  <input style={S.input} placeholder="jane@example.com" value={cForm.email} onChange={e => setCForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <button style={S.btn("primary")} onClick={handleAddCustomer}><Icon name="plus" size={14} /> Add Customer</button>
              </div>
            </>
          )}

          {tab === "customers" && customerPanel === "find" && (
            <>
              <div style={S.panelTitle}><Icon name="search" size={20} /> Find Customer</div>
              <div style={S.card}>
                <label style={S.label}>Credit Card Number</label>
                <div style={{ display: "flex", gap: 10 }}>
                  <input style={{ ...S.input, flex: 1 }} placeholder="12345678" value={cFindCC} onChange={e => setCFindCC(e.target.value)} />
                  <button style={S.btn()} onClick={handleFindCustomer}><Icon name="search" size={14} /></button>
                </div>
              </div>
              {foundCustomer && (
                <div style={{ ...S.card, borderColor: "#3b2070" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: "#ddd6f3", marginBottom: 6 }}>{foundCustomer.name}</div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 10 }}>
                    <span style={S.metaText}>✉️ {foundCustomer.email}</span>
                    <span style={{ fontFamily: "monospace", fontSize: 12, color: "#a855f7" }}>CC: {foundCustomer.creditCard}</span>
                  </div>
                  {foundCustomer.wishlist.length > 0 && (
                    <>
                      <div style={{ ...S.label, marginTop: 12 }}>Wishlist</div>
                      {foundCustomer.wishlist.map((m, i) => (
                        <div key={i} style={{ ...S.movieRow, marginBottom: 6 }}>
                          <span style={{ flex: 1, fontSize: 13, color: "#ddd6f3" }}>{m.title}</span>
                          <ScoreBadge score={m.rtScore} />
                          <button style={{ ...S.btn("danger"), padding: "3px 9px", fontSize: 11 }} onClick={() => handleRemoveWishlistItem(foundCustomer.creditCard, i)}><Icon name="x" size={11} /></button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "customers" && customerPanel === "wishlist" && (
            <>
              <div style={S.panelTitle}><Icon name="heart" size={20} /> Add to Wishlist</div>
              <div style={S.card}>
                <div style={S.row}>
                  <div>
                    <label style={S.label}>Customer Credit Card</label>
                    <input style={S.input} placeholder="12345678" value={wCC} onChange={e => setWCC(e.target.value)} />
                  </div>
                  <div>
                    <label style={S.label}>Movie ID</label>
                    <input style={S.input} placeholder="10001" value={wMovieId} onChange={e => setWMovieId(e.target.value)} />
                  </div>
                </div>
                <button style={S.btn("primary")} onClick={handleAddWishlist}><Icon name="heart" size={14} /> Add to Wishlist</button>
              </div>
              <div style={{ ...S.card, background: "#0a0810" }}>
                <div style={S.label}>Available Movies (for reference)</div>
                {allMovies.filter(m => m.isAvailable).map(m => (
                  <div key={m.id} style={{ display: "flex", gap: 10, fontSize: 12, padding: "5px 0", borderBottom: "1px solid #1a1630" }}>
                    <span style={{ color: "#a855f7", fontFamily: "monospace", minWidth: 50 }}>{m.id}</span>
                    <span style={{ flex: 1, color: "#ddd6f3" }}>{m.title}</span>
                    <ScoreBadge score={m.rtScore} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Toast notifications */}
      {mMsg && <div style={S.toast(mMsg.type)}><Icon name={mMsg.type === "err" ? "x" : "check"} size={14} />{mMsg.text}</div>}
      {cMsg && <div style={S.toast(cMsg.type)}><Icon name={cMsg.type === "err" ? "x" : "check"} size={14} />{cMsg.text}</div>}
    </div>
  );
}
