const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Host all static files from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Optional: Provide routes mapped to HTML files so users don't need the .html extension
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/published', (req, res) => res.sendFile(path.join(__dirname, 'public', 'published.html')));

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('Firebase Modular Client SDK handles all DB, Auth, and Storage natively.');
});
