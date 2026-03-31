const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'journal.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        
        db.serialize(() => {
            // Create Users Table
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT DEFAULT 'author',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Create Articles Table
            db.run(`CREATE TABLE IF NOT EXISTS articles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                abstract TEXT,
                keywords TEXT,
                whatsapp TEXT,
                author_name TEXT,
                author_email TEXT,
                file_path TEXT NOT NULL,
                author_id INTEGER,
                status TEXT DEFAULT 'submitted',
                admin_notes TEXT DEFAULT '',
                plagiarism_status TEXT DEFAULT 'not checked',
                volume TEXT DEFAULT '',
                issue TEXT DEFAULT '',
                doi TEXT DEFAULT '',
                published INTEGER DEFAULT 0,
                submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (author_id) REFERENCES users (id)
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS email_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recipient_email TEXT NOT NULL,
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Create Reviews Table
            db.run(`CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                article_id INTEGER NOT NULL,
                editor_id INTEGER NOT NULL,
                review_text TEXT NOT NULL,
                is_forwarded INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (article_id) REFERENCES articles (id),
                FOREIGN KEY (editor_id) REFERENCES users (id)
            )`);
            
            // Insert default accounts
            const bcrypt = require('bcryptjs');
            const adminPass = bcrypt.hashSync('admin123', 8);
            const editorPass = bcrypt.hashSync('editor123', 8);

            db.get("SELECT * FROM users WHERE role = 'admin'", [], (err, row) => {
                if (!row) {
                    db.run(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`, 
                    ['Admin', 'admin@journal.com', adminPass, 'admin']);
                    console.log('Default admin user created: admin@journal.com / admin123');
                }
            });

            db.get("SELECT * FROM users WHERE email = 'editor@journal.com'", [], (err, row) => {
                if (!row) {
                    db.run(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`, 
                    ['Editorial Board', 'editor@journal.com', editorPass, 'editor']);
                    console.log('Default editor user created: editor@journal.com / editor123');
                }
            });
        });
    }
});

module.exports = db;
