const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('journal.db');
const bcrypt = require('bcryptjs');

async function run() {
    const password = await bcrypt.hash('password123', 8);
    
    // 1. Ensure reviews table exists
    await new Promise(r => db.run(`CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        article_id INTEGER NOT NULL,
        editor_id INTEGER NOT NULL,
        review_text TEXT NOT NULL,
        is_forwarded INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, r));

    // 1b. Clear existing test data
    await new Promise(r => db.run("DELETE FROM users WHERE email IN ('editor@test.com', 'author@test.com')", r));
    await new Promise(r => db.run("DELETE FROM articles WHERE author_email = 'author@test.com'", r));
    await new Promise(r => db.run("DELETE FROM reviews", r));

    // 2. Create Users
    const editorId = await new Promise((res, rej) => {
        db.run("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)", 
        ['Test Editor', 'editor@test.com', password, 'editor'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Editor Created:", editorId);

    const authorId = await new Promise((res, rej) => {
        db.run("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)", 
        ['Test Author', 'author@test.com', password, 'author'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Author Created:", authorId);

    // 3. Create Article
    const articleId = await new Promise((res, rej) => {
        db.run("INSERT INTO articles (author_id, author_name, author_email, title, abstract, status, file_path) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [authorId, 'Test Author', 'author@test.com', 'Test Paper', 'Abstract', 'under review', 'uploads/test.pdf'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Article Created:", articleId);

    // 4. Create Review
    const reviewId = await new Promise((res, rej) => {
        db.run("INSERT INTO reviews (article_id, editor_id, review_text) VALUES (?, ?, ?)",
        [articleId, editorId, 'Fix the abstract.'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Review Created:", reviewId);

    // 5. Forward Review
    await new Promise((res, rej) => {
        db.run("UPDATE reviews SET is_forwarded = 1 WHERE id = ?", [reviewId], function(err) {
            if (err) rej(err); else res();
        });
    });
    console.log("Review Forwarded");

    // 6. Verify Reflection in Article Query (as used by Author Dashboard)
    db.all(`SELECT articles.*, reviews.review_text, reviews.is_forwarded
            FROM articles 
            LEFT JOIN reviews ON articles.id = reviews.article_id AND reviews.is_forwarded = 1
            WHERE articles.author_id = ?`, [authorId], (err, rows) => {
        if (err) {
            console.error("VERIFICATION_FAILED:", err.message);
        } else {
            console.log("VERIFICATION_RESULT:", JSON.stringify(rows));
        }
        db.close();
    });
}

run().catch(err => {
    console.error(err);
    db.close();
});
