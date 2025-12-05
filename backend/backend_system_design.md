# Secret Sharing System – API & Database Schema

This document defines the database schema and REST API for the Secret Sharing system.

Authentication in this prototype uses a **token-based login** (`/auth/login`) for simplicity. All authenticated endpoints require:

```
Authorization: Bearer <api_token>
Content-Type: application/json
```

Will need to move to 0Auth2 with callback URL

---

## 1. Database Schema

Relational database implemented with SQLAlchemy.

### 1.1 Tables Overview

* `organizations`
* `users`
* `teams`
* `team_memberships`
* `secrets`
* `secret_access`

---

### 1.2 `organizations`

Stores organizations. Every user, team, and secret belongs to exactly one organization.

```sql
CREATE TABLE organizations (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);
```

---

### 1.3 `users`

Stores all users, including admins.

```sql
CREATE TABLE users (
    id        INTEGER PRIMARY KEY,
    username  TEXT NOT NULL,
    is_admin  BOOLEAN NOT NULL DEFAULT 0,
    api_token TEXT UNIQUE,
    org_id    INTEGER NOT NULL REFERENCES organizations(id),
);
```

**Fields**
* `org_id` – each user belongs to exactly one organization.

---

### 1.4 `teams`

Teams are scoped to organizations.

```sql
CREATE TABLE teams (
    id     INTEGER PRIMARY KEY,
    name   TEXT NOT NULL,
    org_id INTEGER NOT NULL REFERENCES organizations(id),
);
```

---

### 1.5 `team_memberships`

Many-to-many relationship between users and teams.

```sql
CREATE TABLE team_memberships (
    id      INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    team_id INTEGER NOT NULL REFERENCES teams(id),
);
```

---

### 1.6 `secrets`

Stores the key/value secrets.

```sql
CREATE TABLE secrets (
    id         INTEGER PRIMARY KEY,
    org_id     INTEGER NOT NULL REFERENCES organizations(id),
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
);
```

---

### 1.7 `secret_access` (ACL)

Defines read/write permissions for users, teams, and the organization.

```sql
CREATE TABLE secret_access (
    id           INTEGER PRIMARY KEY,
    secret_id    INTEGER NOT NULL REFERENCES secrets(id),
    subject_type TEXT NOT NULL,  -- 'user' | 'team' | 'org'
    subject_id   INTEGER NOT NULL,
    can_read     BOOLEAN NOT NULL DEFAULT 1,
    can_write    BOOLEAN NOT NULL DEFAULT 0
);
```

The **creator** of a secret is automatically granted full read/write access.

---

## 2. REST API Specification

## 2.1 Authentication

### POST /auth/login

Finds or creates a user and issues an API token.

**Request**

```
POST /auth/login
```

```json
{
  "username": "khoa"
}
```

**Response – 200**

```json
{
  "user": {
    "id": 2,
    "username": "khoa",
    "is_admin": false,
    "org_id": 1
  },
  "token": "xxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "created": true
}
```

---

### POST /auth/logout

Logs user out of current session.

**Request**

```
POST /auth/logout
Authorization: Bearer <token>
```

**Response – 200**

```json
{
  "message": "Logged out"
}
```

---

### GET /auth/me

Returns the current authenticated user.

**Request**

```
GET /auth/me
Authorization: Bearer <token>
```

**Response – 200**

```json
{
  "id": 2,
  "username": "khoa",
  "is_admin": false,
  "org_id": 1
}
```

---

## 2.2 Users

### GET /users

Returns all users in the caller’s organization.

```
GET /users
Authorization: Bearer <token>
```

**Response – 200**

```json
[
  {
    "id": 1,
    "username": "admin",
    "is_admin": true
  },
  {
    "id": 2,
    "username": "khoa",
    "is_admin": false
  }
]
```

---

### POST /users (Admin Only)

Creates a new user.

```
POST /users
Authorization: Bearer <token>
```

```json
{
  "username": "alice",
  "is_admin": false
}
```

**Response – 201**

```json
{
  "id": 3,
  "username": "khoa2",
  "is_admin": false
}
```

---

### POST /users/promote (Admin Only)

Promotes a user to admin.

```
POST /users/promote
Authorization: Bearer <token>
```

```json
{
  "user_id": 3
}
```

**Response – 200**

```json
{
  "message": "khoa2 promoted to admin"
}
```

---

## 2.3 Teams

### GET /teams

Lists all teams in the organization of the current user.

```
GET /teams
Authorization: Bearer <token>
```

**Response – 200**

```json
[
  { "id": 1, "name": "Team 1" },
  { "id": 2, "name": "Team 2" }
]
```

---

### POST /teams (Admin Only)

Creates a team.

```
POST /teams
Authorization: Bearer <token>
```

```json
{
  "name": "Team 3"
}
```

**Response – 201**

```json
{
  "id": 3,
  "name": "Team 3"
}
```

---

### POST /teams/add-user (Admin Only)

Adds a user to a team.

```
POST /teams/add-user
Authorization: Bearer <token>
```

```json
{
  "user_id": 3,
  "team_id": 1
}
```

**Response – 200**

```json
{
  "message": "Added khoa2 to Team 1"
}
```

---

## 2.4 Secrets

### GET /secrets

Lists all secrets the caller has read access to.

```
GET /secrets
Authorization: Bearer <token>
```

**Response – 200**

```json
[
  {
    "id": 1,
    "key": "API_KEY",
    "value": "abcd-1234",
    "created_by": 1,
    "created_at": "2025-12-04"
  },
  {
    "id": 2,
    "key": "DB_PASSWORD",
    "value": "xyz987",
    "created_by": 2,
    "created_at": "2025-12-04"
  }
]
```

---

### POST /secrets

Creates a new secret with access control list.

```
POST /secrets
Authorization: Bearer <token>
```

```json
{
  "key": "NEW_API_TOKEN",
  "value": "secretvalue123",
  "acl": {
    "read":  { "users": [], "teams": [], "org": true },
    "write": { "users": [], "teams": [], "org": false }
  }
}
```

**Response – 201**

```json
{
  "id": 3,
  "key": "NEW_API_TOKEN",
  "value": "secretvalue123"
}
```

---

### PUT /secrets/{id}

Updates secret value and/or access control list. User requires write access.

```
PUT /secrets/3
Authorization: Bearer <token>
```

```json
{
  "value": "new-secret-value-456",
  "acl": {
    "read":  { "users": [], "teams": [], "org": true },
    "write": { "users": [], "teams": [], "org": true }
  }
}
```

**Response – 200**

```json
{
  "message": "secret updated"
}
```

---

## 3. Authorization Summary

A user may **read** a secret if:

* Admin in the same org, OR
* ACL entry exists with `can_read = true` for:

  * the user,
  * one of their teams,
  * or the organization.

A user may **write** a secret if:

* Admin in the same org, OR
* ACL entry exists with `can_write = true` for:

  * the user,
  * one of their teams,
  * or the organization.

---