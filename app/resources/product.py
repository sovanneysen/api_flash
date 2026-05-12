from flask_restful import Resource, reqparse
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, Product, User

product_parser = reqparse.RequestParser()
product_parser.add_argument('name', required=True)
product_parser.add_argument('description')
product_parser.add_argument('price', type=float, required=True)
product_parser.add_argument('stock', type=int, default=0)
product_parser.add_argument('image_url')

class ProductList(Resource):
    def get(self):
        products = Product.query.all()
        return [{
            'id': p.id,
            'name': p.name,
            'description': p.description,
            'price': p.price,
            'stock': p.stock,
            'image_url': p.image_url
        } for p in products], 200

    @jwt_required()
    def post(self):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or not user.is_admin:
            return {'message': 'Admin access required'}, 403

        data = product_parser.parse_args()
        product = Product(**data)
        db.session.add(product)
        db.session.commit()
        return {'message': 'Product created', 'id': product.id}, 201

class ProductDetail(Resource):
    def get(self, product_id):
        product = Product.query.get_or_404(product_id)
        return {
            'id': product.id,
            'name': product.name,
            'description': product.description,
            'price': product.price,
            'stock': product.stock,
            'image_url': product.image_url
        }, 200