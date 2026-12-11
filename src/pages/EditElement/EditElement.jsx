import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./EditElement.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const categories = [
  "Art",
  "Design",
  "Fashion",
  "Food",
  "Travel",
  "Nature",
  "Architecture",
  "Photography",
  "Lifestyle",
  "Other",
];

function EditElement() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [element, setElement] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [image, setImage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const getAuthHeaders = useCallback(async () => {
    const token = await getToken();

    return {
      Authorization: `Bearer ${token}`,
    };
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setError("Please sign in to edit this Element.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadElement = async () => {
      try {
        setLoading(true);
        setError("");

        const headers = await getAuthHeaders();

        const response = await fetch(
          `${API_URL}/api/auth/elements/${id}`,
          { headers }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Could not load this Element."
          );
        }

        const found = data.element || data;

        if (cancelled) return;

        const imageUrl =
          found.image_url || found.image || "";

        setElement(found);
        setTitle(found.title || "");
        setDescription(found.description || "");
        setCategory(found.category || "");
        setImage(imageUrl);
      } catch (err) {
        if (!cancelled) {
          console.error("Element loading error:", err);
          setError(
            err.message || "Unable to load this Element."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadElement();

    return () => {
      cancelled = true;
    };
  }, [id, isLoaded, isSignedIn, getAuthHeaders]);

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      setError("Please select a JPG, PNG, WEBP or AVIF image.");
      event.target.value = "";
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Choose an image smaller than 8MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setImage(URL.createObjectURL(file));
    setError("");
  };

  const uploadImage = async (file) => {
    const headers = await getAuthHeaders();
    const formData = new FormData();

    formData.append("image", file);

    const response = await fetch(
      `${API_URL}/api/auth/uploads/image`,
      {
        method: "POST",
        headers,
        body: formData,
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Image upload failed."
      );
    }

    const uploadedUrl =
      data.image_url ||
      data.imageUrl ||
      data.url;

    if (!uploadedUrl) {
      throw new Error("The upload did not return an image URL.");
    }

    return uploadedUrl;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!title.trim() || !category || !image) {
      setError("Title, image and category are required.");
      return;
    }

    try {
      setSaving(true);

      let finalImage = element.image_url || element.image || image;

      if (selectedFile) {
        finalImage = await uploadImage(selectedFile);
      }

      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/api/auth/elements/${id}`,
        {
          method: "PUT",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category,
            image_url: finalImage,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not save your changes."
        );
      }

      navigate(`/pin/${id}`, { replace: true });
    } catch (err) {
      console.error("Element update error:", err);
      setError(
        err.message || "Could not save changes. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="edit-element-page">
        <p>Loading Element...</p>
      </main>
    );
  }

  if (error && !element) {
    return (
      <main className="edit-element-page">
        <h1>Unable to edit Element</h1>
        <p>{error}</p>
        <Link to="/profile">Back to Profile</Link>
      </main>
    );
  }

  if (!element) return null;

  return (
    <main className="edit-element-page">
      <header className="edit-element-heading">
        <span>ELEMENTS</span>
        <h1>Edit Element</h1>
        <p>Make changes to your inspiration.</p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="edit-element-form"
      >
        <div className="edit-element-preview">
          <img src={image} alt="Element preview" />

          <label className="edit-image-button">
            Change image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              onChange={handleImageChange}
            />
          </label>
        </div>

        <label htmlFor="edit-title">Title</label>
        <input
          id="edit-title"
          value={title}
          maxLength={100}
          onChange={(event) => setTitle(event.target.value)}
          required
        />

        <label htmlFor="edit-description">
          Description
        </label>
        <textarea
          id="edit-description"
          rows={5}
          maxLength={500}
          value={description}
          onChange={(event) =>
            setDescription(event.target.value)
          }
        />

        <label htmlFor="edit-category">Category</label>
        <select
          id="edit-category"
          value={category}
          onChange={(event) =>
            setCategory(event.target.value)
          }
          required
        >
          <option value="">Choose category</option>

          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {error && (
          <p className="edit-element-error">{error}</p>
        )}

        <div className="edit-element-actions">
          <Link to={`/pin/${id}`}>Cancel</Link>

          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </main>
  );
}

export default EditElement;