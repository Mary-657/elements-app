import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./BoardDetails.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const BoardDetails = () => {
  const { id } = useParams();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [board, setBoard] = useState(null);
  const [boardPins, setBoardPins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBoard = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setError("Please sign in to view this board.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const token = await getToken();

      const response = await fetch(
        `${API_URL}/api/auth/boards/${id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load this board.");
      }

      const boardData = data.board || data;
      const elements =
        data.elements ||
        data.pins ||
        boardData.elements ||
        boardData.pins ||
        [];

      setBoard(boardData);
      setBoardPins(
        elements.map((element) => ({
          ...element,
          image:
            element.image_url ||
            element.image ||
            element.imageUrl ||
            "",
        }))
      );
    } catch (err) {
      console.error("Board loading error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [id, getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  if (loading) {
    return (
      <main className="board-details-page">
        <p>Loading your board...</p>
      </main>
    );
  }

  if (error || !board) {
    return (
      <main className="board-not-found">
        <h1>{error ? "Unable to load board" : "Board not found"}</h1>

        <p>{error || "We couldn't find this board."}</p>

        <Link to="/boards">
          ← Back to Boards
        </Link>

        {error && (
          <button type="button" onClick={loadBoard}>
            Try again
          </button>
        )}
      </main>
    );
  }

  const boardName = board.name || board.title || "Untitled Board";
  const boardDescription = board.description || "";

  return (
    <main className="board-details-page">
      {/* BACK */}
      <Link to="/boards" className="board-back">
        ← Back to Boards
      </Link>

      {/* BOARD HEADER */}
      <section className="board-details-header">
        <p className="board-eyebrow">YOUR COLLECTION</p>

        <h1>{boardName}</h1>

        <p className="board-description">
          {boardDescription}
        </p>

        <span className="board-count">
          {boardPins.length}{" "}
          {boardPins.length === 1 ? "Element" : "Elements"}
        </span>
      </section>

      {/* BOARD ELEMENTS */}
      {boardPins.length > 0 ? (
        <section className="board-pins-grid">
          {boardPins.map((pin) => (
            <Link
              key={pin.id}
              to={`/pin/${pin.id}`}
              className="board-pin"
            >
              <div className="board-pin-image">
                <img
                  src={pin.image}
                  alt={pin.title || "Element"}
                  loading="lazy"
                />
              </div>

              <div className="board-pin-info">
                <h3>{pin.title || "Untitled Element"}</h3>

                <p>{pin.category || "Elements"}</p>
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <section className="empty-board">
          <div className="empty-board-icon">+</div>

          <h2>This board is empty</h2>

          <p>Start saving Elements to this board.</p>

          <Link to="/explore" className="explore-button">
            Explore Elements
          </Link>
        </section>
      )}
    </main>
  );
};

export default BoardDetails;