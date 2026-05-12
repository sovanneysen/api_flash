from app import create_app
from app.models import db, Product

app = create_app()
with app.app_context():
    # Delete any existing products
    Product.query.delete()
    
    # Add sample products
    products_data = [
        {"name": "Laptop", "description": "High performance laptop", "price": 999.99, "stock": 10},
        {"name": "Mouse", "description": "Wireless mouse", "price": 19.99, "stock": 50},
        {"name": "Keyboard", "description": "Mechanical keyboard", "price": 79.99, "stock": 25},
        {"name": "Monitor", "description": "27 inch 4K monitor", "price": 299.99, "stock": 8},
    ]
    for data in products_data:
        p = Product(**data)
        db.session.add(p)
    db.session.commit()
    print("Products added successfully!")
    print("Now go to http://localhost:5000/products - you should see JSON data.")