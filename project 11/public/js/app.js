import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, updatePassword } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, doc, query, where, updateDoc, deleteDoc, orderBy, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyD1TM9V-C2acLoYQl1NHX3VKnqN0MB26ZE",
    authDomain: "my-db-fcac2.firebaseapp.com",
    projectId: "my-db-fcac2",
    storageBucket: "my-db-fcac2.firebasestorage.app",
    messagingSenderId: "68892194879",
    appId: "1:68892194879:web:bfedc4019f973504ae208a",
    measurementId: "G-KKE7KQVWKZ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// --- UI Utilities ---
window.showToast = function(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> <span>${message}</span>`;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

window.openModal = function(modalId) { document.getElementById(modalId).classList.add('active'); };
window.closeModal = function(modalId) { document.getElementById(modalId).classList.remove('active'); };

function generateDOI(articleId) {
    const year = new Date().getFullYear();
    // Use first 4 chars of the firestore ID for DOI
    return `10.GJAR/${year}.${String(articleId).substring(0,4)}`;
}

// --- Auth State ---
let currentUserData = null;

onAuthStateChanged(auth, async (user) => {
    const authSection = document.getElementById('authSection');
    const welcomeUser = document.getElementById('welcomeUser');

    if (user) {
        // Fetch user document to get role and name
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
            currentUserData = { id: user.uid, email: user.email, ...userDoc.data() };
            localStorage.setItem('user', JSON.stringify(currentUserData));

            if (authSection) {
                authSection.innerHTML = `
                    <span style="font-weight:600; color:var(--text-secondary); margin-right: 15px;">Welcome, ${currentUserData.name}</span>
                    <button class="btn btn-primary" onclick="window.location.href='${currentUserData.role === 'admin' ? 'admin.html' : (currentUserData.role === 'editor' ? 'editor.html' : 'dashboard.html')}'">Dashboard</button>
                `;
            }
            if (welcomeUser) {
                welcomeUser.textContent = `Welcome, ${currentUserData.name}`;
                const overviewUserName = document.getElementById('overviewUserName');
                if (overviewUserName) overviewUserName.textContent = currentUserData.name;
                
                // Protect routes
                if (window.location.pathname.includes('admin.html') && currentUserData.role !== 'admin') {
                    window.location.href = 'dashboard.html';
                }
                if (window.location.pathname.includes('editor.html') && currentUserData.role !== 'editor' && currentUserData.role !== 'admin') {
                    window.location.href = 'dashboard.html';
                }
            }
        } else {
            console.error('User doc not found');
        }
    } else {
        currentUserData = null;
        localStorage.removeItem('user');
        if (window.location.pathname.includes('dashboard.html') || window.location.pathname.includes('admin.html') || window.location.pathname.includes('editor.html')) {
            window.location.href = 'index.html';
        }
    }
});

window.logout = function() {
    signOut(auth).then(() => {
        window.location.href = 'index.html';
    });
};

// Login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));
            if (userDoc.exists()) {
                const role = userDoc.data().role;
                closeModal('loginModal');
                showToast('Login successful!');
                setTimeout(() => {
                    window.location.href = role === 'admin' ? 'admin.html' : (role === 'editor' ? 'editor.html' : 'dashboard.html');
                }, 1000);
            }
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

// Register
const regForm = document.getElementById('registerForm');
if (regForm) {
    regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('regName').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;
        
        if (password !== confirmPassword) {
            showToast('Passwords do not match.', 'error');
            return;
        }
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            // Create user document
            await setDoc(doc(db, 'users', userCredential.user.uid), {
                name: name,
                email: email,
                role: 'author',
                created_at: Date.now()
            });
            closeModal('registerModal');
            showToast('Registration successful!');
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

window.updateProfile = async function(e) {
    e.preventDefault();
    const name = document.getElementById('profileName').value;
    const email = document.getElementById('profileEmail').value;
    const password = document.getElementById('profilePassword').value;
    
    try {
        const btn = e.target.querySelector('button');
        const ogText = btn.innerHTML;
        btn.innerHTML = 'Updating...'; btn.disabled = true;

        if (auth.currentUser) {
            if (password && password.length >= 6) {
                await updatePassword(auth.currentUser, password);
            }
            // Update doc
            await updateDoc(doc(db, 'users', auth.currentUser.uid), { name, email });
            showToast('Profile updated successfully');
            document.getElementById('profilePassword').value = '';
        }
        btn.innerHTML = ogText; btn.disabled = false;
    } catch (err) {
        showToast(err.message || 'Server error', 'error');
        e.target.querySelector('button').innerHTML = 'Update Profile'; e.target.querySelector('button').disabled = false;
    }
};

window.loadProfileData = function() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) {
        const nameField = document.getElementById('profileName');
        const emailField = document.getElementById('profileEmail');
        if (nameField) nameField.value = user.name || '';
        if (emailField) emailField.value = user.email || '';
    }
};

// Submit Article
const submissionForm = document.getElementById('submissionForm');
if (submissionForm) {
    submissionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const author = document.getElementById('articleAuthor').value;
        const email = document.getElementById('articleEmail').value;
        const whatsapp = document.getElementById('articleWhatsapp').value;
        const title = document.getElementById('articleTitle').value;
        const abstract = document.getElementById('articleAbstract').value;
        const captcha = document.getElementById('articleCaptcha').value;
        const fileInput = document.getElementById('articleDocument');
        
        if (captcha.trim() !== '11') {
            showToast('Incorrect CAPTCHA answer. Please try again.', 'error');
            return;
        }
        if (!fileInput.files[0]) {
            showToast('Document file is required.', 'error');
            return;
        }
        
        try {
            const btn = e.target.querySelector('button');
            const ogText = btn.textContent;
            btn.textContent = 'Submitting...'; btn.disabled = true;

            // Upload PDF
            const file = fileInput.files[0];
            const storageRef = ref(storage, `uploads/${Date.now()}_${file.name}`);
            await uploadBytes(storageRef, file);
            const downloadURL = await getDownloadURL(storageRef);

            // Create Article Document
            const docRef = await addDoc(collection(db, 'articles'), {
                author_name: author,
                author_email: email,
                whatsapp: whatsapp,
                title: title,
                abstract: abstract,
                file_path: downloadURL,
                file_name: file.name,
                author_id: auth.currentUser.uid,
                status: 'submitted',
                published: 0,
                submitted_at: Date.now(),
                doi: '' // Will update below
            });
            
            const generatedDOI = generateDOI(docRef.id);
            await updateDoc(docRef, { doi: generatedDOI });

            showToast(`SUCCESS: Article submitted! Track ID: GJAR-${docRef.id.slice(0,5)}`);
            e.target.reset();
            document.getElementById('fileChosenLabel').innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Choose a file';
            setTimeout(() => { if (typeof showSection === 'function') showSection('my-articles'); }, 100);

            btn.textContent = ogText; btn.disabled = false;
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

// Author Dashboard
let _cachedArticles = [];
window.loadAuthorArticles = async function() {
    const tableBody = document.getElementById('articlesTableBody');
    if (!tableBody || !auth.currentUser) return;
    try {
        const q = query(collection(db, 'articles'), where('author_id', '==', auth.currentUser.uid));
        const querySnapshot = await getDocs(q);
        const data = [];
        querySnapshot.forEach((doc) => { data.push({ id: doc.id, ...doc.data() }); });
        
        data.sort((a,b) => b.submitted_at - a.submitted_at);
        _cachedArticles = data;

        const countTotal = document.getElementById('countTotal');
        if (countTotal) {
            countTotal.textContent = data.length;
            document.getElementById('countPending').textContent = data.filter(a => a.status === 'submitted' || a.status === 'under review').length;
            document.getElementById('countApproved').textContent = data.filter(a => a.status === 'accepted').length;
        }
        window.renderArticlesTable(data);
    } catch (err) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: red;">Failed to load.</td></tr>';
    }
};

window.renderArticlesTable = function(articles) {
    const tableBody = document.getElementById('articlesTableBody');
    if (!tableBody) return;
    if (articles.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 2rem;">No articles found.</td></tr>';
        return;
    }

    tableBody.innerHTML = articles.map(article => {
        const statusClass = (article.status || '').replace(' ', '_');
        const statusLabel = (article.status || '').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const shortId = article.id.slice(0,5).toUpperCase();
        return `
            <tr>
                <td style="font-weight:600; color: var(--secondary-color);">GJAR-${shortId}</td>
                <td style="font-weight:500;">${article.title}</td>
                <td>${new Date(article.submitted_at).toLocaleDateString()}</td>
                <td><span class="status-badge status-${statusClass}">${statusLabel}</span></td>
                <td>
                    <a href="${article.file_path}" target="_blank" class="btn btn-outline" style="padding: 0.3rem 0.8rem; font-size: 0.85rem;">
                        <i class="fas fa-download"></i> Download
                    </a>
                </td>
            </tr>
        `;
    }).join('');
};

window.filterArticles = function() {
    const q = (document.getElementById('searchArticles')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('filterStatus')?.value || 'all';
    let filtered = _cachedArticles;
    if (q) filtered = filtered.filter(a => a.title.toLowerCase().includes(q) || a.id.toLowerCase().includes(q));
    if (statusFilter !== 'all') filtered = filtered.filter(a => a.status === statusFilter);
    window.renderArticlesTable(filtered);
};

// Admin APIs
let _cachedAdminArticles = [];
window.loadAdminArticles = async function() {
    const tableBody = document.getElementById('adminArticlesTableBody');
    if (!tableBody) return;
    try {
        const querySnapshot = await getDocs(collection(db, 'articles'));
        const data = [];
        querySnapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
        data.sort((a,b) => b.submitted_at - a.submitted_at);
        _cachedAdminArticles = data;
        window.renderAdminArticlesTable(data);
    } catch (err) {
        tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; color: red;">Failed to load data.</td></tr>';
    }
};

window.renderAdminArticlesTable = function(articles) {
    const tableBody = document.getElementById('adminArticlesTableBody');
    if (!tableBody) return;
    if (articles.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 2rem;">No submissions found.</td></tr>';
        return;
    }
    tableBody.innerHTML = articles.map(article => {
        const statusClass = (article.status || '').replace(' ', '_');
        const statusLabel = (article.status || '').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const shortId = article.id.slice(0,5).toUpperCase();
        return `
            <tr>
                <td style="font-weight:600; color: var(--secondary-color);">GJAR-${shortId}</td>
                <td style="font-weight:500;">${article.author_name || '—'}</td>
                <td>${article.title}</td>
                <td><a href="mailto:${article.author_email}" style="color: var(--secondary-color);">${article.author_email || '—'}</a></td>
                <td>${new Date(article.submitted_at).toLocaleDateString()}</td>
                <td><span class="status-badge status-${statusClass}">${statusLabel}</span></td>
                <td style="text-align: center;">
                    <div style="display: flex; gap: 5px; justify-content: center; flex-wrap: wrap;">
                        <button class="action-btn btn-approve" title="Approve" onclick="updateArticleStatus('${article.id}', 'accepted')"><i class="fas fa-check"></i></button>
                        <button class="action-btn btn-review" title="Under Review" onclick="updateArticleStatus('${article.id}', 'under review')"><i class="fas fa-hourglass-half"></i></button>
                        <button class="action-btn btn-reject" title="Reject" onclick="updateArticleStatus('${article.id}', 'rejected')"><i class="fas fa-times"></i></button>
                        <button class="action-btn" style="background:#fefcbf;color:#744210;" title="Reviews" onclick="loadArticleReviews('${article.id}')"><i class="fas fa-comment-dots"></i></button>
                        <button class="action-btn" style="background:#e9d8fd;color:#553c9a;" title="Details" onclick="openArticleDetails('${article.id}')"><i class="fas fa-cog"></i></button>
                        <button class="action-btn btn-delete" title="Delete" onclick="deleteArticle('${article.id}', '${article.file_path}')"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
};

