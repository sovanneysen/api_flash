// ----- Helpers -----
const API_BASE = '/api';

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

function getToken() { return localStorage.getItem('access_token'); }
function setToken(token) { localStorage.setItem('access_token', token); }
function removeToken() { localStorage.removeItem('access_token'); }
function isLoggedIn() { return !!getToken(); }

async function fetchAPI(endpoint, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Request failed');
    return data;
}

// ----- Navbar & Admin Links -----
async function updateNavbar() {
    const loggedIn = isLoggedIn();
    const authLinks = document.getElementById('authLinks');
    const userInfo = document.getElementById('userInfo');
    const adminOrdersLink = document.getElementById('adminOrdersLink');
    const adminAddLink = document.getElementById('adminAddLink');

    if (loggedIn) {
        authLinks.style.display = 'none';
        userInfo.style.display = 'flex';
        try {
            const profile = await fetchAPI('/profile');
            document.getElementById('usernameDisplay').innerText = `👤 ${profile.username}`;
            if (profile.is_admin) {
                adminOrdersLink.style.display = 'block';
                adminAddLink.style.display = 'block';
            } else {
                adminOrdersLink.style.display = 'none';
                adminAddLink.style.display = 'none';
            }
        } catch (e) { console.error(e); }
    } else {
        authLinks.style.display = 'flex';
        userInfo.style.display = 'none';
        adminOrdersLink.style.display = 'none';
        adminAddLink.style.display = 'none';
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

// ----- Products Page -----
async function loadProducts() {
    const container = document.getElementById('productList');
    if (!container) return;
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const products = await fetchAPI('/products');
        let html = '';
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
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

async function addToCart(productId, quantity = 1) {
    if (!isLoggedIn()) { showToast('Please login first', 'warning'); window.location.href = '/'; return; }
    try {
        await fetchAPI('/cart', { method: 'POST', body: JSON.stringify({ product_id: productId, quantity }) });
        showToast('Added to cart', 'success');
        updateCartCount();
    } catch (e) { showToast(e.message, 'danger'); }
}

// ----- Cart Page -----
async function loadCart() {
    const container = document.getElementById('cartContent');
    if (!container) return;
    if (!isLoggedIn()) {
        container.innerHTML = '<div class="alert alert-warning">Please login to view your cart.</div>';
        return;
    }
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const data = await fetchAPI('/cart');
        const items = data.cart;
        if (items.length === 0) {
            container.innerHTML = '<div class="alert alert-info">Your cart is empty.</div>';
            return;
        }
        let total = 0;
        let html = `<table class="table table-bordered"><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Subtotal</th><th></th></tr></thead><tbody>`;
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
        loadCart();
        updateCartCount();
    } catch (e) { showToast(e.message, 'danger'); }
}

async function checkout() {
    try {
        const result = await fetchAPI('/checkout', { method: 'POST' });
        showToast(`Order placed! Order ID: ${result.order_id}`, 'success');
        updateCartCount();
        window.location.href = '/orders';
    } catch (e) { showToast(e.message, 'danger'); }
}

// ----- User Orders Page -----
async function loadOrders() {
    const container = document.getElementById('ordersContent');
    if (!container) return;
    if (!isLoggedIn()) {
        container.innerHTML = '<div class="alert alert-warning">Please login to view your orders.</div>';
        return;
    }
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const data = await fetchAPI('/orders');
        const orders = data.orders;
        if (orders.length === 0) {
            container.innerHTML = '<div class="alert alert-info">You have no orders yet.</div>';
            return;
        }
        let html = '';
        orders.forEach(order => {
            html += `<div class="card mb-3">
                        <div class="card-header">Order #${order.order_id} – ${order.status} – ${new Date(order.created_at).toLocaleString()}</div>
                        <div class="card-body">
                            <p>Total: $${order.total_amount}</p>
                            <ul>`;
            order.items.forEach(item => {
                html += `<li>${item.quantity} x ${item.product_name} @ $${item.price}</li>`;
            });
            html += `</ul></div></div>`;
        });
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

// ----- Admin Orders Page -----
async function loadAdminOrders() {
    const container = document.getElementById('adminOrdersTable');
    if (!container) return;
    if (!isLoggedIn()) {
        container.innerHTML = '<div class="alert alert-warning">Please login as admin.</div>';
        return;
    }
    container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
    try {
        const data = await fetchAPI('/admin/orders');
        const orders = data.orders;
        if (orders.length === 0) {
            container.innerHTML = '<div class="alert alert-info">No orders yet.</div>';
            return;
        }
        let html = `<table class="table table-bordered table-hover">
                        <thead>
                            <tr><th>Order ID</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Change Status</th></tr>
                        </thead><tbody>`;
        orders.forEach(order => {
            html += `<tr>
                        <td>${order.order_id}</td>
                        <td>${escapeHtml(order.username)}</td>
                        <td>${new Date(order.created_at).toLocaleString()}</td>
                        <td>$${order.total_amount}</td>
                        <td id="status-${order.order_id}">${order.status}</td>
                        <td>
                            <select class="form-select form-select-sm" onchange="updateOrderStatus(${order.order_id}, this.value)">
                                <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
                                <option value="paid" ${order.status === 'paid' ? 'selected' : ''}>Paid</option>
                                <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option>
                            </select>
                        </td>
                     </tr>`;
        });
        html += `</tbody></table>`;
        container.innerHTML = html;
    } catch (e) { container.innerHTML = `<div class="alert alert-danger">${e.message}</div>`; }
}

async function updateOrderStatus(orderId, newStatus) {
    try {
        await fetchAPI(`/admin/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus })
        });
        showToast(`Order #${orderId} status updated to ${newStatus}`, 'success');
        document.getElementById(`status-${orderId}`).innerText = newStatus;
    } catch (e) { showToast(e.message, 'danger'); }
}

// ----- Add Product Page (Admin) -----
function initAddProductForm() {
    const form = document.getElementById('productForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('prodName').value;
        const description = document.getElementById('prodDesc').value;
        const price = parseFloat(document.getElementById('prodPrice').value);
        const stock = parseInt(document.getElementById('prodStock').value);
        const image_url = document.getElementById('prodImage').value;
        try {
            await fetchAPI('/products', { method: 'POST', body: JSON.stringify({ name, description, price, stock, image_url }) });
            showToast('Product created', 'success');
            window.location.href = '/';
        } catch (e) { showToast(e.message, 'danger'); }
    });
}

// ----- Login / Register (modals could be separate pages, but we keep inline) -----
function showLogin() {
    const modalHtml = `
        <div class="modal fade" id="loginModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header"><h5>Login</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
                    <div class="modal-body">
                        <form id="loginForm">
                            <div class="mb-3"><label>Username</label><input type="text" id="loginUsername" class="form-control" required></div>
                            <div class="mb-3"><label>Password</label><input type="password" id="loginPassword" class="form-control" required></div>
                            <button type="submit" class="btn btn-primary">Login</button>
                        </form>
                    </div>
                </div>
            </div>
        </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modal = new bootstrap.Modal(document.getElementById('loginModal'));
    modal.show();
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        try {
            const data = await fetchAPI('/login', { method: 'POST', body: JSON.stringify({ username, password }) });
            setToken(data.access_token);
            showToast('Login successful', 'success');
            modal.hide();
            updateNavbar();
            window.location.reload();
        } catch (e) { showToast(e.message, 'danger'); }
    });
    document.getElementById('loginModal').addEventListener('hidden.bs.modal', () => document.getElementById('loginModal').remove());
}

function showRegister() {
    const modalHtml = `
        <div class="modal fade" id="registerModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header"><h5>Register</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
                    <div class="modal-body">
                        <form id="registerForm">
                            <div class="mb-3"><label>Username</label><input type="text" id="regUsername" class="form-control" required></div>
                            <div class="mb-3"><label>Email</label><input type="email" id="regEmail" class="form-control" required></div>
                            <div class="mb-3"><label>Password</label><input type="password" id="regPassword" class="form-control" required></div>
                            <div class="mb-3 form-check"><input type="checkbox" id="regAdmin" class="form-check-input"> Admin</div>
                            <button type="submit" class="btn btn-primary">Register</button>
                        </form>
                    </div>
                </div>
            </div>
        </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modal = new bootstrap.Modal(document.getElementById('registerModal'));
    modal.show();
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const isAdmin = document.getElementById('regAdmin').checked;
        try {
            await fetchAPI('/register', { method: 'POST', body: JSON.stringify({ username, email, password, is_admin: isAdmin }) });
            showToast('Registration successful! Please login.', 'success');
            modal.hide();
            showLogin();
        } catch (e) { showToast(e.message, 'danger'); }
    });
    document.getElementById('registerModal').addEventListener('hidden.bs.modal', () => document.getElementById('registerModal').remove());
}

function logout() {
    removeToken();
    updateNavbar();
    window.location.href = '/';
    showToast('Logged out', 'info');
}

function escapeHtml(str) { if (!str) return ''; return str.replace(/[&<>]/g, function (m) { if (m === '&') return '&amp;'; if (m === '<') return '&lt;'; if (m === '>') return '&gt;'; return m; }); }

// ----- Run page‑specific initializers based on current path -----
document.addEventListener('DOMContentLoaded', () => {
    updateNavbar();
    const path = window.location.pathname;
    if (path === '/' || path === '/products') loadProducts();
    else if (path === '/cart') loadCart();
    else if (path === '/orders') loadOrders();
    else if (path === '/admin/orders') loadAdminOrders();
    else if (path === '/admin/add-product') initAddProductForm();
});