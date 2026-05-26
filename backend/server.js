const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const db = require('./data/db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'edu_navigator_super_secret_key_12345';

// Middlewares
app.use(cors());
app.use(express.json());

// Logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Authentication middleware
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Access token required' });
  
  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token missing' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = decoded;
    next();
  });
}

// -------------------------------------------------------------
// AUTH ENDPOINTS
// -------------------------------------------------------------

app.post('/api/auth/signup', (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields (username, email, password) are required' });
  }

  const result = db.users.create(username, email, password);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  // Generate Token
  const token = jwt.sign({ id: result.id, username: result.username }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ user: result, token });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.users.verify(email, password);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  // Generate Token
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ user, token });
});

// -------------------------------------------------------------
// COLLEGE ENDPOINTS
// -------------------------------------------------------------

// Get colleges with filtering, searching, sorting and pagination
app.get('/api/colleges', (req, res) => {
  const {
    search,
    stream,
    state,
    ownership,
    minFees,
    maxFees,
    minRating,
    sort,
    page = 1,
    limit = 10
  } = req.query;

  let colleges = db.colleges.getAll();

  // 1. Text Search (Matches name, shortName, location, overview, and courses)
  if (search) {
    const q = search.toLowerCase();
    colleges = colleges.filter(c => 
      c.name.toLowerCase().includes(q) ||
      c.shortName.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q) ||
      c.overview.toLowerCase().includes(q) ||
      c.courses.some(course => course.name.toLowerCase().includes(q))
    );
  }

  // 2. Exact Filters
  if (stream) {
    colleges = colleges.filter(c => c.stream.toLowerCase() === stream.toLowerCase());
  }
  if (state) {
    colleges = colleges.filter(c => c.state.toLowerCase() === state.toLowerCase());
  }
  if (ownership) {
    colleges = colleges.filter(c => c.ownership.toLowerCase() === ownership.toLowerCase());
  }

  // 3. Range Filters
  if (minFees) {
    colleges = colleges.filter(c => c.fees >= parseInt(minFees));
  }
  if (maxFees) {
    colleges = colleges.filter(c => c.fees <= parseInt(maxFees));
  }
  if (minRating) {
    colleges = colleges.filter(c => c.rating >= parseFloat(minRating));
  }

  // 4. Sorting
  if (sort) {
    switch (sort) {
      case 'feesAsc':
        colleges.sort((a, b) => a.fees - b.fees);
        break;
      case 'feesDesc':
        colleges.sort((a, b) => b.fees - a.fees);
        break;
      case 'ratingDesc':
        colleges.sort((a, b) => b.rating - a.rating);
        break;
      case 'placementsDesc':
        colleges.sort((a, b) => b.placements.avgPackage - a.placements.avgPackage);
        break;
      default:
        break;
    }
  }

  // 5. Pagination
  const total = colleges.length;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const startIndex = (pageNum - 1) * limitNum;
  const paginatedColleges = colleges.slice(startIndex, startIndex + limitNum);

  res.json({
    total,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.ceil(total / limitNum),
    colleges: paginatedColleges
  });
});

// Get a college by ID (with details, reviews, Q&As)
app.get('/api/colleges/:id', (req, res) => {
  const college = db.colleges.getById(req.params.id);
  if (!college) {
    return res.status(404).json({ error: 'College not found' });
  }
  res.json(college);
});

// Compare colleges by IDs (e.g. /api/compare?ids=1,2,3)
app.get('/api/compare', (req, res) => {
  const { ids } = req.query;
  if (!ids) {
    return res.status(400).json({ error: 'Parameter "ids" (comma-separated) is required' });
  }

  const collegeIds = ids.split(',').map(Number);
  const colleges = collegeIds
    .map(id => db.colleges.getById(id))
    .filter(Boolean); // Filter out null values

  res.json(colleges);
});

// -------------------------------------------------------------
// USER ENGAGEMENT ENDPOINTS (REVIEWS & DISCUSSIONS)
// -------------------------------------------------------------

// Add Review (requires auth)
app.post('/api/colleges/:id/reviews', verifyToken, (req, res) => {
  const collegeId = parseInt(req.params.id);
  const { rating, comment } = req.body;
  const username = req.user.username;

  if (!rating || !comment) {
    return res.status(400).json({ error: 'Rating and comment are required' });
  }

  const review = db.reviews.add(collegeId, username, rating, comment);
  res.status(201).json(review);
});

// Add Discussion Question (requires auth)
app.post('/api/colleges/:id/discussions', verifyToken, (req, res) => {
  const collegeId = parseInt(req.params.id);
  const { question } = req.body;
  const username = req.user.username;

  if (!question) {
    return res.status(400).json({ error: 'Question text is required' });
  }

  const discussion = db.discussions.addQuestion(collegeId, question, username);
  res.status(201).json(discussion);
});

// Add Answer to Question (requires auth)
app.post('/api/discussions/:id/answers', verifyToken, (req, res) => {
  const discussionId = parseInt(req.params.id);
  const { text } = req.body;
  const username = req.user.username;

  if (!text) {
    return res.status(400).json({ error: 'Answer text is required' });
  }

  const result = db.discussions.addAnswer(discussionId, username, text);
  if (result.error) {
    return res.status(404).json({ error: result.error });
  }

  res.status(201).json(result);
});

// -------------------------------------------------------------
// ADMISSION PREDICTOR ENDPOINT
// -------------------------------------------------------------

