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

    api.add_resource(UserRegister, '/register')
    api.add_resource(UserLogin, '/login')
    api.add_resource(UserProfile, '/profile')
    api.add_resource(ProductList, '/products')
    api.add_resource(ProductDetail, '/products/<int:product_id>')
    api.add_resource(Cart, '/cart')
    api.add_resource(CartItemDelete, '/cart/item/<int:product_id>')
    api.add_resource(OrderList, '/orders')
    api.add_resource(OrderCheckout, '/checkout')
    api.add_resource(AdminAllOrders, '/admin/orders')
    api.add_resource(AdminUpdateOrderStatus, '/admin/orders/<int:order_id>/status')
    @app.route('/')
    def index():
        return render_template('index.html')
    @app.route('/admin/orders')
    def admin_orders_page():
        return render_template('admin_orders.html')
    return app

