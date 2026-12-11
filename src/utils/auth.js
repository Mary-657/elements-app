const AUTH_KEY = "elements_current_user";
const USERS_KEY = "elements_users";
const AUTH_TOKEN_KEY = "elements_auth_token";
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
export const AUTH_CHANGE_EVENT = "elements-auth-change";

const notifyAuthChange = () => {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

export const getUsers = () => {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
  } catch {
    return [];
  }
};

export const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY));
  } catch {
    return null;
  }
};

export const isLoggedIn = () => {
  return Boolean(getCurrentUser());
};

export const getGoogleClientId = async () => {
  const response = await fetch(`${API_BASE_URL}/api/auth/google/client-id`);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Google sign-in is unavailable.");
  }

  return result.clientId;
};

export const signUp = ({ name, email, password }) => {
  const users = getUsers();

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = users.find(
    (user) => user.email === normalizedEmail
  );

  if (existingUser) {
    return {
      success: false,
      message: "An account with this email already exists.",
    };
  }

  const user = {
    id: `user-${Date.now()}`,
    name: name.trim(),
    email: normalizedEmail,
    bio: "",
    password,
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(
    USERS_KEY,
    JSON.stringify([...users, user])
  );

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio || "",
  };

  localStorage.setItem(AUTH_KEY, JSON.stringify(safeUser));
  notifyAuthChange();

  return {
    success: true,
    user: safeUser,
  };
};

export const signIn = ({ email, password }) => {
  const users = getUsers();

  const normalizedEmail = email.trim().toLowerCase();

  const user = users.find(
    (item) =>
      item.email === normalizedEmail &&
      item.password === password
  );

  if (!user) {
    return {
      success: false,
      message: "Incorrect email or password.",
    };
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio || "",
  };

  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify(safeUser)
  );
  notifyAuthChange();

  return {
    success: true,
    user: safeUser,
  };
};

export const signInWithGoogle = async (credential) => {
  const response = await fetch(`${API_BASE_URL}/api/auth/google`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ credential }),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to sign in with Google.");
  }

  localStorage.setItem(AUTH_KEY, JSON.stringify(result.user));
  localStorage.setItem(AUTH_TOKEN_KEY, result.token);
  notifyAuthChange();

  return result.user;
};

export const signOut = () => {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  notifyAuthChange();
};

export const updateCurrentUser = (updates) => {
  const currentUser = getCurrentUser();

  if (!currentUser) return null;

  const updatedUser = {
    ...currentUser,
    ...updates,
  };

  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify(updatedUser)
  );

  const users = getUsers();
  const updatedUsers = users.map((user) =>
    user.id === currentUser.id || user.email === currentUser.email
      ? { ...user, ...updates }
      : user
  );
  localStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));
  notifyAuthChange();

  return updatedUser;
};