app.post('/api/predictor', (req, res) => {
  const { exam, rank, stream, state } = req.body;
  
  if (!exam || rank === undefined || !stream) {
    return res.status(400).json({ error: 'Exam, rank, and stream are required' });
  }

  const parsedRank = parseFloat(rank);
  if (isNaN(parsedRank)) {
    return res.status(400).json({ error: 'Rank/score must be a number' });
  }

  const colleges = db.colleges.getAll();
  const results = [];

  colleges.forEach(college => {
    // Filter by stream (e.g. Engineering, Medical, Management)
    if (college.stream.toLowerCase() !== stream.toLowerCase()) return;
    
    // Filter by state if provided
    if (state && college.state.toLowerCase() !== state.toLowerCase()) return;

    // Check each course/program's cutoff
    college.courses.forEach(course => {
      if (course.exam.toLowerCase() !== exam.toLowerCase()) return;

      const cutoff = course.cutoffGen2025 || course.cutoffGen2024;
      if (!cutoff) return;

      let likelihood = 'Reach';
      let probability = 10; // Out of 100

      if (exam.toUpperCase() === 'CAT') {
        // Percentile: Higher is better (e.g., cutoff is 99.5%, user score is 99.8%)
        const diff = parsedRank - cutoff;
        if (diff >= 0.5) {
          likelihood = 'Safe';
          probability = Math.min(99, Math.round(90 + (diff * 10)));
        } else if (diff >= -0.3) {
          likelihood = 'Target';
          probability = Math.round(60 + (diff + 0.3) * 60);
        } else if (diff >= -1.5) {
          likelihood = 'Reach';
          probability = Math.round(15 + (diff + 1.5) * 30);
        } else {
          return; // Off the charts low probability
        }
      } else {
        // Rank-based (JEE Main, NEET): Lower rank is better (e.g., cutoff is 1500, user rank is 800)
        // Check if user rank is within limits
        const ratio = parsedRank / cutoff;
        if (ratio <= 0.75) {
          likelihood = 'Safe';
          probability = Math.min(99, Math.round(95 - (ratio * 15)));
        } else if (ratio <= 1.15) {
          likelihood = 'Target';
          probability = Math.round(55 + (1.15 - ratio) * 75);
        } else if (ratio <= 1.50) {
          likelihood = 'Reach';
          probability = Math.round(15 + (1.50 - ratio) * 110);
        } else {
          return; // Rank is too high for this college course
        }
      }

      results.push({
        collegeId: college.id,
        collegeName: college.name,
        shortName: college.shortName,
        location: college.location,
        rating: college.rating,
        fees: college.fees,
        courseName: course.name,
        averagePackage: college.placements.avgPackage,
        cutoff,
        userRank: parsedRank,
        likelihood,
        probability
      });
    });
  });

  // Sort results by probability (highest first), then by average package (highest first)
  results.sort((a, b) => b.probability - a.probability || b.averagePackage - a.averagePackage);

  res.json(results);
});

// -------------------------------------------------------------
// USER SAVED ITEMS ENDPOINTS (FAVORITES & COMPARISONS)
// -------------------------------------------------------------

// Get user profile containing saved colleges and comparisons (requires auth)
app.get('/api/user/profile', verifyToken, (req, res) => {
  const userId = req.user.id;
  const user = db.users.findById(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  // Resolve saved colleges
  const allColleges = db.colleges.getAll();
  const savedColleges = (user.savedColleges || [])
    .map(id => allColleges.find(c => c.id === id))
    .filter(Boolean);

  // Resolve saved comparisons
  const savedComparisons = (user.savedComparisons || []).map(compIds => {
    return {
      collegeIds: compIds,
      colleges: compIds.map(id => {
        const c = allColleges.find(col => col.id === id);
        return c ? { id: c.id, name: c.name, shortName: c.shortName, location: c.location } : null;
      }).filter(Boolean)
    };
  });

  res.json({
    user,
    savedColleges,
    savedComparisons
  });
});

// Save a college to favorites
app.post('/api/user/saved/colleges', verifyToken, (req, res) => {
  const { collegeId } = req.body;
  if (!collegeId) return res.status(400).json({ error: 'collegeId is required' });

  const result = db.users.saveCollege(req.user.id, collegeId);
  if (result.error) return res.status(400).json({ error: result.error });

  res.json(result);
});

// Remove a college from favorites
app.delete('/api/user/saved/colleges/:id', verifyToken, (req, res) => {
  const collegeId = parseInt(req.params.id);
  const result = db.users.unsaveCollege(req.user.id, collegeId);
  if (result.error) return res.status(400).json({ error: result.error });

  res.json(result);
});

// Save a comparison
app.post('/api/user/saved/comparisons', verifyToken, (req, res) => {
  const { collegeIds } = req.body;
  if (!collegeIds || !Array.isArray(collegeIds)) {
    return res.status(400).json({ error: 'collegeIds must be an array' });
  }

  const result = db.users.saveComparison(req.user.id, collegeIds);
  if (result.error) return res.status(400).json({ error: result.error });

  res.json(result);
});

// Remove a saved comparison
app.post('/api/user/saved/comparisons/remove', verifyToken, (req, res) => {
  const { collegeIds } = req.body;
  if (!collegeIds || !Array.isArray(collegeIds)) {
    return res.status(400).json({ error: 'collegeIds must be an array' });
  }

  const result = db.users.removeComparison(req.user.id, collegeIds);
  if (result.error) return res.status(400).json({ error: result.error });

  res.json(result);
});

// Start Server
app.listen(PORT, () => {
  console.log(`EduNavigator Backend running on port ${PORT}`);
});
