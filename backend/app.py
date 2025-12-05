import os
import uuid
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from db import db, init_app, init_db
from db.models import Organization, User, Team, TeamMembership, Secret, SecretAccess



BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "app.db")

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{DB_PATH}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = "dev-secret-key"  


init_app(app)
CORS(app) 

# try:
#     app.before_first_request(lambda: init_db(app))
# except Exception:
#     pass





def get_current_user():
    """
    Read Authorization, attach user to g.current_user
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ", 1)[1].strip()
    if not token:
        return None

    user = User.query.filter_by(api_token=token).first()
    if user:
        g.current_user = user
    return user


def login_required(f):
    from functools import wraps

    @wraps(f)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Unauthorized"}), 401
        return f(*args, **kwargs)

    return wrapper


def admin_required(f):
    from functools import wraps

    @wraps(f)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Unauthorized"}), 401
        if not user.is_admin:
            return jsonify({"error": "Admin privileges required"}), 403
        return f(*args, **kwargs)

    return wrapper



@app.post("/auth/login")
def login():
    """
    - Accepts JSON input: { "username": "khoa" }
    - Creates user in default org if missing
    - Issues api_token and returns it
    Will update to OAuth flow with callback URL
    """
    data = request.get_json() or {}
    username = data.get("username")
    if not username:
        return jsonify({"error": "username is required"}), 400

    org = Organization.query.first()
    user = User.query.filter_by(username=username, org_id=org.id).first()

    created = False
    if not user:
        user = User(
            username=username,
            org_id=org.id,
            is_admin=False
        )
        created = True

    user.api_token = str(uuid.uuid4())
    db.session.add(user)
    db.session.commit()

    return jsonify({
        "user": {
            "id": user.id,
            "username": user.username,
            "is_admin": user.is_admin,
            "org_id": user.org_id,
        },
        "token": user.api_token,
        "created": created
    })


@app.post("/auth/logout")
@login_required
def logout():
    user = g.current_user
    user.api_token = None
    db.session.commit()
    return jsonify({"message": "Logged out"})


@app.get("/auth/me")
@login_required
def me():
    user = g.current_user
    return jsonify({
        "id": user.id,
        "username": user.username,
        "is_admin": user.is_admin,
        "org_id": user.org_id
    })


@app.get("/users")
@login_required
def list_users():
    user = g.current_user
    users = User.query.filter_by(org_id=user.org_id).all()
    return jsonify([
        {
            "id": u.id,
            "username": u.username,
            "is_admin": u.is_admin
        }
        for u in users
    ])


@app.post("/users")
@admin_required
def create_user():
    data = request.get_json() or {}
    username = data.get("username")
    is_admin = bool(data.get("is_admin", False))

    if not username:
        return jsonify({"error": "username is required"}), 400

    org = g.current_user.organization
    if User.query.filter_by(username=username, org_id=org.id).first():
        return jsonify({"error": "username already exists in org"}), 400

    user = User(
        username=username,
        org_id=org.id,
        is_admin=is_admin
    )
    user.api_token = str(uuid.uuid4())
    db.session.add(user)
    db.session.commit()

    return jsonify({
        "id": user.id,
        "username": user.username,
        "is_admin": user.is_admin
    }), 201


@app.post("/users/promote")
@admin_required
def promote_user():
    data = request.get_json() or {}
    user_id = data.get("user_id")
    if not user_id:
        return jsonify({"error": "user_id is required"}), 400

    org = g.current_user.organization
    user = User.query.filter_by(id=user_id, org_id=org.id).first()
    if not user:
        return jsonify({"error": "user not found in org"}), 404

    user.is_admin = True
    db.session.commit()
    return jsonify({"message": f"{user.username} promoted to admin"})


@app.get("/teams")
@login_required
def list_teams():
    org = g.current_user.organization
    teams = Team.query.filter_by(org_id=org.id).all()
    return jsonify([
        {"id": t.id, "name": t.name}
        for t in teams
    ])


@app.post("/teams")
@admin_required
def create_team():
    data = request.get_json() or {}
    name = data.get("name")
    if not name:
        return jsonify({"error": "name is required"}), 400

    org = g.current_user.organization
    if Team.query.filter_by(name=name, org_id=org.id).first():
        return jsonify({"error": "team name already exists"}), 400

    team = Team(name=name, org_id=org.id)
    db.session.add(team)
    db.session.commit()
    return jsonify({"id": team.id, "name": team.name}), 201


@app.post("/teams/add-user")
@admin_required
def add_user_to_team():
    data = request.get_json() or {}
    user_id = data.get("user_id")
    team_id = data.get("team_id")

    if not user_id or not team_id:
        return jsonify({"error": "user_id and team_id are required"}), 400

    org = g.current_user.organization
    user = User.query.filter_by(id=user_id, org_id=org.id).first()
    team = Team.query.filter_by(id=team_id, org_id=org.id).first()

    if not user or not team:
        return jsonify({"error": "user or team not found in org"}), 404

    existing = TeamMembership.query.filter_by(user_id=user.id, team_id=team.id).first()
    if existing:
        return jsonify({"message": "user already in team"})

    membership = TeamMembership(user_id=user.id, team_id=team.id)
    db.session.add(membership)
    db.session.commit()
    return jsonify({"message": f"Added {user.username} to {team.name}"})


# Secret helpers and endpoints

def user_team_ids(user: User):
    return [m.team_id for m in user.team_memberships]


def check_secret_read_access(user: User, secret: Secret) -> bool:
    if user.is_admin and user.org_id == secret.org_id:
        return True

    team_ids = user_team_ids(user)
    org_id = user.org_id

    q = SecretAccess.query.filter_by(secret_id=secret.id, can_read=True).filter(
        db.or_(
            db.and_(SecretAccess.subject_type == "user", SecretAccess.subject_id == user.id),
            db.and_(SecretAccess.subject_type == "team", SecretAccess.subject_id.in_(team_ids)),
            db.and_(SecretAccess.subject_type == "org", SecretAccess.subject_id == org_id),
        )
    )
    return db.session.query(q.exists()).scalar()


def check_secret_write_access(user: User, secret: Secret) -> bool:
    if user.is_admin and user.org_id == secret.org_id:
        return True

    team_ids = user_team_ids(user)
    org_id = user.org_id

    q = SecretAccess.query.filter_by(secret_id=secret.id, can_write=True).filter(
        db.or_(
            db.and_(SecretAccess.subject_type == "user", SecretAccess.subject_id == user.id),
            db.and_(SecretAccess.subject_type == "team", SecretAccess.subject_id.in_(team_ids)),
            db.and_(SecretAccess.subject_type == "org", SecretAccess.subject_id == org_id),
        )
    )
    return db.session.query(q.exists()).scalar()


def set_secret_acl(secret: Secret, acl: dict, creator: User):
    """
    acl = {
      "read": { "users": [1,2], "teams": [3], "org": true/false },
      "write": { "users": [...], "teams": [...], "org": true/false }
    }
    Always ensures creator has read+write.
    """
    SecretAccess.query.filter_by(secret_id=secret.id).delete()

    org_id = secret.org_id

    def add_entries(scope, can_read, can_write):
        user_ids = scope.get("users") or []
        team_ids = scope.get("teams") or []
        org_flag = scope.get("org", False)

        for uid in user_ids:
            db.session.add(SecretAccess(
                secret_id=secret.id,
                subject_type="user",
                subject_id=uid,
                can_read=can_read,
                can_write=can_write
            ))

        for tid in team_ids:
            db.session.add(SecretAccess(
                secret_id=secret.id,
                subject_type="team",
                subject_id=tid,
                can_read=can_read,
                can_write=can_write
            ))

        if org_flag:
            db.session.add(SecretAccess(
                secret_id=secret.id,
                subject_type="org",
                subject_id=org_id,
                can_read=can_read,
                can_write=can_write
            ))

    read_scope = acl.get("read") or {}
    write_scope = acl.get("write") or {}

    add_entries(read_scope, can_read=True, can_write=False)

    add_entries(write_scope, can_read=True, can_write=True)

    # Ensure creator has full access
    db.session.add(SecretAccess(
        secret_id=secret.id,
        subject_type="user",
        subject_id=creator.id,
        can_read=True,
        can_write=True
    ))



@app.get("/secrets")
@login_required
def list_secrets():
    user = g.current_user
    org = user.organization

    # All secrets in org
    secrets = Secret.query.filter_by(org_id=org.id).all()

    visible = []
    for s in secrets:
        if check_secret_read_access(user, s):
            visible.append({
                "id": s.id,
                "key": s.key,
                "value": s.value, 
                "created_by": s.created_by,
                "created_at": s.created_at.isoformat()
            })

    return jsonify(visible)


@app.post("/secrets")
@login_required
def create_secret():
    user = g.current_user
    org = user.organization

    data = request.get_json() or {}
    key = data.get("key")
    value = data.get("value")
    acl = data.get("acl") or {}

    if not key or value is None:
        return jsonify({"error": "key and value are required"}), 400

    # ensure key uniqueness in org
    if Secret.query.filter_by(org_id=org.id, key=key).first():
        return jsonify({"error": "secret key already exists in org"}), 400

    secret = Secret(
        org_id=org.id,
        key=key,
        value=value,
        created_by=user.id
    )
    db.session.add(secret)
    db.session.flush() 

    set_secret_acl(secret, acl, creator=user)
    db.session.commit()

    return jsonify({
        "id": secret.id,
        "key": secret.key,
        "value": secret.value
    }), 201


@app.put("/secrets/<int:secret_id>")
@login_required
def update_secret(secret_id):
    user = g.current_user
    secret = Secret.query.get(secret_id)
    if not secret or secret.org_id != user.org_id:
        return jsonify({"error": "secret not found"}), 404

    if not check_secret_write_access(user, secret):
        return jsonify({"error": "no write access"}), 403

    data = request.get_json() or {}
    new_value = data.get("value")
    acl = data.get("acl")

    if new_value is not None:
        secret.value = new_value

    if acl is not None:
        set_secret_acl(secret, acl, creator=user)

    db.session.commit()
    return jsonify({"message": "secret updated"})



if __name__ == "__main__":
    init_db(app)

    app.run(host="0.0.0.0", port=5000, debug=True)
