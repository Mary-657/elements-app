import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import ImagePicker from "../../components/ImagePicker/ImagePicker";
import "./Create.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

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

function Create() {
  const navigate = useNavigate();
  const { getToken } = useAuth();

  const [image, setImage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [photographer, setPhotographer] = useState("");
  const [photographerUrl, setPhotographerUrl] = useState("");

  const [dragging, setDragging] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");

  const handleImage = (file) => {
    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please choose a JPG, PNG, WEBP or AVIF image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be smaller than 5MB.");
      return;
    }

    setError("");
    setSelectedFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setImage(reader.result);
      setSource("");
      setPhotographer("");
      setPhotographerUrl("");
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (event) => {
    handleImage(event.target.files[0]);
    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    handleImage(event.dataTransfer.files[0]);
  };

  const handleUnsplashSelect = (photo) => {
    setImage(photo.image);
    setSelectedFile(null);
    setSource(photo.source || "");
    setPhotographer(photo.photographer || "");
    setPhotographerUrl(photo.photographerUrl || "");
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!image) {
      setError("Please add an image.");
      return;
    }

    if (!title.trim()) {
      setError("Please add a title.");
      return;
    }

    if (!category) {
      setError("Please choose a category.");
      return;
    }

    setPublishing(true);

    try {
      const token = await getToken();

      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      let imageUrl = image;

      // Upload device image to Cloudinary first.
      if (selectedFile) {
        const formData = new FormData();
        formData.append("image", selectedFile);

        const uploadResponse = await fetch(
          `${API_URL}/api/auth/uploads/image`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            body: formData,
          }
        );

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(
            uploadData.message || "Image upload failed."
          );
        }

        imageUrl = uploadData.image_url;

        if (!imageUrl) {
          throw new Error("Cloudinary did not return an image URL.");
        }
      }

      // Save the Element in MySQL.
      const elementResponse = await fetch(
        `${API_URL}/api/auth/elements`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category,
            image_url: imageUrl,
            source_url: source.trim(),
            photographer: photographer,
            photographer_url: photographerUrl,
          }),
        }
      );

      const elementData = await elementResponse.json();

      if (!elementResponse.ok) {
        throw new Error(
          elementData.message || "Could not publish your Element."
        );
      }

      const createdElement =
        elementData.element || elementData;

      const elementId =
        createdElement.id ||
        createdElement.elementId ||
        elementData.elementId ||
        elementData.insertId;

      if (!elementId) {
        throw new Error(
          "Your Element may have been saved, but the server did not return its ID."
        );
      }

      navigate(`/pin/${elementId}`);
    } catch (err) {
      console.error("Publishing error:", err);
      setError(
        err.message || "Something went wrong while publishing."
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <main className="create-page">
      <div className="create-container">
        <div className="create-heading">
          <div>
            <span className="create-eyebrow">CREATE</span>
            <h1>Create an Element</h1>
            <p>
              Share something inspiring with the Elements community.
            </p>
          </div>
        </div>

        <form className="create-form" onSubmit={handleSubmit}>
          {/* IMAGE */}
          <section className="create-section">
            <div className="section-label">
              <h2>Image</h2>
              <span>Required</span>
            </div>

            <div
              className={`upload-area ${
                dragging ? "dragging" : ""
              } ${image ? "has-image" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              {image ? (
                <div className="image-preview">
                  <img src={image} alt="Element preview" />

                  <div className="image-overlay">
                    <label
                      htmlFor="element-image"
                      className="change-image"
                    >
                      Change image
                    </label>

                    <button
                      type="button"
                      className="remove-image"
                      onClick={() => {
                        setImage("");
                        setSelectedFile(null);
                        setSource("");
                        setPhotographer("");
                        setPhotographerUrl("");
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="upload-content">
                  <div className="upload-icon">↑</div>

                  <h3>Upload an image</h3>

                  <p>
                    Drag and drop an image here, or choose one
                    from your device.
                  </p>

                  <label
                    htmlFor="element-image"
                    className="choose-image"
                  >
                    Choose image
                  </label>

                  <small>PNG, JPG or WEBP · Max 5MB</small>
                </div>
              )}

              <input
                id="element-image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={handleFileChange}
                hidden
              />
            </div>

            {photographer && (
              <p className="field-help">
                Photo by{" "}
                <a
                  href={photographerUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {photographer}
                </a>{" "}
                on Unsplash
              </p>
            )}

            <ImagePicker onSelect={handleUnsplashSelect} />
          </section>

          {/* DETAILS */}
          <section className="create-section">
            <div className="section-label">
              <h2>Details</h2>
            </div>

            <div className="form-field">
              <label htmlFor="title">
                Title <span>*</span>
              </label>

              <input
                id="title"
                type="text"
                placeholder="Give your Element a title"
                value={title}
                maxLength={100}
                onChange={(event) => setTitle(event.target.value)}
              />

              <div className="character-count">
                {title.length}/100
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="description">Description</label>

              <textarea
                id="description"
                placeholder="Tell people what makes this Element inspiring..."
                value={description}
                maxLength={500}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                rows="5"
              />

              <div className="character-count">
                {description.length}/500
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="category">
                Category <span>*</span>
              </label>

              <select
                id="category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">Select a category</option>

                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="source">Source link</label>

              <input
                id="source"
                type="url"
                placeholder="https://example.com"
                value={source}
                onChange={(event) => setSource(event.target.value)}
              />

              <small className="field-help">
                Optional — add the original source of the image.
              </small>
            </div>
          </section>

          {/* ERROR */}
          {error && (
            <div className="create-error">
              {error}
            </div>
          )}

          {/* ACTIONS */}
          <div className="create-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() => navigate(-1)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="publish-button"
              disabled={publishing}
            >
              {publishing ? "Publishing..." : "Publish Element"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default Create;