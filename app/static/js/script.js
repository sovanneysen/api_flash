// ---------- API base URL ----------
const API_BASE = '';

// Helper: show toast message
function showToast(message, type = 'success') {
    const toastDiv = document.createElement('div');
    toastDiv.className = `toast align-items-center text-white bg-${type} border-0`;
    toastDiv.setAttribute('role', 'alert');
    toastDiv.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>`;
    document.getElementById('toastContainer').appendChild(toastDiv);
    const bsToast = new bootstrap.Toast(toastDiv, { autohide: true, delay: 3000 });
    bsToast.show();
    toastDiv.addEventListener('hidden.bs.toast', () => toastDiv.remove());
}

// JWT handling
function getToken() { return localStorage.getItem('access_token'); }
function setToken(token) { localStorage.setItem('access_token', token); }
function removeToken() { localStorage.removeItem('access_token'); }
function isLoggedIn() { return !!getToken(); }

async function fetchAPI(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Request failed');
    return data;
}

// Update UI based on login state
async function updateNavbar() {
    const loggedIn = isLoggedIn();
    const authLinks = document.getElementById('authLinks');
    const userInfo = document.getElementById('userInfo');
    const adminLink = document.getElementById('adminLink');

    if (loggedIn) {
        authLinks.style.display = 'none';
        userInfo.style.display = 'flex';
        try {
            const profile = await fetchAPI('/profile');
            document.getElementById('usernameDisplay').innerText = `👤 ${profile.username}`;
            adminLink.style.display = profile.is_admin ? 'block' : 'none';
        } catch (e) { console.error(e); }
    } else {
        authLinks.style.display = 'flex';
        userInfo.style.display = 'none';
        adminLink.style.display = 'none';
    }
    updateCartCount();
}

async function updateCartCount() {
    if (!isLoggedIn()) {
        document.getElementById('cartCount').innerText = '0';
        return;
    }
    try {
        const cart = await fetchAPI('/cart');
        const count = cart.cart.reduce((sum, item) => sum + item.quantity, 0);
        document.getElementById('cartCount').innerText = count;
    } catch (e) { console.error(e); }
}

// ------ Views ------
async function showProducts() {
    const container = document.getElementById('mainContent');
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const products = await fetchAPI('/products');
        let html = `<h2>Our Products</h2><div class="row">`;
        products.forEach(p => {
            html += `
                <div class="col-md-4 mb-4">
                    <div class="card product-card h-100">
                        <div class="card-body">
                            <h5 class="card-title">${escapeHtml(p.name)}</h5>
                            <p class="card-text">${escapeHtml(p.description || 'No description')}</p>
                            <p class="card-text"><strong>$${p.price}</strong> (stock: ${p.stock})</p>
                            ${isLoggedIn() ? `<button class="btn btn-primary" onclick="addToCart(${p.id})">Add to Cart</button>` : '<button class="btn btn-secondary" disabled>Login to buy</button>'}
                        </div>
                    </div>
                </div>`;
        });
        html += `</div>`;
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

async function addToCart(productId, quantity = 1) {
    if (!isLoggedIn()) { showToast('Please login first', 'warning'); showLogin(); return; }
    try {
        await fetchAPI('/cart', { method: 'POST', body: JSON.stringify({ product_id: productId, quantity }) });
        showToast('Added to cart', 'success');
        updateCartCount();
    } catch (e) { showToast(e.message, 'danger'); }
}

async function showCart() {
    if (!isLoggedIn()) { showToast('Please login', 'warning'); showLogin(); return; }
    const container = document.getElementById('mainContent');
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const data = await fetchAPI('/cart');
        const items = data.cart;
        if (items.length === 0) {
            container.innerHTML = `<div class="alert alert-info">Your cart is empty. <a href="#" onclick="showProducts()">Shop now</a></div>`;
            return;
        }
        let total = 0;
        let html = `<h2>Shopping Cart</h2><table class="table table-bordered"><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Subtotal</th><th></th></tr></thead><tbody>`;
        items.forEach(item => {
            total += item.subtotal;
            html += `<tr>
                        <td>${escapeHtml(item.name)}</td>
                        <td>${item.quantity}</td>
                        <td>$${item.price}</td>
                        <td>$${item.subtotal}</td>
                        <td><button class="btn btn-sm btn-danger" onclick="removeFromCart(${item.product_id})">Remove</button></td>
                     </tr>`;
        });
        html += `</tbody><tfoot><tr><td colspan="3"><strong>Total</strong></td><td><strong>$${total.toFixed(2)}</strong></td><td></td></tr></tfoot></table>`;
        html += `<button class="btn btn-success" onclick="checkout()">Proceed to Checkout</button>`;
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

async function removeFromCart(productId) {
    try {
        await fetchAPI(`/cart/item/${productId}`, { method: 'DELETE' });
        showToast('Item removed', 'info');
        showCart();
        updateCartCount();
    } catch (e) { showToast(e.message, 'danger'); }
}

async function checkout() {
    try {
        const result = await fetchAPI('/checkout', { method: 'POST' });
        showToast(`Order placed! Order ID: ${result.order_id}`, 'success');
        updateCartCount();
        showOrders();
    } catch (e) { showToast(e.message, 'danger'); }
}

async function showOrders() {
    if (!isLoggedIn()) { showToast('Please login', 'warning'); showLogin(); return; }
    const container = document.getElementById('mainContent');
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const data = await fetchAPI('/orders');
        const orders = data.orders;
        if (orders.length === 0) {
            container.innerHTML = `<div class="alert alert-info">You have no orders yet.</div>`;
            return;
        }
        let html = `<h2>Your Orders</h2>`;
        orders.forEach(order => {
            html += `<div class="card mb-3"><div class="card-header">Order #${order.order_id} – ${order.status} – ${new Date(order.created_at).toLocaleString()}</div>
                     <div class="card-body"><p>Total: $${order.total_amount}</p><ul>`;
            order.items.forEach(item => {
                html += `<li>${item.quantity} x ${item.product_name} @ $${item.price}</li>`;
            });
            html += `</ul></div></div>`;
        });
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

// Auth forms
function showLogin() {
    document.getElementById('mainContent').innerHTML = `
        <div class="row justify-content-center"><div class="col-md-6">
            <h2>Login</h2>
            <form id="loginForm">
                <div class="mb-3"><label>Username</label><input type="text" id="loginUsername" class="form-control" required></div>
                <div class="mb-3"><label>Password</label><input type="password" id="loginPassword" class="form-control" required></div>
                <button type="submit" class="btn btn-primary">Login</button>
            </form>
        </div></div>`;
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        try {
            const data = await fetchAPI('/login', { method: 'POST', body: JSON.stringify({ username, password }) });
            setToken(data.access_token);
            showToast('Login successful', 'success');
            await updateNavbar();
            showProducts();
        } catch (e) { showToast(e.message, 'danger'); }
    });
}

function showRegister() {
    document.getElementById('mainContent').innerHTML = `
        <div class="row justify-content-center"><div class="col-md-6">
            <h2>Register</h2>
            <form id="registerForm">
                <div class="mb-3"><label>Username</label><input type="text" id="regUsername" class="form-control" required></div>
                <div class="mb-3"><label>Email</label><input type="email" id="regEmail" class="form-control" required></div>
                <div class="mb-3"><label>Password</label><input type="password" id="regPassword" class="form-control" required></div>
                <div class="mb-3 form-check"><input type="checkbox" id="regAdmin" class="form-check-input"> Admin (if you have permission)</div>
                <button type="submit" class="btn btn-primary">Register</button>
            </form>
        </div></div>`;
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const isAdmin = document.getElementById('regAdmin').checked;
        try {
            await fetchAPI('/register', { method: 'POST', body: JSON.stringify({ username, email, password, is_admin: isAdmin }) });
            showToast('Registration successful! Please login.', 'success');
            showLogin();
        } catch (e) { showToast(e.message, 'danger'); }
    });
}

function showAdminPanel() {
    if (!isLoggedIn()) return;
    document.getElementById('mainContent').innerHTML = `
        <h2>Admin Panel</h2>
        <div class="card p-3">
            <h4>Add New Product</h4>
            <form id="adminProductForm">
                <div class="mb-2"><label>Name</label><input type="text" id="prodName" class="form-control" required></div>
                <div class="mb-2"><label>Description</label><textarea id="prodDesc" class="form-control"></textarea></div>
                <div class="mb-2"><label>Price</label><input type="number" step="0.01" id="prodPrice" class="form-control" required></div>
                <div class="mb-2"><label>Stock</label><input type="number" id="prodStock" class="form-control" value="0"></div>
                <div class="mb-2"><label>Image URL</label><input type="text" id="prodImage" class="form-control"></div>
                <button type="submit" class="btn btn-success">Create Product</button>
            </form>
        </div>`;
    document.getElementById('adminProductForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('prodName').value;
        const description = document.getElementById('prodDesc').value;
        const price = parseFloat(document.getElementById('prodPrice').value);
        const stock = parseInt(document.getElementById('prodStock').value);
        const image_url = document.getElementById('prodImage').value;
        try {
            await fetchAPI('/products', { method: 'POST', body: JSON.stringify({ name, description, price, stock, image_url }) });
            showToast('Product created', 'success');
            showProducts();
        } catch (e) { showToast(e.message, 'danger'); }
    });
}

function logout() {
    removeToken();
    updateNavbar();
    showProducts();
    showToast('Logged out', 'info');
}

function escapeHtml(str) { if (!str) return ''; return str.replace(/[&<>]/g, function (m) { if (m === '&') return '&amp;'; if (m === '<') return '&lt;'; if (m === '>') return '&gt;'; return m; }); }

// Initial load
updateNavbar().then(() => showProducts());

async function showAdminOrders() {
    if (!isLoggedIn()) { showToast('Please login', 'warning'); return; }
    try {
        const data = await fetchAPI('/admin/orders');
        const orders = data.orders;
        const tbody = document.getElementById('ordersTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        orders.forEach(order => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td>${order.order_id}</td>
                <td>${escapeHtml(order.username)}</td>
                <td>${new Date(order.created_at).toLocaleString()}</td>
                <td>$${order.total_amount}</td>
                <td class="status-${order.order_id}">${order.status}</td>
                <td>
                    <select class="form-select form-select-sm" onchange="updateOrderStatus(${order.order_id}, this.value)">
                        <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="paid" ${order.status === 'paid' ? 'selected' : ''}>Paid</option>
                        <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option>
                    </select>
                </td>
            `;
        });
    } catch (e) { showToast(e.message, 'danger'); }
}

async function updateOrderStatus(orderId, newStatus) {
    try {
        await fetchAPI(`/admin/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus })
        });
        showToast(`Order #${orderId} status updated to ${newStatus}`, 'success');
        // Update displayed status in table
        const statusSpan = document.querySelector(`.status-${orderId}`);
        if (statusSpan) statusSpan.innerText = newStatus;
    } catch (e) { showToast(e.message, 'danger'); }
}