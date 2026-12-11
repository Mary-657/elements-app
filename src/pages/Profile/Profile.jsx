import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./Profile.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const DEFAULT_BIO =
  "Exploring ideas, creativity, design and everything that inspires me.";

const getEmailInitials = (email) => {
  const localPart = String(email || "elementsuser").split("@")[0];

  return localPart
    .split(/[._\-+\s]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "E";
};

const getArray = (data, keys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
};

function Profile() {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [currentUser, setCurrentUser] = useState(null);
  const [createdPins, setCreatedPins] = useState([]);
  const [savedPins, setSavedPins] = useState([]);
  const [boards, setBoards] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState("created");

  const request = useCallback(
    async (path, options = {}) => {
      const token = await getToken();

      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
          ...(options.body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
          Authorization: `Bearer ${token}`,
          ...options.headers,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    [getToken]
  );

  const loadProfile = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setError("Please sign in to view your profile.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [profileData, elementsData, savedData, boardsData] =
        await Promise.all([
          request("/api/auth/profile"),
          request("/api/auth/elements"),
          request("/api/auth/saved"),
          request("/api/auth/boards"),
        ]);

      const profile =
        profileData.profile ||
        profileData.user ||
        profileData;

      const elements = getArray(elementsData, [
        "elements",
        "pins",
        "results",
      ]);

      const saved = getArray(savedData, [
        "elements",
        "savedElements",
        "pins",
        "results",
      ]);

      const boardList = getArray(boardsData, [
        "boards",
        "results",
      ]);

      setCurrentUser(profile);
      setCreatedPins(
        elements.map((element) => ({
          ...element,
          image:
            element.image_url ||
            element.image ||
            element.imageUrl ||
            "",
        }))
      );

      setSavedPins(
        saved.map((element) => {
          const pin = element.element || element;

          return {
            ...pin,
            image:
              pin.image_url ||
              pin.image ||
              pin.imageUrl ||
              "",
          };
        })
      );

      setBoards(boardList);

      setProfileName(
        profile.full_name ||
        profile.name ||
        profile.username ||
        ""
      );

      setProfileBio(profile.bio || "");
    } catch (err) {
      console.error("Profile loading error:", err);
      setError(err.message || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, [isLoaded, isSignedIn, request]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleProfileSave = async (event) => {
    event.preventDefault();

    if (!profileName.trim()) {
      setProfileMessage("Please enter your name.");
      return;
    }

    try {
      setSavingProfile(true);
      setProfileMessage("");

      const data = await request("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: profileName.trim(),
          username: profileName.trim(),
          bio: profileBio.trim(),
        }),
      });

      const updatedProfile =
        data.profile ||
        data.user ||
        data;

      setCurrentUser((previous) => ({
        ...previous,
        ...updatedProfile,
        full_name:
          updatedProfile.full_name ||
          profileName.trim(),
        bio: updatedProfile.bio ?? profileBio.trim(),
      }));

      setEditingProfile(false);
      setProfileMessage("Profile updated successfully.");
    } catch (err) {
      console.error("Profile update error:", err);
      setProfileMessage(
        err.message || "Could not update your profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const displayedPins = useMemo(
    () => (activeTab === "created" ? createdPins : savedPins),
    [activeTab, createdPins, savedPins]
  );

  const displayName =
    currentUser?.full_name ||
    currentUser?.name ||
    currentUser?.username ||
    "Elements User";

  const displayEmail =
    currentUser?.email || "@elementsuser";

  const avatarLetter = getEmailInitials(displayEmail);

  if (loading) {
    return (
      <main className="profile-page">
        <p>Loading your profile...</p>
      </main>
    );
  }

  if (error && !currentUser) {
    return (
      <main className="profile-page">
        <div className="profile-empty">
          <h2>Unable to load your profile</h2>
          <p>{error}</p>
          <button type="button" onClick={loadProfile}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="profile-page">
      {/* PROFILE HEADER */}
      <section className="profile-header">
        <div className="profile-avatar" aria-label={`${displayEmail} profile`}>
          {avatarLetter}
        </div>

        <div className="profile-info">
          <h1>{displayName}</h1>

          <p className="profile-username">
            {displayEmail}
          </p>

          <p className="profile-bio">
            {currentUser?.bio || DEFAULT_BIO}
          </p>

          <div className="profile-stats">
            <div>
              <strong>{createdPins.length}</strong>
              <span>Created</span>
            </div>

            <div>
              <strong>{savedPins.length}</strong>
              <span>Saved</span>
            </div>

            <div>
              <strong>{boards.length}</strong>
              <span>Boards</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="edit-profile-btn"
          onClick={() => {
            setProfileName(displayName);
            setProfileBio(currentUser?.bio || "");
            setProfileMessage("");
            setEditingProfile(true);
          }}
        >
          Edit profile
        </button>
      </section>

      {/* PROFILE TABS */}
      <div className="profile-tabs">
        <button
          type="button"
          className={activeTab === "created" ? "active" : ""}
          onClick={() => setActiveTab("created")}
        >
          Created
        </button>

        <button
          type="button"
          className={activeTab === "saved" ? "active" : ""}
          onClick={() => setActiveTab("saved")}
        >
          Saved
        </button>

        <Link to="/boards" className="boards-tab">
          Boards
        </Link>
      </div>

      {/* CONTENT */}
      <section className="profile-content">
        {activeTab === "created" && (
          <div className="section-heading">
            <h2>Your Elements</h2>
            <Link to="/create">Create Element</Link>
          </div>
        )}

        {activeTab === "saved" && (
          <div className="section-heading">
            <h2>Saved Elements</h2>
          </div>
        )}

        {displayedPins.length > 0 ? (
          <div className="profile-grid">
            {displayedPins.map((pin) => (
              <Link
                to={`/pin/${pin.id}`}
                className="profile-pin"
                key={pin.id}
              >
                <div className="profile-pin-image">
                  <img
                    src={pin.image}
                    alt={pin.title || "Element"}
                    loading="lazy"
                  />
                </div>

                <div className="profile-pin-info">
                  <h3>{pin.title || "Untitled Element"}</h3>

                  {pin.category && (
                    <span>{pin.category}</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="profile-empty">
            <div className="empty-icon">
              {activeTab === "created" ? "+" : "♡"}
            </div>

            <h2>
              {activeTab === "created"
                ? "No Elements yet"
                : "Nothing saved yet"}
            </h2>

            <p>
              {activeTab === "created"
                ? "Create your first Element and start building your collection."
                : "Save ideas you love and they will appear here."}
            </p>

            <Link
              to={activeTab === "created" ? "/create" : "/explore"}
              className="empty-action"
            >
              {activeTab === "created"
                ? "Create an Element"
                : "Explore Elements"}
            </Link>
          </div>
        )}
      </section>

      {/* EDIT PROFILE MODAL */}
      {editingProfile && (
        <div className="profile-edit-overlay">
          <form
            className="profile-edit-modal"
            onSubmit={handleProfileSave}
          >
            <h2>Edit your profile</h2>

            <label htmlFor="profile-name">
              Display name
            </label>

            <input
              id="profile-name"
              type="text"
              maxLength={60}
              value={profileName}
              onChange={(event) =>
                setProfileName(event.target.value)
              }
              required
            />

            <label htmlFor="profile-bio">
              About you
            </label>

            <textarea
              id="profile-bio"
              rows={4}
              maxLength={300}
              value={profileBio}
              onChange={(event) =>
                setProfileBio(event.target.value)
              }
              placeholder="Tell people what inspires you..."
            />

            {profileMessage && (
              <p className="profile-edit-message">
                {profileMessage}
              </p>
            )}

            <div className="profile-edit-actions">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                disabled={savingProfile}
              >
                Cancel
              </button>

              <button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

export default Profile;