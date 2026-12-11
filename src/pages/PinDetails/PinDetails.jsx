import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import pins from "../../data/pins.js";
import "./PinDetails.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const normalizePin = (item) => ({
  ...item,
  id: item.id,
  image: item.image || item.image_url,
  source: item.source || item.source_url,
  photographerUrl: item.photographerUrl || item.photographer_url,
  author:
    item.author ||
    item.full_name ||
    item.username ||
    item.creator_name ||
    "Elements Creator",
  createdByUser: true,
});

const PinDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken, isSignedIn } = useAuth();

  const localPin = pins.find(
    (item) => String(item.id) === String(id)
  );

  const [pin, setPin] = useState(localPin || null);
  const [loading, setLoading] = useState(!localPin);
  const [boards, setBoards] = useState([]);
  const [relatedPins] = useState(
    pins.filter((item) => String(item.id) !== String(id)).slice(0, 4)
  );

  const [showBoardPicker, setShowBoardPicker] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editSource, setEditSource] = useState("");

  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  const isOwnElement = Boolean(pin?.createdByUser);

  const getAuthHeaders = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error("Please sign in to continue.");
    }

    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  };

  // Fetch a user-created Element from MySQL.
  useEffect(() => {
    let cancelled = false;

    const fetchPin = async () => {
      try {
        const token = await getToken();

        if (!token) {
          if (!cancelled) setLoading(false);
          return;
        }

        const response = await fetch(
          `${API_URL}/api/auth/elements/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          const element = data.element || data;

          if (!cancelled) {
            setPin(normalizePin(element));
          }
        } else if (response.status !== 404 && !localPin) {
          throw new Error("Could not load this Element.");
        }
      } catch (error) {
        console.error("Element loading error:", error);
        if (!localPin && !cancelled) {
          setActionError(error.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPin();

    return () => {
      cancelled = true;
    };
  }, [id, getToken]);

  // Load the user's boards.
  const loadBoards = async () => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/boards`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load boards.");
      }

      setBoards(data.boards || data);
    } catch (error) {
      console.error("Board loading error:", error);
      setActionError(error.message);
    }
  };

  const handleOpenBoardPicker = () => {
    if (!isSignedIn) {
      navigate("/auth");
      return;
    }

    setActionError("");
    setSavedMessage("");
    setShowBoardPicker(true);
    loadBoards();
  };

  const handleSaveToBoard = async (board) => {
    try {
      setSaving(true);
      setActionError("");

      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/boards/${board.id}/elements`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            elementId: Number(pin.id),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not save this Element.");
      }

      setSavedMessage(`Saved to ${board.name}`);
      await loadBoards();
    } catch (error) {
      console.error("Save error:", error);
      setActionError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditOpen = () => {
    setEditTitle(pin.title || "");
    setEditDescription(pin.description || "");
    setEditCategory(pin.category || "");
    setEditSource(pin.source || "");
    setActionError("");
    setIsEditing(true);
  };

  const handleEditSave = async (event) => {
    event.preventDefault();
    setActionError("");

    if (!editTitle.trim()) {
      setActionError("Please enter a title for this Element.");
      return;
    }

    try {
      setSaving(true);
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/elements/${pin.id}`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({
            title: editTitle.trim(),
            description: editDescription.trim(),
            category: editCategory,
            source_url: editSource.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update this Element.");
      }

      setPin((previous) => ({
        ...previous,
        title: editTitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        source: editSource.trim(),
      }));

      setIsEditing(false);
    } catch (error) {
      console.error("Edit error:", error);
      setActionError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setSaving(true);
      setActionError("");

      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/elements/${pin.id}`,
        {
          method: "DELETE",
          headers,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Could not delete this Element.");
      }

      setShowDeleteConfirm(false);
      navigate("/profile", { replace: true });
    } catch (error) {
      console.error("Delete error:", error);
      setActionError(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="pin-not-found">
        <p>Loading Element...</p>
      </main>
    );
  }

  if (!pin) {
    return (
      <main className="pin-not-found">
        <h1>Element not found</h1>
        <p>We couldn't find the Element you're looking for.</p>
        <Link to="/" className="back-home">
          ← Back to Home
        </Link>
      </main>
    );
  }

  return (
    <main className="pin-details-page">
      <Link to="/" className="pin-back">
        ← Back
      </Link>

      <section className="pin-details">
        <div className="pin-details-image-wrapper">
          <img
            src={pin.image}
            alt={pin.title || "Element"}
            className="pin-details-image"
          />
        </div>

        <div className="pin-details-info">
          <div className="pin-actions">
            <button
              type="button"
              className="pin-save"
              onClick={handleOpenBoardPicker}
            >
              Save
            </button>

            <button
              type="button"
              className="pin-share"
              aria-label="Share Element"
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({
                      title: pin.title,
                      text: `Check out ${pin.title} on Elements.`,
                      url: window.location.href,
                    });
                  } else {
                    await navigator.clipboard.writeText(
                      window.location.href
                    );
                    setSavedMessage("Link copied!");
                  }
                } catch (error) {
                  if (error.name !== "AbortError") {
                    console.error("Sharing failed:", error);
                  }
                }
              }}
            >
              ↗️
            </button>
          </div>

          <p className="pin-category">
            {pin.category || "Elements"}
          </p>

          <h1>{pin.title}</h1>

          <p className="pin-description">
            {pin.description ||
              "Discover something inspiring from the Elements community."}
          </p>

          {pin.photographer && pin.photographerUrl && (
            <p className="pin-image-credit">
              Photo by{" "}
              <a
                href={pin.photographerUrl}
                target="_blank"
                rel="noreferrer"
              >
                {pin.photographer}
              </a>
              {pin.imageProvider && ` on ${pin.imageProvider}`}
            </p>
          )}

          <div className="pin-creator">
            <div className="creator-avatar">
              {pin.author
                ? pin.author.charAt(0).toUpperCase()
                : "E"}
            </div>

            <div>
              <strong>{pin.author || "Elements Creator"}</strong>
              <span>Elements creator</span>
            </div>
          </div>

          {pin.source && (
            <a
              href={pin.source}
              target="_blank"
              rel="noopener noreferrer"
              className="visit-link"
            >
              Visit source ↗️
            </a>
          )}

          {pin.link && (
            <a
              href={pin.link}
              target="_blank"
              rel="noopener noreferrer"
              className="visit-link"
            >
              Visit link ↗️
            </a>
          )}

          {isOwnElement && (
            <div className="element-owner-actions">
              <button type="button" onClick={handleEditOpen}>
                Edit Element
              </button>

              <button
                type="button"
                onClick={() => {
                  setActionError("");
                  setShowDeleteConfirm(true);
                }}
              >
                Delete Element
              </button>
            </div>
          )}

          {actionError && !showBoardPicker && !isEditing && (
            <p className="element-action-error" role="alert">
              {actionError}
            </p>
          )}
        </div>
      </section>

      {relatedPins.length > 0 && (
        <section className="related-section">
          <div className="related-heading">
            <div>
              <p>KEEP EXPLORING</p>
              <h2>More inspiration</h2>
            </div>
          </div>

          <div className="related-grid">
            {relatedPins.map((item) => (
              <Link
                key={item.id}
                to={`/pin/${item.id}`}
                className="related-card"
              >
                <div className="related-image">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                  />
                </div>

                <div className="related-info">
                  <h3>{item.title}</h3>
                  <p>{item.category || "Elements"}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {savedMessage && (
              <div className="saved-message">
                ✓ {savedMessage}
              </div>
            )}

            {actionError && (
              <p className="element-action-error" role="alert">
                {actionError}
              </p>
            )}

            <div className="board-picker-list">
              {boards.map((board) => (
                <button
                  type="button"
                  key={board.id}
                  className="board-picker-item"
                  disabled={saving}
                  onClick={() => handleSaveToBoard(board)}
                >
                  <div className="board-picker-preview">
                    {pin.image ? (
                      <img src={pin.image} alt="" />
                    ) : (
                      <span>✦</span>
                    )}
                  </div>

                  <div className="board-picker-info">
                    <strong>{board.name}</strong>
                    <span>{board.description}</span>
                  </div>

                  <span className="board-picker-status">
                    +
                  </span>
                </button>
              ))}

              {boards.length === 0 && (
                <p>
                  You don't have any boards yet. Create one to
                  start saving Elements.
                </p>
              )}
            </div>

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

      {showDeleteConfirm && (
        <div
          className="element-modal-overlay"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <section
            className="element-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-element-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-element-title">Delete this Element?</h2>
            <p>
              "{pin.title}" will be removed. This action cannot be undone.
            </p>

            {actionError && (
              <p className="element-action-error" role="alert">
                {actionError}
              </p>
            )}

            <div className="element-modal-actions">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="element-danger-button"
                disabled={saving}
                onClick={handleDelete}
              >
                {saving ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </section>
        </div>
      )}

      {isEditing && (
        <div
          className="element-modal-overlay"
          onClick={() => setIsEditing(false)}
        >
          <form
            className="element-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-element-title"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleEditSave}
          >
            <h2 id="edit-element-title">Edit Element</h2>

            <label htmlFor="edit-element-title-input">Title</label>
            <input
              id="edit-element-title-input"
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
              maxLength={100}
              required
            />

            <label htmlFor="edit-element-description">Description</label>
            <textarea
              id="edit-element-description"
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              rows={4}
              maxLength={1000}
            />

            <label htmlFor="edit-element-category">Category</label>
            <input
              id="edit-element-category"
              value={editCategory}
              onChange={(event) => setEditCategory(event.target.value)}
              maxLength={100}
            />

            <label htmlFor="edit-element-source">Source URL</label>
            <input
              id="edit-element-source"
              type="url"
              value={editSource}
              onChange={(event) => setEditSource(event.target.value)}
              placeholder="https://"
            />

            {actionError && (
              <p className="element-action-error" role="alert">
                {actionError}
              </p>
            )}

            <div className="element-modal-actions">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="element-primary-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};

export default PinDetails;