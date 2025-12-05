#!/usr/bin/env node
import React, { useState, useEffect } from "react";
import { render, Text, Box, useApp } from "ink";
import TextInput from "ink-text-input";

import {
  login,
  logout,
  getCurrentUser,
  fetchSecrets,
  createSecret,
  fetchUsers,
  createUser,
  promoteUser,
  fetchTeams,
  createTeam,
  addUserToTeam
} from "./api.js";

// -------------
// Steps / Screens
// -------------

const Screen = {
  MENU: "MENU",
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  LIST_SECRETS: "LIST_SECRETS",
  CREATE_SECRET_KEY: "CREATE_SECRET_KEY",
  CREATE_SECRET_VALUE: "CREATE_SECRET_VALUE",
  CREATE_SECRET_ACL_READ: "CREATE_SECRET_ACL_READ",
  CREATE_SECRET_ACL_WRITE: "CREATE_SECRET_ACL_WRITE",
  LIST_USERS: "LIST_USERS",
  LIST_TEAMS: "LIST_TEAMS",
  ADMIN_CREATE_USER: "ADMIN_CREATE_USER",
  ADMIN_CREATE_TEAM: "ADMIN_CREATE_TEAM",
  ADMIN_ADD_USER_TEAM_USERID: "ADMIN_ADD_USER_TEAM_USERID",
  ADMIN_ADD_USER_TEAM_TEAMID: "ADMIN_ADD_USER_TEAM_TEAMID",
  ADMIN_PROMOTE_USER: "ADMIN_PROMOTE_USER",
  MESSAGE: "MESSAGE"
};

