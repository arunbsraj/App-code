const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('journal.db');

db.get("SELECT * FROM users WHERE email = 'editor@test.com'", (err, row) => {
    if (err) {
        console.error(err.message);
    } else if (row) {
        console.log("USER_FOUND:", JSON.stringify(row));
    } else {
        console.log("USER_NOT_FOUND");
    }
    db.close();
});
