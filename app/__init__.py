from flask import Flask, render_template
from flask_restful import Api
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from config import Config
from .models import db
from .resources.user import UserRegister, UserLogin, UserProfile
from .resources.product import ProductList, ProductDetail
from .resources.cart import Cart, CartItemDelete
from .resources.order import OrderList, OrderCheckout, AdminAllOrders, AdminUpdateOrderStatus

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    migrate = Migrate(app, db)
    jwt = JWTManager(app)

    api = Api(app)

    # API endpoints
    api.add_resource(UserRegister, '/api/register')
    api.add_resource(UserLogin, '/api/login')
    api.add_resource(UserProfile, '/api/profile')
    api.add_resource(ProductList, '/api/products')
    api.add_resource(ProductDetail, '/api/products/<int:product_id>')
    api.add_resource(Cart, '/api/cart')
    api.add_resource(CartItemDelete, '/api/cart/item/<int:product_id>')
    api.add_resource(OrderList, '/api/orders')
    api.add_resource(OrderCheckout, '/api/checkout')
    api.add_resource(AdminAllOrders, '/api/admin/orders')
    api.add_resource(AdminUpdateOrderStatus, '/api/admin/orders/<int:order_id>/status')

    # HTML pages
    @app.route('/')
    def products_page():
        return render_template('products.html')

    @app.route('/cart')
    def cart_page():
        return render_template('cart.html')

    @app.route('/orders')
    def orders_page():
        return render_template('orders.html')

    @app.route('/admin/orders')
    def admin_orders_page():
        return render_template('admin_orders.html')

    @app.route('/admin/add-product')
    def add_product_page():
        return render_template('add_product.html')

    return app