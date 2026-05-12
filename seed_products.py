from app import create_app
from app.models import db, Product

app = create_app()
with app.app_context():
    # Create tables if they don't exist (just in case)
    db.create_all()
    
    # Clear any old products
    Product.query.delete()
    
    # Add products
    products = [
        Product(name="Laptop", description="High performance laptop", price=999.99, stock=10),
        Product(name="Mouse", description="Wireless mouse", price=19.99, stock=50),
        Product(name="Keyboard", description="Mechanical keyboard", price=79.99, stock=25),
        Product(name="Monitor", description="27 inch 4K monitor", price=299.99, stock=8),
    ]
    db.session.add_all(products)
    db.session.commit()
    
    # Verify
    count = Product.query.count()
    print(f" Added {count} products.")
    for p in Product.query.all():
        print(f"   {p.id}: {p.name} - ${p.price}")