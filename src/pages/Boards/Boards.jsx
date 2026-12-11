import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./Boards.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const Boards = () => {
  const navigate = useNavigate();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [allBoards, setAllBoards] = useState([]);
  const [showCreateBoard, setShowCreateBoard] = useState(false);

  const [boardName, setBoardName] = useState("");
  const [boardDescription, setBoardDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const getAuthHeaders = useCallback(async () => {
    const token = await getToken();

    if (!token) {
      throw new Error("Please sign in to access your boards.");
    }

    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }, [getToken]);

  const loadBoards = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setLoading(false);
      navigate("/auth");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/boards`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load your boards.");
      }

      const boards = Array.isArray(data)
        ? data
        : data.boards || [];

      // Fetch each board's Elements for its image preview.
      const boardsWithElements = await Promise.all(
        boards.map(async (board) => {
          try {
            const detailResponse = await fetch(
              `${API_URL}/api/auth/boards/${board.id}`,
              { headers }
            );

            if (!detailResponse.ok) {
              return { ...board, elements: [] };
            }

            const detailData = await detailResponse.json();

            const boardDetails =
              detailData.board || detailData;

            return {
              ...board,
              ...boardDetails,
              elements:
                detailData.elements ||
                boardDetails.elements ||
                [],
            };
          } catch {
            return { ...board, elements: [] };
          }
        })
      );

      setAllBoards(boardsWithElements);
    } catch (err) {
      console.error("Boards loading error:", err);
      setError(err.message || "Could not load boards.");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, isLoaded, isSignedIn, navigate]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const getBoardPinsData = (board) => {
    return (board.elements || []).map((element) => ({
      ...element,
      id: element.id,
      image: element.image || element.image_url,
      title: element.title || "Element",
    }));
  };

  const handleCreateBoard = async (event) => {
    event.preventDefault();

    if (!boardName.trim()) {
      setError("Please enter a board name.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/boards`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: boardName.trim(),
            description: boardDescription.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not create board.");
      }

      setBoardName("");
      setBoardDescription("");
      setShowCreateBoard(false);

      await loadBoards();
    } catch (err) {
      console.error("Board creation error:", err);
      setError(err.message || "Could not create board.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="boards-page">
      {/* HEADER */}
      <section className="boards-header">
        <div>
          <p className="boards-eyebrow">YOUR COLLECTION</p>

          <h1>Your Boards</h1>

          <p className="boards-subtitle">
            Organize the Elements that inspire you.
          </p>
        </div>

        <button
          type="button"
          className="create-board-button"
          onClick={() => {
            if (!isSignedIn) {
              navigate("/auth");
              return;
            }

            setError("");
            setShowCreateBoard(true);
          }}
        >
          <span>+</span>
          Create Board
        </button>
      </section>

      {/* ERROR */}
      {error && (
        <div className="feed-status feed-error" role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="create-link"
            onClick={loadBoards}
            disabled={loading}
          >
            Try again
          </button>
        </div>
      )}

      {/* LOADING */}
      {loading && (
        <p className="feed-status" role="status">
          Loading your boards...
        </p>
      )}

      {/* BOARDS GRID */}
      {!loading && allBoards.length > 0 && (
        <section className="boards-grid">
          {allBoards.map((board) => {
            const boardPins = getBoardPinsData(board);
            const previewPins = boardPins.slice(0, 4);

            return (
              <Link
                key={board.id}
                to={`/boards/${board.id}`}
                className="board-card"
              >
                <div className="board-preview">
                  {previewPins.length > 0 ? (
                    <div
                      className={`board-preview-grid board-preview-${Math.min(
                        previewPins.length,
                        4
                      )}`}
                    >
                      {previewPins.map((pin) => (
                        <img
                          key={pin.id}
                          src={pin.image}
                          alt={pin.title}
                          loading="lazy"
                          decoding="async"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="empty-board-preview">
                      <span>+</span>
                    </div>
                  )}
                </div>

                <div className="board-card-info">
                  <div>
                    <h2>{board.name}</h2>

                    <p>
                      {board.element_count ?? boardPins.length}{" "}
                      {(board.element_count ?? boardPins.length) === 1
                        ? "Element"
                        : "Elements"}
                    </p>
                  </div>

                  <span className="board-arrow">→</span>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      {/* EMPTY STATE */}
      {!loading && allBoards.length === 0 && !error && (
        <section className="boards-empty">
          <div className="boards-empty-icon">+</div>

          <h2>Create your first Board</h2>

          <p>
            Save and organize the Elements that inspire you.
          </p>

          <button
            type="button"
            onClick={() => setShowCreateBoard(true)}
          >
            Create Board
          </button>
        </section>
      )}

      {/* CREATE BOARD MODAL */}
      {showCreateBoard && (
        <div
          className="create-board-overlay"
          onClick={() => {
            if (!creating) setShowCreateBoard(false);
          }}
        >
          <div
            className="create-board-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="create-board-close"
              onClick={() => setShowCreateBoard(false)}
              disabled={creating}
            >
              ×
            </button>

            <p className="create-board-eyebrow">ELEMENTS</p>

            <h2>Create a Board</h2>

            <p className="create-board-subtitle">
              Create a collection for the ideas you want to save.
            </p>

            <form onSubmit={handleCreateBoard}>
              <label htmlFor="board-name">Board name</label>

              <input
                id="board-name"
                type="text"
                value={boardName}
                onChange={(event) =>
                  setBoardName(event.target.value)
                }
                placeholder="e.g. Dream Home"
                maxLength={100}
                autoFocus
                required
              />

              <label htmlFor="board-description">
                Description
              </label>

              <textarea
                id="board-description"
                value={boardDescription}
                onChange={(event) =>
                  setBoardDescription(event.target.value)
                }
                placeholder="What is this board about?"
                rows="3"
                maxLength={500}
              />

              <button
                type="submit"
                className="create-board-submit"
                disabled={creating}
              >
                {creating ? "Creating..." : "Create Board"}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

export default Boards;