# Secret Sharing System – System Design
## Overview

This project implements a secret sharing system with:
A Python Flask backend exposing REST APIs
A Node.js Ink-based CLI frontend as the primary client

# System Capabilities:

1. Store secrets as key/value pairs
2. Support organizations, users, teams, and admins
3. Define read/write authorization per secret for:
    specific users
    specific teams
    the whole organization

# CLI Features:

1. Login / logout
2. List visible secrets
3. Create/update secrets with scopes
4. List users and teams
5. Admin operations (create users/teams, add user to team, promote admin)