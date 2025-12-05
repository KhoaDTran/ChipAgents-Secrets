import uuid
from flask_sqlalchemy import SQLAlchemy

# Central SQLAlchemy object for the app
db = SQLAlchemy()


def init_app(app):
    """Bind the SQLAlchemy object to the Flask app."""
    db.init_app(app)


def init_db(app):
    """Create tables and seed a default org + admin.

    This function expects an app instance and runs inside the
    application context so it can access models and the DB session.
    """
    with app.app_context():
        # Import models here to ensure they are registered with SQLAlchemy
        from .models import Organization, User

        db.create_all()

        org = Organization.query.first()
        if not org:
            org = Organization(name="DefaultOrg")
            db.session.add(org)
            db.session.commit()

        admin = User.query.filter_by(is_admin=True).first()
        if not admin:
            admin = User(
                username="admin",
                is_admin=True,
                org_id=org.id,
                api_token=str(uuid.uuid4()),
            )
            db.session.add(admin)
            db.session.commit()
            print(f"[INIT] Seeded admin user with token: {admin.api_token}")
            print("      You can use this token directly for testing.")
