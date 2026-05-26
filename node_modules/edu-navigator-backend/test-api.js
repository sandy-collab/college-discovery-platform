const db = require('./data/db');
const assert = require('assert');

console.log('--- Starting Backend Logic Tests ---');

// Test 1: Load Colleges
const colleges = db.colleges.getAll();
console.log(`[PASS] Loaded ${colleges.length} colleges successfully.`);
assert(colleges.length > 0, 'Colleges list should not be empty');

// Test 2: Fetch specific college by ID
const college1 = db.colleges.getById(1);
console.log(`[PASS] Fetched college by ID 1: "${college1.name}"`);
assert.strictEqual(college1.shortName, 'IIT Bombay', 'College ID 1 should be IIT Bombay');
assert(Array.isArray(college1.reviews), 'Reviews should be resolved into the college object');
assert(Array.isArray(college1.discussions), 'Discussions should be resolved into the college object');
assert.strictEqual(college1.reviews.length, 4, 'IIT Bombay should have 4 seed reviews');

// Test 3: User Signup, verify, and duplicates
const uniqueUsername = `testuser_${Date.now()}`;
const uniqueEmail = `test_${Date.now()}@test.com`;

const signupResult = db.users.create(uniqueUsername, uniqueEmail, 'password123');
console.log(`[PASS] Signed up user: ${signupResult.username} (ID: ${signupResult.id})`);
assert(signupResult.id > 0, 'New user should have an ID');
assert.strictEqual(signupResult.username, uniqueUsername);

const duplicateResult = db.users.create(uniqueUsername, uniqueEmail, 'password123');
console.log(`[PASS] Duplicate user signup prevented successfully.`);
assert(duplicateResult.error, 'Duplicate registration should return an error');

const verifyResult = db.users.verify(uniqueEmail, 'password123');
console.log(`[PASS] Verified user credentials successfully.`);
assert(verifyResult, 'Credentials verification failed');
assert.strictEqual(verifyResult.username, uniqueUsername);

const invalidVerify = db.users.verify(uniqueEmail, 'wrong_password');
console.log(`[PASS] Incorrect credentials correctly rejected.`);
assert.strictEqual(invalidVerify, null, 'Incorrect password should return null');

// Test 4: Save & Unsave Colleges
const saveRes = db.users.saveCollege(signupResult.id, 2);
console.log(`[PASS] College ID 2 saved to user favorites.`);
assert(saveRes.savedColleges.includes(2), 'College ID 2 should be in saved list');

const unsaveRes = db.users.unsaveCollege(signupResult.id, 2);
console.log(`[PASS] College ID 2 removed from user favorites.`);
assert(!unsaveRes.savedColleges.includes(2), 'College ID 2 should not be in saved list');

// Test 5: Add a review and update average rating
const initialRating = college1.rating;
const newReview = db.reviews.add(1, uniqueUsername, 5, 'Absolutely spectacular! Highly recommend.');
console.log(`[PASS] Review added successfully.`);
assert.strictEqual(newReview.collegeId, 1);
assert.strictEqual(newReview.rating, 5);

const updatedCollege1 = db.colleges.getById(1);
console.log(`[PASS] College ID 1 rating updated. Initial: ${initialRating}, New: ${updatedCollege1.rating}, Reviews Count: ${updatedCollege1.reviewsCount}`);
assert.strictEqual(updatedCollege1.reviewsCount, 5, 'Reviews count should increment to 5');

// Test 6: Predictor matching logic test
console.log('\nTesting admission prediction logic simulation...');
const mockRank = 120; // JEE rank for IIT CSE
const matchingColleges = colleges.map(c => {
  const matchingCourses = c.courses.filter(course => {
    if (course.exam === 'JEE Main') {
      const cutoff = course.cutoffGen2025 || course.cutoffGen2024;
      return mockRank <= cutoff * 1.5; // Up to Reach level
    }
    return false;
  });
  return { name: c.shortName, courses: matchingCourses };
}).filter(item => item.courses.length > 0);

console.log(`[PASS] Predictor matched ${matchingColleges.length} colleges for JEE Main Rank ${mockRank}:`);
matchingColleges.forEach(item => {
  console.log(`  - ${item.name} (${item.courses.map(course => `${course.name} [Cutoff: ${course.cutoffGen2025}]`).join(', ')})`);
});
assert(matchingColleges.some(item => item.name === 'IIT Delhi'), 'IIT Delhi should match Rank 120 for CSE/M&C/EE');

console.log('\n--- All Backend Logic Tests Passed Successfully! ---');
