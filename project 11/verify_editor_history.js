const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('journal.db');
const bcrypt = require('bcryptjs');

async function run() {
    const password = await bcrypt.hash('editor123', 8);
    
    // Clear existing test data
    await new Promise(r => db.run("DELETE FROM users WHERE email IN ('editor_hist@test.com', 'author_hist@test.com')", r));
    await new Promise(r => db.run("DELETE FROM articles WHERE author_email = 'author_hist@test.com'", r));
    
    // 1. Create Editor
    const editorId = await new Promise((res, rej) => {
        db.run("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)", 
        ['History Editor', 'editor_hist@test.com', password, 'editor'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Editor Created:", editorId);

    // 2. Create Author & Article
    const authorId = await new Promise((res, rej) => {
        db.run("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)", 
        ['History Author', 'author_hist@test.com', password, 'author'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    
    const articleId = await new Promise((res, rej) => {
        db.run("INSERT INTO articles (author_id, author_name, author_email, title, abstract, status, file_path) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [authorId, 'History Author', 'author_hist@test.com', 'History Test Paper', 'Abstract', 'under review', 'uploads/test.pdf'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Article Created:", articleId);

    // 3. Create Review
    const reviewId = await new Promise((res, rej) => {
        db.run("INSERT INTO reviews (article_id, editor_id, review_text) VALUES (?, ?, ?)",
        [articleId, editorId, 'History feedback.'], function(err) {
            if (err) rej(err); else res(this.lastID);
        });
    });
    console.log("Review Created:", reviewId);

    // 4. Verify History Query (Equivalent to the API)
    db.all(`SELECT reviews.*, articles.title as article_title 
            FROM reviews 
            JOIN articles ON reviews.article_id = articles.id 
            WHERE reviews.editor_id = ? 
            ORDER BY reviews.created_at DESC`, [editorId], (err, rows) => {
        if (err) {
            console.error("VERIFICATION_FAILED:", err.message);
        } else {
            console.log("VERIFICATION_RESULT:", JSON.stringify(rows));
            if (rows.length > 0 && rows[0].article_title === 'History Test Paper') {
                console.log("SUCCESS: History retrieved correctly.");
            } else {
                console.error("FAILURE: History mismatch.");
            }
        }
        db.close();
    });
}

run().catch(err => {
    console.error(err);
    db.close();
});
