from datetime import datetime
from . import db


class Organization(db.Model):
    __tablename__ = "organizations"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String, nullable=False, unique=True)

    users = db.relationship("User", back_populates="organization")
    teams = db.relationship("Team", back_populates="organization")
    secrets = db.relationship("Secret", back_populates="organization")


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String, nullable=False)
    is_admin = db.Column(db.Boolean, default=False, nullable=False)
    api_token = db.Column(db.String, unique=True, index=True)
    org_id = db.Column(db.Integer, db.ForeignKey("organizations.id"), nullable=False)

    organization = db.relationship("Organization", back_populates="users")
    team_memberships = db.relationship("TeamMembership", back_populates="user")
    secrets_created = db.relationship("Secret", back_populates="created_by_user")


class Team(db.Model):
    __tablename__ = "teams"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String, nullable=False)
    org_id = db.Column(db.Integer, db.ForeignKey("organizations.id"), nullable=False)

    organization = db.relationship("Organization", back_populates="teams")
    memberships = db.relationship("TeamMembership", back_populates="team")


class TeamMembership(db.Model):
    __tablename__ = "team_memberships"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    team_id = db.Column(db.Integer, db.ForeignKey("teams.id"), nullable=False)

    user = db.relationship("User", back_populates="team_memberships")
    team = db.relationship("Team", back_populates="memberships")


class Secret(db.Model):
    __tablename__ = "secrets"

    id = db.Column(db.Integer, primary_key=True)
    org_id = db.Column(db.Integer, db.ForeignKey("organizations.id"), nullable=False)
    key = db.Column(db.String, nullable=False)
    value = db.Column(db.String, nullable=False)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    organization = db.relationship("Organization", back_populates="secrets")
    created_by_user = db.relationship("User", back_populates="secrets_created")
    access_entries = db.relationship("SecretAccess", back_populates="secret", cascade="all, delete-orphan")

    __table_args__ = (
        db.UniqueConstraint("org_id", "key", name="uq_org_key"),
    )


class SecretAccess(db.Model):
    """
    ACL entries:
    - subject_type: 'user', 'team', 'org'
    - subject_id: user.id or team.id or org.id
    - can_read / can_write
    """
    __tablename__ = "secret_access"

    id = db.Column(db.Integer, primary_key=True)
    secret_id = db.Column(db.Integer, db.ForeignKey("secrets.id"), nullable=False)
    subject_type = db.Column(db.String, nullable=False)  # 'user' | 'team' | 'org'
    subject_id = db.Column(db.Integer, nullable=False)
    can_read = db.Column(db.Boolean, default=True, nullable=False)
    can_write = db.Column(db.Boolean, default=False, nullable=False)

    secret = db.relationship("Secret", back_populates="access_entries")
