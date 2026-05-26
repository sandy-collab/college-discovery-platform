const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, 'db.json');

// Helper to hash password using Node.js native crypto (no compilation needed!)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
  const [salt, originalHash] = storedPassword.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

// Atomic DB read/write helper
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      throw new Error(`Database file not found at ${DB_FILE}`);
    }
    const content = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database:', err);
    return { colleges: [], users: [], reviews: [], discussions: [] };
  }
}

function writeDB(data) {
  const tempFile = `${DB_FILE}.tmp`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
    return false;
  }
}

const db = {
  // COLLEGES
  colleges: {
    getAll: () => {
      const data = readDB();
      return data.colleges || [];
    },
    getById: (id) => {
      const data = readDB();
      const college = data.colleges.find(c => c.id === parseInt(id));
      if (!college) return null;
      
      // Attach reviews and discussions dynamically
      const reviews = (data.reviews || []).filter(r => r.collegeId === college.id);
      const discussions = (data.discussions || []).filter(d => d.collegeId === college.id);
      
      return {
        ...college,
        reviews,
        discussions
      };
    },
    updateRating: (collegeId) => {
      const data = readDB();
      const reviews = (data.reviews || []).filter(r => r.collegeId === collegeId);
      const collegeIndex = data.colleges.findIndex(c => c.id === collegeId);
      
      if (collegeIndex !== -1 && reviews.length > 0) {
        const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
        const avg = parseFloat((totalRating / reviews.length).toFixed(1));
        data.colleges[collegeIndex].rating = avg;
        data.colleges[collegeIndex].reviewsCount = reviews.length;
        writeDB(data);
      }
    }
  },

  // USERS & AUTHENTICATION
  users: {
    create: (username, email, password) => {
      const data = readDB();
      if (!data.users) data.users = [];
      
      // Check if user already exists
      const exists = data.users.some(u => u.email.toLowerCase() === email.toLowerCase() || u.username.toLowerCase() === username.toLowerCase());
      if (exists) return { error: 'Username or Email already registered' };

      const newUser = {
        id: data.users.length ? Math.max(...data.users.map(u => u.id)) + 1 : 1,
        username,
        email,
        passwordHash: hashPassword(password),
        savedColleges: [], // Array of college IDs
        savedComparisons: [], // Array of arrays of college IDs
        createdAt: new Date().toISOString()
      };

      data.users.push(newUser);
      writeDB(data);

      const { passwordHash, ...userWithoutPassword } = newUser;
      return userWithoutPassword;
    },

    findByEmail: (email) => {
      const data = readDB();
      return (data.users || []).find(u => u.email.toLowerCase() === email.toLowerCase());
    },

    findById: (id) => {
      const data = readDB();
      const user = (data.users || []).find(u => u.id === parseInt(id));
      if (!user) return null;
      const { passwordHash, ...userWithoutPassword } = user;
      return userWithoutPassword;
    },

    verify: (email, password) => {
      const user = db.users.findByEmail(email);
      if (!user) return null;
      if (verifyPassword(password, user.passwordHash)) {
        const { passwordHash, ...userWithoutPassword } = user;
        return userWithoutPassword;
      }
      return null;
    },

    saveCollege: (userId, collegeId) => {
      const data = readDB();
      const userIndex = data.users.findIndex(u => u.id === parseInt(userId));
      if (userIndex === -1) return { error: 'User not found' };

      const cId = parseInt(collegeId);
      if (!data.colleges.some(c => c.id === cId)) {
        return { error: 'College not found' };
      }

      const saved = data.users[userIndex].savedColleges || [];
      if (!saved.includes(cId)) {
        saved.push(cId);
        data.users[userIndex].savedColleges = saved;
        writeDB(data);
      }
      return { success: true, savedColleges: saved };
    },

    unsaveCollege: (userId, collegeId) => {
      const data = readDB();
      const userIndex = data.users.findIndex(u => u.id === parseInt(userId));
      if (userIndex === -1) return { error: 'User not found' };

      const cId = parseInt(collegeId);
      let saved = data.users[userIndex].savedColleges || [];
      saved = saved.filter(id => id !== cId);
      
      data.users[userIndex].savedColleges = saved;
      writeDB(data);
      return { success: true, savedColleges: saved };
    },

    saveComparison: (userId, collegeIds) => {
      const data = readDB();
      const userIndex = data.users.findIndex(u => u.id === parseInt(userId));
      if (userIndex === -1) return { error: 'User not found' };

      const ids = collegeIds.map(Number);
      if (ids.length < 2) return { error: 'Need at least 2 colleges to save a comparison' };

      const savedComps = data.users[userIndex].savedComparisons || [];
      // Check if comparison already exists (order insensitive)
      const exists = savedComps.some(comp => {
        if (comp.length !== ids.length) return false;
        return ids.every(id => comp.includes(id));
      });

      if (!exists) {
        savedComps.push(ids);
        data.users[userIndex].savedComparisons = savedComps;
        writeDB(data);
      }
      return { success: true, savedComparisons: savedComps };
    },

    removeComparison: (userId, collegeIds) => {
      const data = readDB();
      const userIndex = data.users.findIndex(u => u.id === parseInt(userId));
      if (userIndex === -1) return { error: 'User not found' };

      const ids = collegeIds.map(Number);
      let savedComps = data.users[userIndex].savedComparisons || [];
      
      savedComps = savedComps.filter(comp => {
        if (comp.length !== ids.length) return true;
        return !ids.every(id => comp.includes(id));
      });

      data.users[userIndex].savedComparisons = savedComps;
      writeDB(data);
      return { success: true, savedComparisons: savedComps };
    }
  },

  // REVIEWS
  reviews: {
    add: (collegeId, username, rating, comment) => {
      const data = readDB();
      if (!data.reviews) data.reviews = [];

      const newReview = {
        id: data.reviews.length ? Math.max(...data.reviews.map(r => r.id)) + 1 : 1,
        collegeId: parseInt(collegeId),
        username,
        rating: parseFloat(rating),
        comment,
        date: new Date().toISOString().split('T')[0]
      };

      data.reviews.push(newReview);
      writeDB(data);

      // Recalculate college average rating
      db.colleges.updateRating(parseInt(collegeId));

      return newReview;
    }
  },

  // DISCUSSIONS
  discussions: {
    addQuestion: (collegeId, question, askedBy) => {
      const data = readDB();
      if (!data.discussions) data.discussions = [];

      const newQuestion = {
        id: data.discussions.length ? Math.max(...data.discussions.map(d => d.id)) + 1 : 1,
        collegeId: parseInt(collegeId),
        question,
        askedBy,
        answers: [],
        date: new Date().toISOString().split('T')[0]
      };

      data.discussions.push(newQuestion);
      writeDB(data);
      return newQuestion;
    },

    addAnswer: (discussionId, answeredBy, text) => {
      const data = readDB();
      const discIndex = data.discussions.findIndex(d => d.id === parseInt(discussionId));
      if (discIndex === -1) return { error: 'Discussion question not found' };

      const newAnswer = {
        answeredBy,
        text,
        date: new Date().toISOString().split('T')[0]
      };

      data.discussions[discIndex].answers.push(newAnswer);
      writeDB(data);
      return data.discussions[discIndex];
    }
  }
};

module.exports = db;
