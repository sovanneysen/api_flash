from flask_restful import Resource, reqparse
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, CartItem, Product

cart_parser = reqparse.RequestParser()
cart_parser.add_argument('product_id', type=int, required=True)
cart_parser.add_argument('quantity', type=int, required=True)

class Cart(Resource):
    @jwt_required()
    def get(self):
        user_id = int(get_jwt_identity())
        items = CartItem.query.filter_by(user_id=user_id).all()
        cart_data = []
        for item in items:
            cart_data.append({
                'product_id': item.product_id,
                'name': item.product.name,
                'quantity': item.quantity,
                'price': item.product.price,
                'subtotal': item.quantity * item.product.price
            })
        return {'cart': cart_data}, 200

    @jwt_required()
    def post(self):
        user_id = int(get_jwt_identity())
        data = cart_parser.parse_args()
        product = Product.query.get_or_404(data['product_id'])

        if product.stock < data['quantity']:
            return {'message': 'Insufficient stock'}, 400

        cart_item = CartItem.query.filter_by(user_id=user_id, product_id=data['product_id']).first()
        if cart_item:
            cart_item.quantity += data['quantity']
        else:
            cart_item = CartItem(user_id=user_id, product_id=data['product_id'], quantity=data['quantity'])
            db.session.add(cart_item)
        db.session.commit()
        return {'message': 'Item added to cart'}, 200

class CartItemDelete(Resource):
    @jwt_required()
    def delete(self, product_id):
        user_id = int(get_jwt_identity())
        item = CartItem.query.filter_by(user_id=user_id, product_id=product_id).first()
        if not item:
            return {'message': 'Item not found in cart'}, 404
        db.session.delete(item)
        db.session.commit()
        return {'message': 'Item removed'}, 200