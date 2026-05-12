from flask_restful import Resource, reqparse
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, CartItem, Order, OrderItem, User   # <-- added User

class OrderCheckout(Resource):
    @jwt_required()
    def post(self):
        user_id = int(get_jwt_identity())
        cart_items = CartItem.query.filter_by(user_id=user_id).all()
        if not cart_items:
            return {'message': 'Cart is empty'}, 400

        total = 0.0
        for item in cart_items:
            if item.product.stock < item.quantity:
                return {'message': f'Insufficient stock for product: {item.product.name}'}, 400
            total += item.product.price * item.quantity

        order = Order(user_id=user_id, total_amount=total)
        db.session.add(order)
        db.session.flush()

        for item in cart_items:
            order_item = OrderItem(
                order_id=order.id,
                product_id=item.product_id,
                quantity=item.quantity,
                price=item.product.price
            )
            db.session.add(order_item)
            item.product.stock -= item.quantity
            db.session.delete(item)

        db.session.commit()
        return {'message': 'Order placed', 'order_id': order.id, 'total': total}, 201

class OrderList(Resource):
    @jwt_required()
    def get(self):
        user_id = int(get_jwt_identity())
        orders = Order.query.filter_by(user_id=user_id).all()
        result = []
        for order in orders:
            items = [{
                'product_name': item.product.name,
                'quantity': item.quantity,
                'price': item.price
            } for item in order.items]
            result.append({
                'order_id': order.id,
                'created_at': order.created_at.isoformat(),
                'total_amount': order.total_amount,
                'status': order.status,
                'items': items
            })
        return {'orders': result}, 200

# ---------- ADMIN ENDPOINTS (fixed) ----------
class AdminAllOrders(Resource):
    @jwt_required()
    def get(self):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or not user.is_admin:
            return {'message': 'Admin access required'}, 403
        
        orders = Order.query.order_by(Order.created_at.desc()).all()
        result = []
        for order in orders:
            items = [{
                'product_id': item.product_id,
                'product_name': item.product.name,
                'quantity': item.quantity,
                'price': item.price
            } for item in order.items]
            result.append({
                'order_id': order.id,
                'user_id': order.user_id,
                'username': order.user.username,
                'created_at': order.created_at.isoformat(),
                'total_amount': order.total_amount,
                'status': order.status,
                'items': items
            })
        return {'orders': result}, 200

class AdminUpdateOrderStatus(Resource):
    @jwt_required()
    def patch(self, order_id):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or not user.is_admin:
            return {'message': 'Admin access required'}, 403
        
        parser = reqparse.RequestParser()
        parser.add_argument('status', required=True, help="Status required (pending, paid, shipped)")
        data = parser.parse_args()
        
        order = Order.query.get_or_404(order_id)
        order.status = data['status']
        db.session.commit()
        return {'message': 'Order status updated', 'status': order.status}, 200
    