import React, { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./PinCard.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const PinCard = ({ pin }) => {
  const { getToken, isSignedIn } = useAuth();

  const [showBoardPicker, setShowBoardPicker] = useState(false);
  const [boards, setBoards] = useState([]);
  const [savedBoardIds, setSavedBoardIds] = useState([]);
  const [loadingBoards, setLoadingBoards] = useState(false);
  const [savingBoardId, setSavingBoardId] = useState(null);
  const [savedMessage, setSavedMessage] = useState("");
  const [error, setError] = useState("");

  const image =
    pin.thumbnail ||
    pin.image_url ||
    pin.image ||
    "";

  // Database Elements have numeric MySQL IDs.
  const isDatabaseElement =
    Number.isInteger(Number(pin.id)) &&
    Number(pin.id) > 0 &&
    (typeof pin.id === "number" ||
      /^\d+$/.test(String(pin.id)));

  const getHeaders = useCallback(async () => {
    const token = await getToken();

    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }, [getToken]);

  const loadBoards = async () => {
    if (!isSignedIn) {
      setError("Please sign in to save Elements to your boards.");
      setShowBoardPicker(true);
      return;
    }

    if (!isDatabaseElement) {
      setError(
        "This inspiration is from Unsplash. Only Elements saved in the Elements community can currently be added to boards."
      );
      setShowBoardPicker(true);
      return;
    }

    setShowBoardPicker(true);
    setLoadingBoards(true);
    setError("");
    setSavedMessage("");

    try {
      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/boards`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load your boards.");
      }

      const boardList = Array.isArray(data)
        ? data
        : data.boards || [];

      setBoards(boardList);

      // Check which boards already contain this Element.
      const details = await Promise.all(
        boardList.map(async (board) => {
          const detailResponse = await fetch(
            `${API_URL}/api/auth/boards/${board.id}`,
            { headers }
          );

          if (!detailResponse.ok) return null;

          const detailData = await detailResponse.json();

          const elements =
            detailData.elements ||
            detailData.pins ||
            detailData.board?.elements ||
            detailData.board?.pins ||
            [];

          const exists = elements.some(
            (element) => String(element.id) === String(pin.id)
          );

          return exists ? String(board.id) : null;
        })
      );

      setSavedBoardIds(details.filter(Boolean));
    } catch (err) {
      console.error("Board loading error:", err);
      setError(err.message || "Could not load your boards.");
    } finally {
      setLoadingBoards(false);
    }
  };

  const handleSave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    loadBoards();
  };

  const handleBoardSave = async (event, board) => {
    event.preventDefault();
    event.stopPropagation();

    if (savingBoardId !== null) return;

    try {
      setSavingBoardId(String(board.id));
      setError("");
      setSavedMessage("");

      const headers = await getHeaders();

      const alreadySaved = savedBoardIds.includes(
        String(board.id)
      );

      const response = await fetch(
        alreadySaved
          ? `${API_URL}/api/auth/boards/${board.id}/elements/${pin.id}`
          : `${API_URL}/api/auth/boards/${board.id}/elements`,
        {
          method: alreadySaved ? "DELETE" : "POST",
          headers,
          ...(alreadySaved
            ? {}
            : {
                body: JSON.stringify({
                  elementId: Number(pin.id),
                }),
              }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update this board."
        );
      }

      if (alreadySaved) {
        setSavedBoardIds((previous) =>
          previous.filter(
            (id) => id !== String(board.id)
          )
        );
        setSavedMessage(`Removed from ${board.name}`);
      } else {
        setSavedBoardIds((previous) => [
          ...previous,
          String(board.id),
        ]);
        setSavedMessage(`Saved to ${board.name}`);
      }
    } catch (err) {
      console.error("Board save error:", err);
      setError(err.message || "Could not save this Element.");
    } finally {
      setSavingBoardId(null);
    }
  };

  return (
    <>
      <article className="pin-card">
        <div className="pin-image-wrapper">
          <Link
            to={`/pin/${pin.id}`}
            className="pin-card-link"
          >
            <img
              src={image}
              alt={pin.title || "Element"}
              className="pin-image"
              loading="lazy"
              decoding="async"
            />
          </Link>

          <button
            type="button"
            className="pin-card-save"
            onClick={handleSave}
          >
            Save
          </button>
        </div>

        <Link
          to={`/pin/${pin.id}`}
          className="pin-card-link"
        >
          <div className="pin-card-info">
            <h3>{pin.title || "Untitled Element"}</h3>
            <p>{pin.author || "Elements Creator"}</p>
          </div>
        </Link>
      </article>

      {/* SAVE TO BOARD POPUP */}
      {showBoardPicker && (
        <div
          className="board-picker-overlay"
          onClick={() => setShowBoardPicker(false)}
        >
          <div
            className="board-picker"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="board-picker-header">
              <div>
                <p>ELEMENTS</p>
                <h2>Save to a Board</h2>
              </div>

              <button
                type="button"
                className="board-picker-close"
                onClick={() => setShowBoardPicker(false)}
              >
                ×
              </button>
            </div>

            {savedMessage && (
              <div className="saved-message">
                ✓ {savedMessage}
              </div>
            )}

            {error && (
              <p className="edit-element-error">
                {error}
              </p>
            )}

            {loadingBoards ? (
              <p>Loading your boards...</p>
            ) : boards.length > 0 ? (
              <div className="board-picker-list">
                {boards.map((board) => {
                  const alreadySaved = savedBoardIds.includes(
                    String(board.id)
                  );

                  const isSaving =
                    savingBoardId === String(board.id);

                  return (
                    <button
                      type="button"
                      key={board.id}
                      className={`board-picker-item ${
                        alreadySaved ? "saved" : ""
                      }`}
                      disabled={savingBoardId !== null}
                      onClick={(event) =>
                        handleBoardSave(event, board)
                      }
                    >
                      <div className="board-picker-preview">
                        <img src={image} alt="" />
                      </div>

                      <div className="board-picker-info">
                        <strong>{board.name}</strong>
                        <span>
                          {board.description || "Your collection"}
                        </span>
                      </div>

                      <span className="board-picker-status">
                        {isSaving
                          ? "..."
                          : alreadySaved
                            ? "✓"
                            : "+"}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              !error && (
                <p>You haven't created any boards yet.</p>
              )
            )}

            <Link
              to="/boards"
              className="create-board-from-picker"
              onClick={() => setShowBoardPicker(false)}
            >
              + Create a new Board
            </Link>
          </div>
        </div>
      )}
    </>
  );
};

export default PinCard;