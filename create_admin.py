from app import create_app
from app.models import db, User

app = create_app()
with app.app_context():
    # Check if admin already exists
    existing = User.query.filter_by(username="admin").first()
    if existing:
        print("Admin user already exists.")
    else:
        admin = User(username="admin", email="admin@example.com", is_admin=True)
        admin.set_password("admin123")  # you can change this password
        db.session.add(admin)
        db.session.commit()
        print(" Admin user created!")
        print("   Username: admin")
        print("   Password: admin123")