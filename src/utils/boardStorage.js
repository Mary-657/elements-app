const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const getHeaders = async (getToken) => {
  if (typeof getToken !== "function") {
    throw new Error("Authentication is required.");
  }

  const token = await getToken();

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
};

// Retrieve the signed-in user's boards.
export const getCustomBoards = async (getToken) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards`,
    { headers }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not load boards.");
  }

  return Array.isArray(data)
    ? data
    : data.boards || [];
};

// Create a board in MySQL.
export const saveCustomBoard = async (board, getToken) => {
  return createCustomBoard(
    board.name,
    board.description || "",
    getToken
  );
};

export const createCustomBoard = async (
  name,
  description = "",
  getToken
) => {
  if (!name?.trim()) {
    throw new Error("Please enter a board name.");
  }

  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: name.trim(),
        description:
          description.trim() || "My Elements collection.",
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not create board.");
  }

  return data.board || data;
};

// Delete a board from MySQL.
export const deleteCustomBoard = async (
  boardId,
  getToken
) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards/${boardId}`,
    {
      method: "DELETE",
      headers,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Could not delete board.");
  }

  return data;
};