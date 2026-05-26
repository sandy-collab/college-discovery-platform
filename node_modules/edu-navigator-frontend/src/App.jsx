import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, Search, Sparkles, Columns, User, Bookmark, 
  Star, MapPin, IndianRupee, Clock, ArrowRight, Lock, 
  LogOut, Heart, Percent, MessageSquare, Check, AlertCircle, X, ChevronRight,
  TrendingUp, Award, Building, School, Calendar
} from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

export default function App() {
  // Navigation & Page State
  const [page, setPage] = useState('home'); // home, explore, compare, predictor, dashboard, detail
  const [selectedCollegeId, setSelectedCollegeId] = useState(null);
  
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [showAuthModal, setShowAuthModal] = useState(null); // 'login' or 'signup' or null
  const [authError, setAuthError] = useState('');
  const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' });

  // Explore & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [colleges, setColleges] = useState([]);
  const [totalColleges, setTotalColleges] = useState(0);
  const [filters, setFilters] = useState({
    stream: '',
    state: '',
    ownership: '',
    maxFees: '',
    minRating: ''
  });
  const [sortBy, setSortBy] = useState('ratingDesc');
  const [explorePageNum, setExplorePageNum] = useState(1);

  // Compare State
  const [compareIds, setCompareIds] = useState([]); // Array of 2-3 college IDs
  const [compareColleges, setCompareColleges] = useState([]);
  const [compareSearchQuery, setCompareSearchQuery] = useState('');
  const [compareSearchResults, setCompareSearchResults] = useState([]);
  const [activeCompareSlot, setActiveCompareSlot] = useState(null); // 0, 1, 2 index

  // Predictor State
  const [predictorForm, setPredictorForm] = useState({
    exam: 'JEE Main',
    rank: '',
    stream: 'Engineering',
    state: ''
  });
  const [predictorResults, setPredictorResults] = useState(null);
  const [predictorLoading, setPredictorLoading] = useState(false);

  // College Detail State
  const [collegeDetail, setCollegeDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('overview'); // overview, courses, placements, reviews, qa
  const [newReview, setNewReview] = useState({ rating: 5, comment: '' });
  const [newQuestion, setNewQuestion] = useState('');
  const [answerInputs, setAnswerInputs] = useState({}); // { questionId: 'answer text' }
  const [detailError, setDetailError] = useState('');

  // Saved Items / Profile state
  const [savedColleges, setSavedColleges] = useState([]);
  const [savedComparisons, setSavedComparisons] = useState([]);
  const [profileLoading, setProfileLoading] = useState(false);

  // Load User profile items on startup/login
  useEffect(() => {
    if (token) {
      fetchUserProfile();
    } else {
      setSavedColleges([]);
      setSavedComparisons([]);
    }
  }, [token]);

  const fetchUserProfile = async () => {
    try {
      const res = await fetch(`${API_BASE}/user/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSavedColleges(data.savedColleges || []);
        setSavedComparisons(data.savedComparisons || []);
      } else if (res.status === 401 || res.status === 403) {
        handleLogout();
      }
    } catch (err) {
      console.error('Error fetching user profile:', err);
    }
  };

  // -------------------------------------------------------------
  // AUTHENTICATION LOGIC
  // -------------------------------------------------------------
  const handleAuthChange = (e) => {
    setAuthForm({ ...authForm, [e.target.name]: e.target.value });
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = showAuthModal === 'signup' ? '/auth/signup' : '/auth/login';
    const payload = showAuthModal === 'signup' 
      ? { username: authForm.username, email: authForm.email, password: authForm.password }
      : { email: authForm.email, password: authForm.password };

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      // Save token & user
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setShowAuthModal(null);
      setAuthForm({ username: '', email: '', password: '' });
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setPage('home');
  };

  // -------------------------------------------------------------
  // COLLEGE LISTING & FILTERING
  // -------------------------------------------------------------
  const fetchColleges = async (searchVal = searchQuery, resetPage = true) => {
    try {
      const currentPage = resetPage ? 1 : explorePageNum;
      if (resetPage) setExplorePageNum(1);

      let url = `${API_BASE}/colleges?page=${currentPage}&limit=9&sort=${sortBy}`;
      if (searchVal) url += `&search=${encodeURIComponent(searchVal)}`;
      if (filters.stream) url += `&stream=${encodeURIComponent(filters.stream)}`;
      if (filters.state) url += `&state=${encodeURIComponent(filters.state)}`;
      if (filters.ownership) url += `&ownership=${encodeURIComponent(filters.ownership)}`;
      if (filters.maxFees) url += `&maxFees=${filters.maxFees}`;
      if (filters.minRating) url += `&minRating=${filters.minRating}`;

      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        setColleges(data.colleges);
        setTotalColleges(data.total);
      }
    } catch (err) {
      console.error('Error fetching colleges:', err);
    }
  };

  // Trigger college fetch when filters or sorting changes
  useEffect(() => {
    if (page === 'explore') {
      fetchColleges();
    }
  }, [filters, sortBy, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage('explore');
    fetchColleges(searchQuery);
  };

  // -------------------------------------------------------------
  // SAVE / FAVORITE COLLEGES
  // -------------------------------------------------------------
  const toggleSaveCollege = async (collegeId) => {
    if (!token) {
      setShowAuthModal('login');
      return;
    }

    const isSaved = savedColleges.some(c => c.id === collegeId);
    const endpoint = isSaved ? `/user/saved/colleges/${collegeId}` : `/user/saved/colleges`;
    const method = isSaved ? 'DELETE' : 'POST';
    const body = isSaved ? null : JSON.stringify({ collegeId });

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body
      });
      if (res.ok) {
        fetchUserProfile(); // Refresh profile saved items
      }
    } catch (err) {
      console.error('Error saving/unsaving college:', err);
    }
  };

  // -------------------------------------------------------------
  // COLLEGE DETAIL PAGE LOGIC
  // -------------------------------------------------------------
  const viewCollegeDetail = async (id) => {
    setSelectedCollegeId(id);
    setDetailTab('overview');
    setPage('detail');
    try {
      const res = await fetch(`${API_BASE}/colleges/${id}`);
      const data = await res.json();
      if (res.ok) {
        setCollegeDetail(data);
      }
    } catch (err) {
      console.error('Error fetching college detail:', err);
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!token) {
      setShowAuthModal('login');
      return;
    }
    if (!newReview.comment.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/colleges/${selectedCollegeId}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newReview)
      });
      if (res.ok) {
        setNewReview({ rating: 5, comment: '' });
        // Refresh details
        viewCollegeDetail(selectedCollegeId);
      }
    } catch (err) {
      console.error('Error posting review:', err);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!token) {
      setShowAuthModal('login');
      return;
    }
    if (!newQuestion.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/colleges/${selectedCollegeId}/discussions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ question: newQuestion })
      });
      if (res.ok) {
        setNewQuestion('');
        viewCollegeDetail(selectedCollegeId);
      }
    } catch (err) {
      console.error('Error posting question:', err);
    }
  };

  const handleAddAnswer = async (e, discussionId) => {
    e.preventDefault();
    if (!token) {
      setShowAuthModal('login');
      return;
    }
    const answerText = answerInputs[discussionId];
    if (!answerText || !answerText.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/discussions/${discussionId}/answers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ text: answerText })
      });
      if (res.ok) {
        setAnswerInputs({ ...answerInputs, [discussionId]: '' });
        viewCollegeDetail(selectedCollegeId);
      }
    } catch (err) {
      console.error('Error posting answer:', err);
    }
  };

  // -------------------------------------------------------------
  // COMPARISON LOGIC
  // -------------------------------------------------------------
  const loadCompareColleges = async (ids) => {
    if (!ids || ids.length === 0) {
      setCompareColleges([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/compare?ids=${ids.join(',')}`);
      const data = await res.json();
      if (res.ok) {
        setCompareColleges(data);
      }
    } catch (err) {
      console.error('Error loading compare colleges:', err);
    }
  };

  // Fetch comparisons when compareIds changes
  useEffect(() => {
    if (page === 'compare') {
      loadCompareColleges(compareIds);
    }
  }, [compareIds, page]);

  const handleCompareCheckbox = (collegeId) => {
    const id = parseInt(collegeId);
    if (compareIds.includes(id)) {
      setCompareIds(compareIds.filter(cid => cid !== id));
    } else {
      if (compareIds.length >= 3) {
        alert('You can compare up to 3 colleges at a time.');
        return;
      }
      setCompareIds([...compareIds, id]);
    }
  };

  const handleCompareSearch = async (val) => {
    setCompareSearchQuery(val);
    if (!val.trim()) {
      setCompareSearchResults([]);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/colleges?search=${encodeURIComponent(val)}&limit=5`);
      const data = await res.json();
      if (res.ok) {
        // Filter out already selected colleges
        const filtered = data.colleges.filter(c => !compareIds.includes(c.id));
        setCompareSearchResults(filtered);
      }
    } catch (err) {
      console.error('Error in compare auto-suggest:', err);
    }
  };

  const selectCollegeForSlot = (collegeId) => {
    const id = parseInt(collegeId);
    const updatedIds = [...compareIds];
    if (activeCompareSlot !== null) {
      updatedIds[activeCompareSlot] = id;
    } else {
      updatedIds.push(id);
    }
    setCompareIds(updatedIds);
    setCompareSearchQuery('');
    setCompareSearchResults([]);
    setActiveCompareSlot(null);
  };

  const removeFromCompare = (index) => {
    const updated = compareIds.filter((_, idx) => idx !== index);
    setCompareIds(updated);
  };

  const saveComparisonToDB = async () => {
    if (!token) {
      setShowAuthModal('login');
      return;
    }
    if (compareIds.length < 2) {
      alert('Select at least 2 colleges to save comparison.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/user/saved/comparisons`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ collegeIds: compareIds })
      });
      if (res.ok) {
        alert('Comparison saved successfully!');
        fetchUserProfile();
      }
    } catch (err) {
      console.error('Error saving comparison:', err);
    }
  };

  const deleteComparisonFromDB = async (collegeIdsArray) => {
    try {
      const res = await fetch(`${API_BASE}/user/saved/comparisons/remove`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ collegeIds: collegeIdsArray })
      });
      if (res.ok) {
        fetchUserProfile();
      }
    } catch (err) {
      console.error('Error deleting comparison:', err);
    }
  };

  // -------------------------------------------------------------
  // PREDICTOR LOGIC
  // -------------------------------------------------------------
  const handlePredictorSubmit = async (e) => {
    e.preventDefault();
    if (!predictorForm.rank) return;
    setPredictorLoading(true);
    setPredictorResults(null);

    try {
      const res = await fetch(`${API_BASE}/predictor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(predictorForm)
      });
      const data = await res.json();
      if (res.ok) {
        setPredictorResults(data);
      } else {
        alert(data.error || 'Prediction failed');
      }
    } catch (err) {
      console.error('Error run predictor:', err);
    } finally {
      setPredictorLoading(false);
    }
  };

  const getProbabilityColor = (likelihood) => {
    if (likelihood === 'Safe') return 'var(--success)';
    if (likelihood === 'Target') return 'var(--warning)';
    return 'var(--danger)';
  };

  const getProbabilityBadgeClass = (likelihood) => {
    if (likelihood === 'Safe') return 'badge-success';
    if (likelihood === 'Target') return 'badge-warning';
    return 'badge-danger';
  };

  return (
    <div className="app-container">
      {/* HEADER SECTION */}
      <header className="app-header">
        <div className="header-inner">
          <div className="logo-container" style={{ cursor: 'pointer' }} onClick={() => setPage('home')}>
            <GraduationCap size={28} style={{ stroke: 'url(#grad1)' }} />
            <svg width="0" height="0">
              <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </svg>
            EduNavigator
          </div>

          <nav>
            <ul className="nav-links">
              <li className={`nav-link ${page === 'home' ? 'active' : ''}`} onClick={() => setPage('home')}>
                Home
              </li>
              <li className={`nav-link ${page === 'explore' ? 'active' : ''}`} onClick={() => { setPage('explore'); fetchColleges(''); }}>
                Explore Colleges
              </li>
              <li className={`nav-link ${page === 'compare' ? 'active' : ''}`} onClick={() => setPage('compare')}>
                Compare
                {compareIds.length > 0 && (
                  <span style={{ fontSize: '0.7rem', background: 'var(--primary)', color: '#fff', borderRadius: '50px', padding: '0.1rem 0.4rem', marginLeft: '0.2rem' }}>
                    {compareIds.length}
                  </span>
                )}
              </li>
              <li className={`nav-link ${page === 'predictor' ? 'active' : ''}`} onClick={() => setPage('predictor')}>
                Predictor
              </li>
              {token && (
                <li className={`nav-link ${page === 'dashboard' ? 'active' : ''}`} onClick={() => setPage('dashboard')}>
                  Dashboard
                </li>
              )}
            </ul>
          </nav>

          <div className="header-actions">
            {token && user ? (
              <div className="flex-gap-1">
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Hi, <strong>{user.username}</strong></span>
                <button className="btn btn-secondary btn-sm" onClick={handleLogout} title="Log Out">
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => setShowAuthModal('login')}>
                <Lock size={15} /> Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main>
        {/* ========================================================= */}
        {/* 1. HOME PAGE */}
        {/* ========================================================= */}
        {page === 'home' && (
          <div>
            <section className="hero-section">
              <h1 className="hero-title">
                Find Your Path to the <br />
                <span className="hero-highlight">Perfect College</span>
              </h1>
              <p className="hero-subtitle">
                Explore premium courses, calculate cutoff probabilities, compare academic metrics, and make data-driven career choices with confidence.
              </p>

              <form className="hero-search-wrapper" onSubmit={handleSearchSubmit}>
                <div className="hero-search-bar">
                  <Search size={22} className="text-secondary" style={{ marginRight: '0.75rem', color: 'var(--text-secondary)' }} />
                  <input 
                    type="text" 
                    placeholder="Search colleges, degrees, locations (e.g. IIT Bombay, Delhi)..." 
                    className="hero-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1.5rem', borderRadius: '50px' }}>
                    Search
                  </button>
                </div>
              </form>

              <div className="feature-shortcuts">
                <div className="glass-panel shortcut-card" onClick={() => { setPage('explore'); fetchColleges(''); }}>
                  <div className="shortcut-icon-wrapper">
                    <Search size={26} />
                  </div>
                  <h3 className="shortcut-title">Search Directory</h3>
                  <p className="shortcut-desc">Explore 10+ premier engineering, medical, & business institutions in India.</p>
                </div>

                <div className="glass-panel shortcut-card" onClick={() => setPage('compare')}>
                  <div className="shortcut-icon-wrapper">
                    <Columns size={26} />
                  </div>
                  <h3 className="shortcut-title">Compare Side-by-Side</h3>
                  <p className="shortcut-desc">Evaluate fees, rankings, and actual placement statistics for up to 3 colleges.</p>
                </div>

                <div className="glass-panel shortcut-card" onClick={() => setPage('predictor')}>
                  <div className="shortcut-icon-wrapper">
                    <Sparkles size={26} />
                  </div>
                  <h3 className="shortcut-title">Cutoff Predictor</h3>
                  <p className="shortcut-desc">Input entrance rank (JEE, NEET, CAT) to calculate admission odds.</p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. EXPLORE PAGE */}
        {/* ========================================================= */}
        {page === 'explore' && (
          <div className="explore-container">
            {/* Sidebar Filters */}
            <aside className="glass-panel filter-sidebar">
              <h3 style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                Filter Search
              </h3>

              {/* Stream filter */}
              <div className="filter-section">
                <h4 className="filter-title">Stream</h4>
                <select 
                  className="input-field" 
                  value={filters.stream}
                  onChange={(e) => setFilters({ ...filters, stream: e.target.value })}
                  style={{ padding: '0.5rem' }}
                >
                  <option value="">All Streams</option>
                  <option value="Engineering">Engineering</option>
                  <option value="Medical">Medical</option>
                  <option value="Management">Management</option>
                </select>
              </div>

              {/* State Filter */}
              <div className="filter-section">
                <h4 className="filter-title">State</h4>
                <select 
                  className="input-field" 
                  value={filters.state}
                  onChange={(e) => setFilters({ ...filters, state: e.target.value })}
                  style={{ padding: '0.5rem' }}
                >
                  <option value="">All States</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Karnataka">Karnataka</option>
                  <option value="Tamil Nadu">Tamil Nadu</option>
                  <option value="Rajasthan">Rajasthan</option>
                  <option value="Gujarat">Gujarat</option>
                </select>
              </div>

              {/* Fees slider */}
              <div className="filter-section">
                <h4 className="filter-title">
                  Max Fees (per year)
                  <span style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>
                    {filters.maxFees ? ` ₹${parseInt(filters.maxFees).toLocaleString()}` : ' Any'}
                  </span>
                </h4>
                <input 
                  type="range" 
                  min="2000" 
                  max="2000000" 
                  step="10000"
                  value={filters.maxFees || 2000000} 
                  onChange={(e) => setFilters({ ...filters, maxFees: e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  <span>₹2K</span>
                  <span>₹20 Lakhs</span>
                </div>
              </div>

              {/* Min Rating */}
              <div className="filter-section">
                <h4 className="filter-title">Minimum Rating</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  {[4.8, 4.6, 4.5, 4.0].map(val => (
                    <label key={val} className="checkbox-label">
                      <input 
                        type="radio" 
                        name="rating" 
                        checked={parseFloat(filters.minRating) === val} 
                        onChange={() => setFilters({ ...filters, minRating: val.toString() })}
                      />
                      <span>{val} ★ & Above</span>
                    </label>
                  ))}
                  <label className="checkbox-label">
                    <input 
                      type="radio" 
                      name="rating" 
                      checked={filters.minRating === ''} 
                      onChange={() => setFilters({ ...filters, minRating: '' })}
                    />
                    <span>Any Rating</span>
                  </label>
                </div>
              </div>

              {/* Ownership */}
              <div className="filter-section">
                <h4 className="filter-title">Ownership</h4>
                <select 
                  className="input-field" 
                  value={filters.ownership}
                  onChange={(e) => setFilters({ ...filters, ownership: e.target.value })}
                  style={{ padding: '0.5rem' }}
                >
                  <option value="">All Types</option>
                  <option value="Government">Government</option>
                  <option value="Private">Private</option>
                </select>
              </div>

              <button 
                className="btn btn-secondary btn-sm" 
                style={{ width: '100%', marginTop: '0.5rem' }}
                onClick={() => {
                  setFilters({ stream: '', state: '', ownership: '', maxFees: '', minRating: '' });
                  setSearchQuery('');
                }}
              >
                Reset All Filters
              </button>
            </aside>

            {/* Results Grid */}
            <div>
              <div className="listing-header">
                <div className="results-count">
                  Found <strong>{totalColleges}</strong> colleges
                </div>
                <div className="flex-gap-1">
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Sort By:</span>
                  <select 
                    className="input-field" 
                    value={sortBy} 
                    onChange={(e) => setSortBy(e.target.value)}
                    style={{ width: '180px', padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                  >
                    <option value="ratingDesc">Highest Rating</option>
                    <option value="placementsDesc">Avg Placement Package</option>
                    <option value="feesAsc">Fees: Low to High</option>
                    <option value="feesDesc">Fees: High to Low</option>
                  </select>
                </div>
              </div>

              {colleges.length === 0 ? (
                <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <AlertCircle size={40} style={{ color: 'var(--warning)', marginBottom: '1rem' }} />
                  <h3>No Colleges Found</h3>
                  <p style={{ marginTop: '0.5rem' }}>Try adjusting your search filters or text search query.</p>
                </div>
              ) : (
                <div className="colleges-grid">
                  {colleges.map(college => {
                    const isSaved = savedColleges.some(sc => sc.id === college.id);
                    return (
                      <div className="glass-panel college-card" key={college.id}>
                        {/* Dynamic background placeholder banner based on stream */}
                        <div className="college-card-banner" style={{ 
                          backgroundImage: college.stream === 'Engineering' 
                            ? 'linear-gradient(to right, #1e1b4b, #311042)' 
                            : college.stream === 'Medical' 
                            ? 'linear-gradient(to right, #064e3b, #0f172a)' 
                            : 'linear-gradient(to right, #701a75, #1e1b4b)' 
                        }}>
                          <div className="college-card-overlay">
                            <span className="badge badge-stream">{college.stream}</span>
                            <div className="rating-badge">
                              <Star size={13} fill="currentColor" />
                              {college.rating}
                            </div>
                          </div>
                        </div>

                        <div className="college-card-content">
                          <h3 className="college-card-name" onClick={() => viewCollegeDetail(college.id)}>
                            {college.name}
                          </h3>
                          <div className="college-card-meta">
                            <span className="badge badge-location"><MapPin size={11} style={{ marginRight: '0.1rem' }} /> {college.location}</span>
                            <span className="badge badge-location">{college.ownership}</span>
                          </div>

                          <div className="college-card-stats">
                            <div className="stat-box">
                              <span className="stat-lbl">Yearly Fees</span>
                              <span className="stat-val">₹{college.fees.toLocaleString()}</span>
                            </div>
                            <div className="stat-box">
                              <span className="stat-lbl">Avg Placement</span>
                              <span className="stat-val">₹{(college.placements.avgPackage / 100000).toFixed(1)} LPA</span>
                            </div>
                          </div>

                          <div className="college-card-actions">
                            <label className="compare-checkbox">
                              <input 
                                type="checkbox" 
                                checked={compareIds.includes(college.id)} 
                                onChange={() => handleCompareCheckbox(college.id)}
                                style={{ accentColor: 'var(--primary)' }}
                              />
                              <span>Add to Compare</span>
                            </label>
                            
                            <button 
                              className={`save-btn ${isSaved ? 'saved' : ''}`}
                              onClick={() => toggleSaveCollege(college.id)}
                              title={isSaved ? "Remove from Saved" : "Save College"}
                            >
                              <Heart size={18} fill={isSaved ? "currentColor" : "none"} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. COMPARE COLLEGES */}
        {/* ========================================================= */}
        {page === 'compare' && (
          <div className="compare-container">
            <div className="flex-between">
              <div>
                <h2>Compare Colleges</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.2rem' }}>
                  Evaluate up to 3 colleges side-by-side to make the best decision.
                </p>
              </div>
              <div className="flex-gap-1">
                {compareIds.length >= 2 && (
                  <button className="btn btn-outline btn-sm" onClick={saveComparisonToDB}>
                    <Bookmark size={15} /> Save Comparison
                  </button>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => setCompareIds([])}>
                  Clear All
                </button>
              </div>
            </div>

            {/* Selector Slots */}
            <div className="compare-selector-row">
              {[0, 1, 2].map(idx => {
                const col = compareColleges[idx];
                return (
                  <div key={idx} className="glass-panel compare-slot">
                    {col ? (
                      <div style={{ textAlign: 'center', width: '100%' }}>
                        <button 
                          className="save-btn" 
                          style={{ position: 'absolute', top: '10px', right: '10px' }}
                          onClick={() => removeFromCompare(idx)}
                        >
                          <X size={18} />
                        </button>
                        <GraduationCap size={32} style={{ color: 'var(--primary)', marginBottom: '0.5rem' }} />
                        <h4 style={{ fontSize: '1rem', lineBreak: 'strict' }}>{col.shortName}</h4>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{col.location}</span>
                        <div style={{ marginTop: '0.75rem' }}>
                          <button className="btn btn-secondary btn-sm" style={{ padding: '0.25rem 0.75rem' }} onClick={() => viewCollegeDetail(col.id)}>
                            View Page
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', width: '100%' }}>
                        {activeCompareSlot === idx ? (
                          <div style={{ width: '100%', position: 'relative' }}>
                            <input 
                              type="text" 
                              placeholder="Search college name..." 
                              className="input-field"
                              value={compareSearchQuery}
                              onChange={(e) => handleCompareSearch(e.target.value)}
                              autoFocus
                            />
                            {compareSearchResults.length > 0 && (
                              <div className="compare-search-dropdown">
                                {compareSearchResults.map(result => (
                                  <div 
                                    key={result.id} 
                                    className="compare-search-item"
                                    onClick={() => selectCollegeForSlot(result.id)}
                                  >
                                    <strong>{result.shortName}</strong> - {result.location}
                                  </div>
                                ))}
                              </div>
                            )}
                            <button 
                              className="btn btn-secondary btn-sm" 
                              style={{ marginTop: '0.5rem', width: '100%' }}
                              onClick={() => { setActiveCompareSlot(null); setCompareSearchQuery(''); }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ cursor: 'pointer' }} onClick={() => { setActiveCompareSlot(idx); setCompareSearchQuery(''); }}>
                            <span style={{ fontSize: '2rem', color: 'var(--text-muted)' }}>+</span>
                            <h4 style={{ color: 'var(--text-secondary)' }}>Add College</h4>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Comparison Grid Table */}
            {compareColleges.length > 0 ? (
              <div className="compare-table-wrapper glass-panel">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Parameters</th>
                      {[0, 1, 2].map(idx => (
                        <th key={idx}>
                          {compareColleges[idx] ? compareColleges[idx].shortName : '---'}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Full Name</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].name : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Stream</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].stream : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Location</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].location : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Established</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].established : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Ownership</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].ownership : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Yearly Fees</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx} style={{ fontWeight: '700', color: '#fff' }}>
                          {compareColleges[idx] ? `₹${compareColleges[idx].fees.toLocaleString()}` : '---'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Avg Rating</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>
                          {compareColleges[idx] ? (
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--warning)', fontWeight: '700' }}>
                              <Star size={14} fill="currentColor" /> {compareColleges[idx].rating} ({compareColleges[idx].reviewsCount} reviews)
                            </span>
                          ) : '---'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Average Placement</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx} style={{ color: 'var(--success)', fontWeight: '700' }}>
                          {compareColleges[idx] ? `₹${(compareColleges[idx].placements.avgPackage / 100000).toFixed(1)} LPA` : '---'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Highest Placement</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>
                          {compareColleges[idx] ? `₹${(compareColleges[idx].placements.highestPackage / 100000).toFixed(1)} LPA` : '---'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Top Recruiters</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx} style={{ fontSize: '0.85rem' }}>
                          {compareColleges[idx] ? compareColleges[idx].placements.recruiters.join(', ') : '---'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Campus Size</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx}>{compareColleges[idx] ? compareColleges[idx].campusSize : '---'}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Facilities</td>
                      {[0, 1, 2].map(idx => (
                        <td key={idx} style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {compareColleges[idx] ? compareColleges[idx].facilities.join(', ') : '---'}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="glass-panel" style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <Columns size={48} style={{ color: 'var(--primary)', marginBottom: '1rem', opacity: 0.5 }} />
                <h3>No Colleges Selected</h3>
                <p style={{ marginTop: '0.5rem' }}>Click one of the slots above to search and select colleges for comparison.</p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. PREDICTOR TOOL */}
        {/* ========================================================= */}
        {page === 'predictor' && (
          <div className="predictor-wrapper">
            <div className="glass-panel p-2">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles style={{ color: 'var(--primary)' }} /> Admission Cutoff Predictor
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.2rem', marginBottom: '1.5rem' }}>
                Enter your entrance exam score/rank to see recommended college matching criteria. We verify historic 2024/2025 cutoff registers.
              </p>

              <form onSubmit={handlePredictorSubmit}>
                <div className="predictor-form-grid">
                  <div className="input-group">
                    <label className="input-label">Select Entrance Exam</label>
                    <select 
                      className="input-field"
                      value={predictorForm.exam}
                      onChange={(e) => {
                        const ex = e.target.value;
                        const st = ex === 'CAT' ? 'Management' : ex === 'NEET' ? 'Medical' : 'Engineering';
                        setPredictorForm({ ...predictorForm, exam: ex, stream: st });
                      }}
                    >
                      <option value="JEE Main">JEE Main / Advanced (Rank)</option>
                      <option value="NEET">NEET Medical (Rank)</option>
                      <option value="CAT">CAT MBA (Percentile)</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      {predictorForm.exam === 'CAT' ? 'Enter Percentile (e.g., 99.8)' : 'Enter Rank (e.g., 850)'}
                    </label>
                    <input 
                      type="number" 
                      step="any"
                      required
                      placeholder={predictorForm.exam === 'CAT' ? '99.5' : '1200'}
                      className="input-field"
                      value={predictorForm.rank}
                      onChange={(e) => setPredictorForm({ ...predictorForm, rank: e.target.value })}
                    />
                  </div>
                </div>

                <div className="predictor-form-grid" style={{ marginTop: '0' }}>
                  <div className="input-group">
                    <label className="input-label">Stream / Domain</label>
                    <input 
                      type="text" 
                      disabled 
                      className="input-field" 
                      value={predictorForm.stream} 
                      style={{ opacity: 0.7 }}
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">Preferred State (Optional)</label>
                    <select 
                      className="input-field"
                      value={predictorForm.state}
                      onChange={(e) => setPredictorForm({ ...predictorForm, state: e.target.value })}
                    >
                      <option value="">Any State</option>
                      <option value="Maharashtra">Maharashtra</option>
                      <option value="Delhi">Delhi</option>
                      <option value="Karnataka">Karnataka</option>
                      <option value="Tamil Nadu">Tamil Nadu</option>
                      <option value="Rajasthan">Rajasthan</option>
                    </select>
                  </div>
                </div>

                <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }} disabled={predictorLoading}>
                    {predictorLoading ? 'Calculating Probability...' : 'Predict Matches'}
                  </button>
                </div>
              </form>
            </div>

            {/* Prediction Results */}
            {predictorResults && (
              <div className="predictor-results">
                <h3 style={{ marginBottom: '1.25rem' }}>Predicted Matching Programs ({predictorResults.length})</h3>
                
                {predictorResults.length === 0 ? (
                  <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    <AlertCircle size={36} style={{ color: 'var(--danger)', marginBottom: '0.75rem' }} />
                    <h4>No Matches Found</h4>
                    <p style={{ marginTop: '0.5rem' }}>Your rank/score does not satisfy the requirements of the colleges in our database.</p>
                  </div>
                ) : (
                  <div>
                    {predictorResults.map((result, idx) => (
                      <div key={idx} className="glass-panel predictor-result-card">
                        <div className="predictor-card-main">
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '600' }}>
                            {result.location}
                          </span>
                          <h4 
                            style={{ cursor: 'pointer', fontSize: '1.2rem', marginTop: '0.1rem', marginBottom: '0.25rem' }}
                            onClick={() => viewCollegeDetail(result.collegeId)}
                          >
                            {result.collegeName}
                          </h4>
                          <span style={{ color: '#fff', fontSize: '0.95rem', fontWeight: '500' }}>
                            Course: <strong>{result.courseName}</strong>
                          </span>
                          
                          <div style={{ display: 'flex', gap: '1rem', marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            <span>Yearly Fees: <strong>₹{result.fees.toLocaleString()}</strong></span>
                            <span>Placement Avg: <strong>₹{(result.averagePackage / 100000).toFixed(1)} LPA</strong></span>
                            <span>Cutoff: <strong>{result.cutoff}</strong></span>
                          </div>
                        </div>

                        {/* Probability Rating */}
                        <div style={{ textAlign: 'right', minWidth: '160px' }}>
                          <span className={`badge ${getProbabilityBadgeClass(result.likelihood)}`}>
                            {result.likelihood} Chance
                          </span>
                          <div style={{ fontSize: '1.25rem', fontWeight: '800', marginTop: '0.25rem', color: getProbabilityColor(result.likelihood) }}>
                            {result.probability}% Odds
                          </div>
                          <div className="probability-bar-wrapper">
                            <div 
                              className="probability-bar" 
                              style={{ 
                                width: `${result.probability}%`, 
                                backgroundColor: getProbabilityColor(result.likelihood) 
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 5. COLLEGE DETAIL PAGE */}
        {/* ========================================================= */}
        {page === 'detail' && collegeDetail && (
          <div>
            <button className="btn btn-secondary btn-sm" style={{ marginBottom: '1.5rem' }} onClick={() => setPage('explore')}>
              ← Back to Explore
            </button>

            {/* Banner Header */}
            <div className="detail-header" style={{ backgroundImage: 'linear-gradient(to right, #1e1b4b, #311042)' }}>
              <div className="detail-header-overlay" />
              <div className="detail-header-content">
                <div className="detail-title-section">
                  <span className="badge badge-stream" style={{ marginBottom: '0.75rem' }}>{collegeDetail.stream}</span>
                  <h1 className="detail-title">{collegeDetail.name}</h1>
                  
                  <div className="detail-meta-row">
                    <span className="badge badge-location"><MapPin size={11} /> {collegeDetail.location}</span>
                    <span className="badge badge-location">Est. {collegeDetail.established}</span>
                    <span className="badge badge-location">{collegeDetail.ownership}</span>
                    <span className="badge badge-location"><Building size={11} /> {collegeDetail.campusSize}</span>
                  </div>

                  <div className="detail-quick-stats">
                    <div className="detail-stat">
                      <span className="detail-stat-lbl">Rating</span>
                      <span className="detail-stat-val" style={{ color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: '0.2' }}>
                        <Star size={16} fill="currentColor" /> {collegeDetail.rating}
                      </span>
                    </div>
                    <div className="detail-stat">
                      <span className="detail-stat-lbl">Annual Fees</span>
                      <span className="detail-stat-val">₹{collegeDetail.fees.toLocaleString()}</span>
                    </div>
                    <div className="detail-stat">
                      <span className="detail-stat-lbl">Avg Placement</span>
                      <span className="detail-stat-val" style={{ color: 'var(--success)' }}>
                        ₹{(collegeDetail.placements.avgPackage / 100000).toFixed(1)} LPA
                      </span>
                    </div>
                  </div>
                </div>

                <div className="detail-header-actions">
                  <button 
                    className="btn btn-secondary"
                    onClick={() => toggleSaveCollege(collegeDetail.id)}
                  >
                    <Heart size={16} fill={savedColleges.some(sc => sc.id === collegeDetail.id) ? "currentColor" : "none"} style={{ color: '#ef4444' }} /> 
                    {savedColleges.some(sc => sc.id === collegeDetail.id) ? 'Saved' : 'Save'}
                  </button>
                  
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      if (!compareIds.includes(collegeDetail.id)) {
                        handleCompareCheckbox(collegeDetail.id);
                      }
                      setPage('compare');
                    }}
                  >
                    <Columns size={16} /> Compare
                  </button>
                </div>
              </div>
            </div>

            {/* Tabs Row */}
            <div className="tabs-container">
              <button className={`tab-btn ${detailTab === 'overview' ? 'active' : ''}`} onClick={() => setDetailTab('overview')}>Overview</button>
              <button className={`tab-btn ${detailTab === 'courses' ? 'active' : ''}`} onClick={() => setDetailTab('courses')}>Courses & Cutoffs</button>
              <button className={`tab-btn ${detailTab === 'placements' ? 'active' : ''}`} onClick={() => setDetailTab('placements')}>Placements</button>
              <button className={`tab-btn ${detailTab === 'reviews' ? 'active' : ''}`} onClick={() => setDetailTab('reviews')}>Reviews ({collegeDetail.reviews.length})</button>
              <button className={`tab-btn ${detailTab === 'qa' ? 'active' : ''}`} onClick={() => setDetailTab('qa')}>Q&A ({collegeDetail.discussions.length})</button>
            </div>

            {/* Detail Tab Components */}
            <div className="tab-content">
              {/* Overview Tab */}
              {detailTab === 'overview' && (
                <div className="overview-grid">
                  <div>
                    <div className="glass-panel info-card">
                      <h3 className="section-subtitle">About {collegeDetail.shortName}</h3>
                      <p style={{ color: 'var(--text-secondary)', lineHeight: '1.7' }}>
                        {collegeDetail.overview}
                      </p>
                    </div>

                    <div className="glass-panel info-card">
                      <h3 className="section-subtitle">Infrastructure & Facilities</h3>
                      <div className="facility-grid">
                        {collegeDetail.facilities.map((fac, idx) => (
                          <div key={idx} className="facility-item">
                            <Check size={14} style={{ color: 'var(--success)' }} />
                            <span>{fac}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sidebar Info Card */}
                  <div>
                    <div className="glass-panel info-card" style={{ height: 'fit-content' }}>
                      <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Quick Facts</h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Ownership:</span> <strong style={{ float: 'right' }}>{collegeDetail.ownership}</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Established:</span> <strong style={{ float: 'right' }}>{collegeDetail.established}</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Campus Size:</span> <strong style={{ float: 'right' }}>{collegeDetail.campusSize}</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Total Reviews:</span> <strong style={{ float: 'right' }}>{collegeDetail.reviews.length}</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Streams:</span> <strong style={{ float: 'right' }}>{collegeDetail.stream}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Courses & Fees Tab */}
              {detailTab === 'courses' && (
                <div className="glass-panel p-2">
                  <h3 className="section-subtitle" style={{ marginBottom: '1.5rem' }}>Programs Offered</h3>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {collegeDetail.courses.map((course, idx) => (
                      <div className="course-list-item" key={idx}>
                        <div className="course-info">
                          <h4>{course.name}</h4>
                          <div style={{ display: 'flex', marginTop: '0.25rem' }}>
                            <span>Duration: <strong>{course.duration}</strong></span>
                            <span>Yearly Tuition: <strong>₹{course.fees.toLocaleString()}</strong></span>
                            <span>Exam Accepted: <strong style={{ color: 'var(--primary)' }}>{course.exam}</strong></span>
                          </div>
                        </div>
                        <div className="course-cutoff">
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cutoff (Gen 2025)</span>
                          <div className="cutoff-num">{course.cutoffGen2025 || course.cutoffGen2024}</div>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                            {course.exam === 'CAT' ? 'Percentile' : 'Rank'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Placements Tab */}
              {detailTab === 'placements' && (
                <div className="glass-panel p-2">
                  <h3 className="section-subtitle">Placement Statistics</h3>
                  
                  <div className="grid-cols-2" style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', padding: '1.5rem', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', uppercase: 'true' }}>Average Package</span>
                      <h2 style={{ fontSize: '2.5rem', color: 'var(--success)', margin: '0.5rem 0' }}>
                        ₹{(collegeDetail.placements.avgPackage / 100000).toFixed(1)} LPA
                      </h2>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Placement Rate: {collegeDetail.placements.placementRate}%</span>
                    </div>

                    <div style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', padding: '1.5rem', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', uppercase: 'true' }}>Highest Domestic Package</span>
                      <h2 style={{ fontSize: '2.5rem', color: 'var(--primary)', margin: '0.5rem 0' }}>
                        ₹{(collegeDetail.placements.highestPackage / 100000).toFixed(1)} LPA
                      </h2>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Industry Recruiter Top Standard</span>
                    </div>
                  </div>

                  <h4 style={{ marginBottom: '1rem' }}>Top Recruiting Partners</h4>
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {collegeDetail.placements.recruiters.map((rec, idx) => (
                      <div key={idx} style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid var(--border-color)', padding: '0.75rem 1.5rem', borderRadius: 'var(--radius-sm)', fontWeight: '600', color: '#fff' }}>
                        {rec}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews Tab */}
              {detailTab === 'reviews' && (
                <div>
                  <div className="reviews-summary">
                    <div>
                      <div className="rating-big-num">{collegeDetail.rating}</div>
                      <div className="stars-row">
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star key={s} size={15} fill={s <= Math.round(collegeDetail.rating) ? "currentColor" : "none"} />
                        ))}
                      </div>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Based on {collegeDetail.reviews.length} user reviews
                      </span>
                    </div>

                    <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '2rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Student Rating Breakdown</h4>
                      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                        Ratings are based on genuine student surveys, academic rigor, campus life, infrastructure facilities, and placement packages.
                      </p>
                    </div>
                  </div>

                  <div className="grid-cols-2" style={{ alignItems: 'flex-start' }}>
                    {/* List of Reviews */}
                    <div className="reviews-list">
                      <h4 style={{ marginBottom: '0.5rem' }}>Recent Reviews</h4>
                      {collegeDetail.reviews.length === 0 ? (
                        <p style={{ color: 'var(--text-secondary)' }}>No reviews yet. Be the first to review!</p>
                      ) : (
                        collegeDetail.reviews.map(rev => (
                          <div className="glass-panel review-item" key={rev.id}>
                            <div className="review-meta">
                              <div>
                                <span className="review-author">{rev.username}</span>
                                <div className="stars-row" style={{ marginTop: '0.2rem', marginBottom: '0' }}>
                                  {[1, 2, 3, 4, 5].map(s => (
                                    <Star key={s} size={12} fill={s <= rev.rating ? "currentColor" : "none"} />
                                  ))}
                                </div>
                              </div>
                              <span className="review-date">{rev.date}</span>
                            </div>
                            <p className="review-comment">"{rev.comment}"</p>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Write Review Form */}
                    <div className="glass-panel p-2">
                      <h4 style={{ marginBottom: '1rem' }}>Write a Review</h4>
                      {token ? (
                        <form onSubmit={handleAddReview}>
                          <div className="input-group">
                            <label className="input-label">Overall Rating (1-5 Stars)</label>
                            <select 
                              className="input-field" 
                              value={newReview.rating} 
                              onChange={(e) => setNewReview({ ...newReview, rating: parseInt(e.target.value) })}
                            >
                              <option value="5">5 Stars - Excellent</option>
                              <option value="4">4 Stars - Very Good</option>
                              <option value="3">3 Stars - Average</option>
                              <option value="2">2 Stars - Poor</option>
                              <option value="1">1 Star - Terrible</option>
                            </select>
                          </div>

                          <div className="input-group">
                            <label className="input-label">Your Review Message</label>
                            <textarea 
                              rows="4" 
                              required
                              placeholder="Describe your student experience, facilities, placements, and campus atmosphere..."
                              className="input-field"
                              value={newReview.comment}
                              onChange={(e) => setNewReview({ ...newReview, comment: e.target.value })}
                              style={{ resize: 'none' }}
                            />
                          </div>

                          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                            Submit Review
                          </button>
                        </form>
                      ) : (
                        <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                          <Lock size={24} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                            You must be signed in to submit a student review.
                          </p>
                          <button className="btn btn-secondary btn-sm" onClick={() => setShowAuthModal('login')}>
                            Sign In
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Q&A Tab */}
              {detailTab === 'qa' && (
                <div className="grid-cols-2" style={{ alignItems: 'flex-start' }}>
                  {/* QA List */}
                  <div>
                    <h4 style={{ marginBottom: '1rem' }}>Questions & Discussions</h4>
                    {collegeDetail.discussions.length === 0 ? (
                      <p style={{ color: 'var(--text-secondary)' }}>No questions asked yet. Ask the alumni community!</p>
                    ) : (
                      <div className="qa-list">
                        {collegeDetail.discussions.map(disc => (
                          <div className="glass-panel qa-item" key={disc.id}>
                            <div className="question-row">
                              <MessageSquare size={18} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '0.2rem' }} />
                              <div>
                                <div>{disc.question}</div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  Asked by @{disc.askedBy} on {disc.date}
                                </span>
                              </div>
                            </div>

                            <div className="answers-box">
                              {disc.answers.map((ans, aIdx) => (
                                <div key={aIdx} className="answer-item">
                                  <p style={{ color: 'var(--text-secondary)' }}>{ans.text}</p>
                                  <div className="answer-meta">
                                    — Replied by @{ans.answeredBy} on {ans.date}
                                  </div>
                                </div>
                              ))}

                              {/* Quick Reply Form */}
                              <form onSubmit={(e) => handleAddAnswer(e, disc.id)} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <input 
                                  type="text" 
                                  placeholder="Reply to this question..."
                                  required
                                  className="input-field" 
                                  value={answerInputs[disc.id] || ''}
                                  onChange={(e) => setAnswerInputs({ ...answerInputs, [disc.id]: e.target.value })}
                                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                                />
                                <button type="submit" className="btn btn-secondary btn-sm" style={{ padding: '0 1rem' }}>
                                  Reply
                                </button>
                              </form>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ask Question Form */}
                  <div className="glass-panel p-2">
                    <h4 style={{ marginBottom: '1rem' }}>Ask a Question</h4>
                    {token ? (
                      <form onSubmit={handleAddQuestion}>
                        <div className="input-group">
                          <label className="input-label">Your Question</label>
                          <textarea 
                            rows="3" 
                            required
                            placeholder="Ask about cutoffs, branch change, campus life, hostels, eligibility..."
                            className="input-field"
                            value={newQuestion}
                            onChange={(e) => setNewQuestion(e.target.value)}
                            style={{ resize: 'none' }}
                          />
                        </div>

                        <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                          Post Question
                        </button>
                      </form>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                        <Lock size={24} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                          You must be signed in to post questions.
                        </p>
                        <button className="btn btn-secondary btn-sm" onClick={() => setShowAuthModal('login')}>
                          Sign In
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 6. USER DASHBOARD PAGE */}
        {/* ========================================================= */}
        {page === 'dashboard' && token && (
          <div className="dashboard-container">
            {/* Sidebar Details */}
            <aside className="glass-panel dashboard-sidebar">
              <div className="profile-card">
                <div className="avatar-circle">
                  {user ? user.username.substring(0, 2).toUpperCase() : 'U'}
                </div>
                <h3>{user ? user.username : 'User Profile'}</h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{user ? user.email : ''}</span>
              </div>

              <div className="dashboard-menu">
                <div className="dashboard-menu-item active">
                  <Bookmark size={16} /> Saved Items
                </div>
              </div>
            </aside>

            {/* Dashboard Workspace */}
            <div>
              <h2 style={{ marginBottom: '1.5rem' }}>Saved Directory Dashboard</h2>

              {/* Saved Colleges list */}
              <div className="glass-panel p-2" style={{ marginBottom: '2rem' }}>
                <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Heart size={18} fill="currentColor" style={{ color: '#ef4444' }} /> Favorite Colleges ({savedColleges.length})
                </h3>

                {savedColleges.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    You have not saved any colleges yet. Go to <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: '600' }} onClick={() => { setPage('explore'); fetchColleges(''); }}>Explore Page</span> to search and save.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                    {savedColleges.map(c => (
                      <div key={c.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <h4 style={{ cursor: 'pointer', fontSize: '0.95rem' }} onClick={() => viewCollegeDetail(c.id)}>
                            {c.shortName}
                          </h4>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{c.location}</span>
                        </div>
                        <button className="save-btn saved" onClick={() => toggleSaveCollege(c.id)}>
                          <Heart size={16} fill="currentColor" style={{ color: '#ef4444' }} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Comparisons list */}
              <div className="glass-panel p-2">
                <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Columns size={18} style={{ color: 'var(--primary)' }} /> Saved Comparisons ({savedComparisons.length})
                </h3>

                {savedComparisons.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    You have no saved comparisons. Select colleges on the Compare page and save them.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {savedComparisons.map((comp, idx) => (
                      <div key={idx} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifycontent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Columns size={16} style={{ color: 'var(--text-secondary)' }} />
                          <span style={{ fontWeight: '500', fontSize: '0.95rem' }}>
                            {comp.colleges.map(c => c.shortName).join(' vs ')}
                          </span>
                        </div>
                        <div className="flex-gap-1">
                          <button 
                            className="btn btn-secondary btn-sm" 
                            style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem' }}
                            onClick={() => {
                              setCompareIds(comp.collegeIds);
                              setPage('compare');
                            }}
                          >
                            Load Compare
                          </button>
                          <button 
                            className="save-btn" 
                            onClick={() => deleteComparisonFromDB(comp.collegeIds)}
                            style={{ padding: '0.25rem' }}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER SECTION */}
      <footer className="app-footer">
        <div className="footer-inner">
          <div>
            © 2026 EduNavigator. All rights reserved.
          </div>
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem' }}>
            <span style={{ cursor: 'pointer' }} onClick={() => setPage('home')}>Home</span>
            <span style={{ cursor: 'pointer' }} onClick={() => { setPage('explore'); fetchColleges(''); }}>Directory</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setPage('compare')}>Compare</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setPage('predictor')}>Cutoff Calculator</span>
          </div>
        </div>
      </footer>

      {/* ========================================================= */}
      {/* 7. AUTHENTICATION MODAL */}
      {/* ========================================================= */}
      {showAuthModal && (
        <div className="modal-overlay" onClick={() => { setShowAuthModal(null); setAuthError(''); }}>
          <div className="glass-panel modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => { setShowAuthModal(null); setAuthError(''); }}>
              <X size={20} />
            </button>
            
            <h3 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', textAlign: 'center' }}>
              {showAuthModal === 'login' ? 'Sign In to EduNavigator' : 'Create an Account'}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '1.5rem' }}>
              {showAuthModal === 'login' ? 'Access your saved colleges, reviews, and questions.' : 'Start saving comparisons and writing student reviews.'}
            </p>

            {authError && (
              <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--danger-light)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', color: '#fecaca', fontSize: '0.85rem', marginBottom: '1rem', alignItems: 'center' }}>
                <AlertCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={authForm.id ? undefined : handleAuthSubmit}>
              {showAuthModal === 'signup' && (
                <div className="input-group">
                  <label className="input-label">Username</label>
                  <input 
                    type="text" 
                    name="username"
                    required
                    placeholder="Enter a unique username"
                    className="input-field" 
                    value={authForm.username}
                    onChange={handleAuthChange}
                  />
                </div>
              )}

              <div className="input-group">
                <label className="input-label">Email Address</label>
                <input 
                  type="email" 
                  name="email"
                  required
                  placeholder="name@example.com"
                  className="input-field" 
                  value={authForm.email}
                  onChange={handleAuthChange}
                />
              </div>

              <div className="input-group" style={{ marginBottom: '1.5rem' }}>
                <label className="input-label">Password</label>
                <input 
                  type="password" 
                  name="password"
                  required
                  placeholder="••••••••"
                  className="input-field" 
                  value={authForm.password}
                  onChange={handleAuthChange}
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>
                {showAuthModal === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {showAuthModal === 'login' ? (
                <span>
                  Don't have an account?{' '}
                  <strong style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setShowAuthModal('signup'); setAuthError(''); }}>
                    Sign Up
                  </strong>
                </span>
              ) : (
                <span>
                  Already have an account?{' '}
                  <strong style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setShowAuthModal('login'); setAuthError(''); }}>
                    Sign In
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