const App = () => {
  const { exit } = useApp();

  const [screen, setScreen] = useState(Screen.MENU);
  const [input, setInput] = useState("");
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const [secrets, setSecrets] = useState([]);
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);

  // For create secret
  const [secretKey, setSecretKey] = useState("");
  const [secretValue, setSecretValue] = useState("");
  const [readScope, setReadScope] = useState("");   // "org" or ""
  const [writeScope, setWriteScope] = useState(""); // "org" or ""

  // For admin add user to team
  const [tempUserId, setTempUserId] = useState("");
  const [tempTeamId, setTempTeamId] = useState("");

  useEffect(() => {
    const u = getCurrentUser();
    if (u) setUser(u);
  }, []);

  const goMenu = () => {
    setInput("");
    setScreen(Screen.MENU);
  };

  const handleMenuSubmit = async () => {
    const choice = input.trim();
    setInput("");

    if (choice === "0") {
      exit();
      return;
    }

    if (choice === "1") {
      setScreen(Screen.LOGIN);
      return;
    }

    if (choice === "2") {
      if (!user) {
        setMessage("You must be logged in.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.LIST_SECRETS);
      await handleListSecrets();
      return;
    }

    if (choice === "3") {
      if (!user) {
        setMessage("You must be logged in.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setSecretKey("");
      setSecretValue("");
      setReadScope("");
      setWriteScope("");
      setScreen(Screen.CREATE_SECRET_KEY);
      return;
    }

    if (choice === "4") {
      if (!user) {
        setMessage("You must be logged in.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.LIST_USERS);
      await handleListUsers();
      return;
    }

    if (choice === "5") {
      if (!user) {
        setMessage("You must be logged in.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.LIST_TEAMS);
      await handleListTeams();
      return;
    }

    if (choice === "6") {
      if (!user || !user.is_admin) {
        setMessage("Admin only.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.ADMIN_CREATE_USER);
      return;
    }

    if (choice === "7") {
      if (!user || !user.is_admin) {
        setMessage("Admin only.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.ADMIN_CREATE_TEAM);
      return;
    }

    if (choice === "8") {
      if (!user || !user.is_admin) {
        setMessage("Admin only.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setTempUserId("");
      setTempTeamId("");
      setScreen(Screen.ADMIN_ADD_USER_TEAM_USERID);
      return;
    }

    if (choice === "9") {
      if (!user || !user.is_admin) {
        setMessage("Admin only.");
        setScreen(Screen.MESSAGE);
        return;
      }
      setScreen(Screen.ADMIN_PROMOTE_USER);
      return;
    }

    if (choice === "10") {
      if (!user) {
        setMessage("Not logged in.");
        setScreen(Screen.MESSAGE);
        return;
      }
      await handleLogout();
      return;
    }

    setMessage("Unknown choice");
    setScreen(Screen.MESSAGE);
  };

  // ---- Actions ----

  const handleLogin = async () => {
    const username = input.trim();
    if (!username) return;
    setInput("");

    try {
      const res = await login(username);
      setUser(res.user);
      setMessage(`Logged in as ${res.user.username}`);
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Login failed: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setMessage("Logged out.");
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Logout error: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleListSecrets = async () => {
    try {
      const data = await fetchSecrets();
      setSecrets(data);
    } catch (err) {
      setMessage(`Error listing secrets: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleListUsers = async () => {
    try {
      const data = await fetchUsers();
      setUsers(data);
    } catch (err) {
      setMessage(`Error listing users: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleListTeams = async () => {
    try {
      const data = await fetchTeams();
      setTeams(data);
    } catch (err) {
      setMessage(`Error listing teams: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleCreateSecretKey = () => {
    const key = input.trim();
    if (!key) return;
    setSecretKey(key);
    setInput("");
    setScreen(Screen.CREATE_SECRET_VALUE);
  };

  const handleCreateSecretValue = () => {
    const val = input.trim();
    setSecretValue(val);
    setInput("");
    setScreen(Screen.CREATE_SECRET_ACL_READ);
  };

  const handleCreateSecretAclRead = () => {
    // For simplicity, just org-wide or not:
    // user types "org" for org-wide read, anything else = creator only
    const val = input.trim().toLowerCase();
    setReadScope(val === "org" ? "org" : "");
    setInput("");
    setScreen(Screen.CREATE_SECRET_ACL_WRITE);
  };

  const handleCreateSecretAclWrite = async () => {
    const val = input.trim().toLowerCase();
    setWriteScope(val === "org" ? "org" : "");
    setInput("");

    // Build ACL backend expects
    const read = { users: [], teams: [], org: readScope === "org" };
    const write = { users: [], teams: [], org: writeScope === "org" };

    const payload = {
      key: secretKey,
      value: secretValue,
      acl: { read, write }
    };

    try {
      await createSecret(payload);
      setMessage(`Secret "${secretKey}" created.`);
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Error creating secret: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleAdminCreateUser = async () => {
    const username = input.trim();
    if (!username) return;
    setInput("");

    try {
      const u = await createUser(username, false);
      setMessage(`Created user ${u.username} (id=${u.id})`);
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Error creating user: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleAdminCreateTeam = async () => {
    const name = input.trim();
    if (!name) return;
    setInput("");

    try {
      const t = await createTeam(name);
      setMessage(`Created team ${t.name} (id=${t.id})`);
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Error creating team: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleAdminAddUserTeamUserId = () => {
    const id = input.trim();
    setTempUserId(id);
    setInput("");
    setScreen(Screen.ADMIN_ADD_USER_TEAM_TEAMID);
  };

  const handleAdminAddUserTeamTeamId = async () => {
    const id = input.trim();
    setTempTeamId(id);
    setInput("");

    try {
      const res = await addUserToTeam(Number(tempUserId), Number(id));
      setMessage(res.message || "User added to team");
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Error adding user to team: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  const handleAdminPromoteUser = async () => {
    const id = input.trim();
    setInput("");

    try {
      const res = await promoteUser(Number(id));
      setMessage(res.message || "User promoted");
      setScreen(Screen.MESSAGE);
    } catch (err) {
      setMessage(`Error promoting user: ${err.message}`);
      setScreen(Screen.MESSAGE);
    }
  };

  // -------------
  // Render per screen
  // -------------

  if (screen === Screen.MENU) {
    return (
      <Box flexDirection="column">
        <Text color="cyan">Secret Sharing CLI</Text>
        <Text>Backend: http://localhost:5000</Text>
        <Text>User: {user ? `${user.username} (admin=${user.is_admin})` : "not logged in"}</Text>
        <Box marginTop={1} flexDirection="column">
          <Text>Menu:</Text>
          <Text>  1) Login</Text>
          <Text>  2) List secrets</Text>
          <Text>  3) Create secret</Text>
          <Text>  4) List users</Text>
          <Text>  5) List teams</Text>
          <Text>  6) [Admin] Create user</Text>
          <Text>  7) [Admin] Create team</Text>
          <Text>  8) [Admin] Add user to team</Text>
          <Text>  9) [Admin] Promote user to admin</Text>
          <Text> 10) Logout</Text>
          <Text>  0) Exit</Text>
        </Box>
        <Box marginTop={1}>
          <Text>Choose an option: </Text>
          <TextInput
            value={input}
            onChange={setInput}
            onSubmit={handleMenuSubmit}
          />
        </Box>
      </Box>
    );
  }

  if (screen === Screen.LOGIN) {
    return (
      <Box flexDirection="column">
        <Text>Login</Text>
        <Text>Enter a username (stub for OAuth social login):</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleLogin}
        />
      </Box>
    );
  }

  if (screen === Screen.LIST_SECRETS) {
    return (
      <Box flexDirection="column">
        <Text>Secrets visible to you:</Text>
        {secrets.length === 0 && <Text>(none)</Text>}
        {secrets.map((s) => (
          <Text key={s.id}>
            - [{s.id}] {s.key} = {s.value}
          </Text>
        ))}
        <Box marginTop={1}>
          <Text>Press Enter to go back to menu</Text>
          <TextInput
            value={input}
            onChange={setInput}
            onSubmit={goMenu}
          />
        </Box>
      </Box>
    );
  }

  if (screen === Screen.CREATE_SECRET_KEY) {
    return (
      <Box flexDirection="column">
        <Text>Create secret - Step 1/4</Text>
        <Text>Enter key:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleCreateSecretKey}
        />
      </Box>
    );
  }

  if (screen === Screen.CREATE_SECRET_VALUE) {
    return (
      <Box flexDirection="column">
        <Text>Create secret - Step 2/4</Text>
        <Text>Enter value:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleCreateSecretValue}
        />
      </Box>
    );
  }

  if (screen === Screen.CREATE_SECRET_ACL_READ) {
    return (
      <Box flexDirection="column">
        <Text>Create secret - Step 3/4</Text>
        <Text>
          Read scope: type "org" for org-wide read, or anything else for creator-only.
        </Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleCreateSecretAclRead}
        />
      </Box>
    );
  }

  if (screen === Screen.CREATE_SECRET_ACL_WRITE) {
    return (
      <Box flexDirection="column">
        <Text>Create secret - Step 4/4</Text>
        <Text>
          Write scope: type "org" for org-wide write, or anything else for creator-only.
        </Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleCreateSecretAclWrite}
        />
      </Box>
    );
  }

  if (screen === Screen.LIST_USERS) {
    return (
      <Box flexDirection="column">
        <Text>Users in your org:</Text>
        {users.length === 0 && <Text>(none)</Text>}
        {users.map((u) => (
          <Text key={u.id}>
            - [{u.id}] {u.username} (admin={u.is_admin ? "yes" : "no"})
          </Text>
        ))}
        <Box marginTop={1}>
          <Text>Press Enter to go back to menu</Text>
          <TextInput
            value={input}
            onChange={setInput}
            onSubmit={goMenu}
          />
        </Box>
      </Box>
    );
  }

  if (screen === Screen.LIST_TEAMS) {
    return (
      <Box flexDirection="column">
        <Text>Teams in your org:</Text>
        {teams.length === 0 && <Text>(none)</Text>}
        {teams.map((t) => (
          <Text key={t.id}>
            - [{t.id}] {t.name}
          </Text>
        ))}
        <Box marginTop={1}>
          <Text>Press Enter to go back to menu</Text>
          <TextInput
            value={input}
            onChange={setInput}
            onSubmit={goMenu}
          />
        </Box>
      </Box>
    );
  }

  if (screen === Screen.ADMIN_CREATE_USER) {
    return (
      <Box flexDirection="column">
        <Text>[Admin] Create user</Text>
        <Text>Enter new username:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleAdminCreateUser}
        />
      </Box>
    );
  }

  if (screen === Screen.ADMIN_CREATE_TEAM) {
    return (
      <Box flexDirection="column">
        <Text>[Admin] Create team</Text>
        <Text>Enter team name:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleAdminCreateTeam}
        />
      </Box>
    );
  }

  if (screen === Screen.ADMIN_ADD_USER_TEAM_USERID) {
    return (
      <Box flexDirection="column">
        <Text>[Admin] Add user to team</Text>
        <Text>Enter user id:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleAdminAddUserTeamUserId}
        />
      </Box>
    );
  }

  if (screen === Screen.ADMIN_ADD_USER_TEAM_TEAMID) {
    return (
      <Box flexDirection="column">
        <Text>[Admin] Add user to team</Text>
        <Text>Enter team id:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleAdminAddUserTeamTeamId}
        />
      </Box>
    );
  }

  if (screen === Screen.ADMIN_PROMOTE_USER) {
    return (
      <Box flexDirection="column">
        <Text>[Admin] Promote user to admin</Text>
        <Text>Enter user id:</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleAdminPromoteUser}
        />
      </Box>
    );
  }

  if (screen === Screen.MESSAGE) {
    return (
      <Box flexDirection="column">
        <Text>{message}</Text>
        <Box marginTop={1}>
          <Text>Press Enter to go back to menu</Text>
          <TextInput
            value={input}
            onChange={setInput}
            onSubmit={goMenu}
          />
        </Box>
      </Box>
    );
  }

  return <Text>Unknown state</Text>;
};

render(<App />);
