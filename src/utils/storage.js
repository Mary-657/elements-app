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

const getBoardDetails = async (boardId, getToken) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards/${boardId}`,
    { headers }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not load board.");
  }

  return data;
};

// Get all boards and their saved Element IDs.
export const getBoardPins = async (getToken) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards`,
    { headers }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not load boards.");
  }

  const boards = Array.isArray(data)
    ? data
    : data.boards || [];

  const result = {};

  await Promise.all(
    boards.map(async (board) => {
      const details = await getBoardDetails(board.id, getToken);

      const elements =
        details.elements ||
        details.pins ||
        details.board?.elements ||
        details.board?.pins ||
        [];

      result[String(board.id)] = elements.map(
        (element) => element.id
      );
    })
  );

  return result;
};

export const getSavedBoards = getBoardPins;

// Add an Element to a board.
export const savePinToBoard = async (
  boardId,
  pinId,
  getToken
) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards/${boardId}/elements`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        elementId: Number(pinId),
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not save Element.");
  }

  return data;
};

// Check whether an Element is already in a board.
export const isPinSavedToBoard = async (
  boardId,
  pinId,
  getToken
) => {
  const details = await getBoardDetails(boardId, getToken);

  const elements =
    details.elements ||
    details.pins ||
    details.board?.elements ||
    details.board?.pins ||
    [];

  return elements.some(
    (element) => String(element.id) === String(pinId)
  );
};

// Remove an Element from a board.
export const removePinFromBoard = async (
  boardId,
  pinId,
  getToken
) => {
  const headers = await getHeaders(getToken);

  const response = await fetch(
    `${API_URL}/api/auth/boards/${boardId}/elements/${pinId}`,
    {
      method: "DELETE",
      headers,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Could not remove Element.");
  }

  return data;
};

// Bulk localStorage board saving is no longer supported.
export const saveBoards = () => {
  throw new Error(
    "Bulk board saving is not supported. Use the Elements board API instead."
  );
};