window.filterAdminArticles = function() {
    const q = (document.getElementById('adminSearchArticles')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('adminFilterStatus')?.value || 'all';
    let filtered = _cachedAdminArticles;
    if (q) filtered = filtered.filter(a => a.title.toLowerCase().includes(q) || (a.author_name||'').toLowerCase().includes(q));
    if (statusFilter !== 'all') filtered = filtered.filter(a => a.status === statusFilter);
    window.renderAdminArticlesTable(filtered);
};

window.updateArticleStatus = async function(articleId, newStatus) {
    try {
        await updateDoc(doc(db, 'articles', articleId), { status: newStatus });
        showToast('Article status updated');
        window.loadAdminArticles();
    } catch (err) {
        showToast('Failed to update status', 'error');
    }
};

window.deleteArticle = async function(articleId, filePath) {
    if (!confirm('Are you sure you want to permanently delete this article?')) return;
    try {
        await deleteDoc(doc(db, 'articles', articleId));
        showToast('Article deleted successfully');
        window.loadAdminArticles();
    } catch (err) {
        showToast('Failed to delete article', 'error');
    }
};

window.loadAdminUsers = async function() {
    const tableBody = document.getElementById('adminUsersTableBody');
    if (!tableBody) return;
    try {
        const querySnapshot = await getDocs(collection(db, 'users'));
        const data = [];
        querySnapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
        tableBody.innerHTML = data.map(user => `
            <tr>
                <td>#${user.id.slice(0,5)}</td>
                <td style="font-weight:500;">${user.name}</td>
                <td>${user.email}</td>
                <td>
                    <select onchange="updateUserRole('${user.id}', this.value)" class="form-control" style="padding:2px 5px; font-size:0.8rem; height:auto; width:auto;">
                        <option value="author" ${user.role === 'author' ? 'selected' : ''}>AUTHOR</option>
                        <option value="editor" ${user.role === 'editor' ? 'selected' : ''}>EDITOR</option>
                        <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>ADMIN</option>
                    </select>
                </td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                <td style="text-align:center;">
                    <button class="action-btn btn-delete" onclick="deleteUser('${user.id}')" title="Delete User"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: red;">Failed to load data.</td></tr>';
    }
};

window.updateUserRole = async function(userId, newRole) {
    try {
        await updateDoc(doc(db, 'users', userId), { role: newRole });
        showToast('User role updated');
    } catch (err) {
        showToast('Failed to update role', 'error');
    }
};

window.deleteUser = async function(userId) {
    if (!confirm('Are you sure want to delete this user document?')) return;
    try {
        await deleteDoc(doc(db, 'users', userId));
        showToast('User record deleted from DB');
        window.loadAdminUsers();
    } catch(err) {
        showToast(err.message, 'error');
    }
};

window.loadAdminOverview = async function() {
    try {
        const articlesSnap = await getDocs(collection(db, 'articles'));
        const usersSnap = await getDocs(collection(db, 'users'));
        let total = 0, pending = 0, accepted = 0, rejected = 0;
        articlesSnap.forEach(doc => {
            total++;
            const s = doc.data().status;
            if (s === 'submitted' || s === 'under review') pending++;
            if (s === 'accepted') accepted++;
            if (s === 'rejected') rejected++;
        });
        document.getElementById('adminStatTotal').textContent = total;
        document.getElementById('adminStatPending').textContent = pending;
        document.getElementById('adminStatAccepted').textContent = accepted;
        document.getElementById('adminStatRejected').textContent = rejected;
        document.getElementById('adminStatUsers').textContent = usersSnap.size;
    } catch (err) { }
};

window.openArticleDetails = function(articleId) {
    const article = _cachedAdminArticles.find(a => a.id === articleId);
    if (!article) return;
    document.getElementById('detailArticleId').value = article.id;
    document.getElementById('detailNotes').value = article.admin_notes || '';
    document.getElementById('detailPlagiarism').value = article.plagiarism_status || 'not checked';
    document.getElementById('detailVolume').value = article.volume || '';
    document.getElementById('detailIssue').value = article.issue || '';
    openModal('articleDetailsModal');
};

const detailsForm = document.getElementById('articleDetailsForm');
if (detailsForm) {
    detailsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('detailArticleId').value;
        try {
            await updateDoc(doc(db, 'articles', id), {
                admin_notes: document.getElementById('detailNotes').value,
                plagiarism_status: document.getElementById('detailPlagiarism').value,
                volume: document.getElementById('detailVolume').value,
                issue: document.getElementById('detailIssue').value
            });
            showToast('Article details saved');
            closeModal('articleDetailsModal');
            window.loadAdminArticles();
        } catch (err) { showToast('Error saving details', 'error'); }
    });
}

window.publishArticle = async function() {
    const id = document.getElementById('detailArticleId').value;
    try {
        await updateDoc(doc(db, 'articles', id), {
            published: 1,
            volume: document.getElementById('detailVolume').value,
            issue: document.getElementById('detailIssue').value
        });
        showToast('Article published to public page!');
        closeModal('articleDetailsModal');
        window.loadAdminArticles();
    } catch(err) { showToast('Failed to publish', 'error'); }
};

window.loadArticleReviews = async function(articleId) {
    try {
        const q = query(collection(db, 'reviews'), where('article_id', '==', articleId));
        const snap = await getDocs(q);
        const container = document.getElementById('adminReviewsList');
        if (!container) return;
        
        let html = '';
        snap.forEach(d => {
            const r = d.data();
            html += `
                <div style="padding:1rem; border:1px solid var(--border-color); border-radius:var(--radius); margin-bottom:1rem;">
                    <p style="white-space:pre-wrap;">${r.review_text}</p>
                    <span style="font-size:0.8rem; color:var(--text-light);">${new Date(r.created_at).toLocaleString()}</span>
                </div>
            `;
        });
        container.innerHTML = html || '<p>No reviews yet.</p>';
        openModal('adminReviewsModal');
    } catch(err) { showToast('Error', 'error'); }
};

// Editor
window.loadEditorArticles = async function() {
    const tableBody = document.getElementById('editorArticlesTableBody');
    if (!tableBody) return;
    try {
        const q = query(collection(db, 'articles'), where('status', '==', 'under review'));
        const snap = await getDocs(q);
        if (snap.empty) {
            tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem;">No articles.</td></tr>';
            return;
        }
        let html = '';
        snap.forEach(d => {
            const a = d.data();
            html += `
                <tr>
                    <td style="font-weight:600;">GJAR-${d.id.slice(0,5).toUpperCase()}</td>
                    <td>${a.author_name}</td>
                    <td>${a.title}</td>
                    <td>${new Date(a.submitted_at).toLocaleDateString()}</td>
                    <td style="text-align:center;">
                        <button class="action-btn" onclick="openReviewModal('${d.id}', '${a.title.replace(/'/g, "\\'")}')">Review Paper</button>
                        <a href="${a.file_path}" target="_blank" class="btn btn-outline btn-sm" style="margin-left:5px;"><i class="fas fa-eye"></i> View</a>
                    </td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    } catch(err) { tableBody.innerHTML = '<tr><td colspan="5">Error</td></tr>'; }
};

window.openReviewModal = function(id, title) {
    document.getElementById('reviewArticleId').value = id;
    document.getElementById('reviewArticleTitle').textContent = title;
    openModal('reviewModal');
};

const editorReviewForm = document.getElementById('editorReviewForm');
if (editorReviewForm) {
    editorReviewForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('reviewArticleId').value;
        const text = document.getElementById('reviewText').value;
        try {
            await addDoc(collection(db, 'reviews'), {
                article_id: id,
                editor_id: auth.currentUser?.uid || 'unknown',
                review_text: text,
                created_at: Date.now()
            });
            showToast('Review submitted successfully');
            closeModal('reviewModal');
            window.loadEditorArticles();
        } catch(err) { showToast('Error', 'error'); }
    });
}

// Published
window.loadPublished = async function() {
    try {
        const q = query(collection(db, 'articles'), where('published', '==', 1), where('status', '==', 'accepted'));
        const snap = await getDocs(q);
        const data = [];
        snap.forEach(d => data.push({id: d.id, ...d.data()}));
        data.sort((a,b) => b.submitted_at - a.submitted_at);
        window._publishedArticles = data;
        if(window.renderPublished) window.renderPublished(data);
    } catch(err) {
        document.getElementById('publishedList').innerHTML = '<p style="color:red; text-align:center;">Error loading</p>';
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('dashboard.html')) {
        setTimeout(() => window.loadAuthorArticles(), 500);
    } else if (window.location.pathname.includes('admin.html')) {
        setTimeout(() => window.loadAdminOverview(), 500);
    } else if (window.location.pathname.includes('editor.html')) {
        setTimeout(() => window.loadEditorArticles(), 500);
    } else if (window.location.pathname.includes('published.html')) {
        setTimeout(() => window.loadPublished(), 500);
    }
});
