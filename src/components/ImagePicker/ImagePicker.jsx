import { useState } from "react";
import "./ImagePicker.css";

const ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY;

const ATTRIBUTION_PARAMS = {
  utm_source: "elements_app",
  utm_medium: "referral",
};

export default function ImagePicker({ onSelect }) {
  const [query, setQuery] = useState("");
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const searchPhotos = async () => {
    if (loading) return;

    if (!ACCESS_KEY) {
      setError(
        "Unsplash is not configured. Add VITE_UNSPLASH_ACCESS_KEY to .env.local and restart your dev server."
      );
      return;
    }

    if (!query.trim()) {
      setError("Please enter something to search for.");
      return;
    }

    setLoading(true);
    setError("");
    setPhotos([]);

    try {
      const params = new URLSearchParams({
        query: query.trim(),
        per_page: "18",
        content_filter: "high",
        orientation: "portrait",
      });

      const response = await fetch(
        `https://api.unsplash.com/search/photos?${params}`,
        {
          headers: {
            Authorization: `Client-ID ${ACCESS_KEY}`,
          },
        }
      );

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            "Unsplash rejected the access key. Check your .env.local configuration."
          );
        }

        if (response.status === 403 || response.status === 429) {
          throw new Error(
            "Unsplash has limited requests for this app. Try again later."
          );
        }

        throw new Error(
          `Unsplash image search failed (${response.status}). Please try again.`
        );
      }

      const data = await response.json();
      const results = Array.isArray(data.results)
        ? data.results
        : [];

      setPhotos(results);

      if (results.length === 0) {
        setError("No photos found. Try another search.");
      }
    } catch (searchError) {
      console.error("Unsplash search error:", searchError);
      setPhotos([]);
      setError(
        searchError.message ||
          "Could not load images. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const selectPhoto = (photo) => {
    if (!photo?.urls?.regular || !photo?.links?.html) {
      setError("This image cannot be selected. Please choose another.");
      return;
    }

    // Required by Unsplash API guidelines.
    if (photo.links.download_location && ACCESS_KEY) {
      fetch(photo.links.download_location, {
        headers: {
          Authorization: `Client-ID ${ACCESS_KEY}`,
        },
      }).catch((trackingError) => {
        console.warn(
          "Could not record Unsplash download event:",
          trackingError
        );
      });
    }

    const attributionParams = new URLSearchParams(
      ATTRIBUTION_PARAMS
    );

    const photographerName =
      photo.user?.name || "Unsplash Photographer";

    const photographerLink = photo.user?.links?.html;

    onSelect({
      image: photo.urls.regular,
      source: `${photo.links.html}?${attributionParams}`,
      photographer: photographerName,
      photographerUrl: photographerLink
        ? `${photographerLink}?${attributionParams}`
        : "https://unsplash.com/",
      provider: "Unsplash",
    });
  };

  return (
    <section
      className="image-picker"
      aria-labelledby="image-picker-title"
    >
      <div className="image-picker-heading">
        <h2 id="image-picker-title">Discover images</h2>
        <p>
          Find beautiful inspiration for your next Element.
        </p>
      </div>

      <div className="image-search-form">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              searchPhotos();
            }
          }}
          placeholder="Search fashion, art, nature..."
          aria-label="Search Unsplash photos"
        />

        <button
          type="button"
          disabled={loading}
          onClick={searchPhotos}
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>

      {error && (
        <p className="image-picker-message" role="status">
          {error}
        </p>
      )}

      {loading && (
        <p className="image-picker-message" role="status">
          Finding inspiration...
        </p>
      )}

      <div className="image-picker-grid">
        {photos.map((photo) => (
          <button
            className="image-picker-photo"
            key={photo.id}
            type="button"
            onClick={() => selectPhoto(photo)}
            title={`Photo by ${photo.user?.name || "Unsplash Photographer"}`}
            aria-label={`Use photo by ${photo.user?.name || "Unsplash Photographer"}`}
          >
            <img
              src={photo.urls.small}
              alt={
                photo.alt_description ||
                "Unsplash inspiration"
              }
              loading="lazy"
              decoding="async"
            />

            <span>Use image</span>
          </button>
        ))}
      </div>

      {photos.length > 0 && (
        <p className="image-picker-credit">
          Photos provided by{" "}
          <a
            href="https://unsplash.com/?utm_source=elements_app&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
          >
            Unsplash
          </a>
        </p>
      )}
    </section>
  );
}