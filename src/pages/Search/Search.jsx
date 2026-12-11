import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import "./Search.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const categories = [
  "All",
  "Food",
  "Fashion",
  "Nature",
  "Travel",
  "Design",
  "Lifestyle",
];

const PAGE_SIZE = 40;
const UNSPLASH_ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY;

const getUnsplashQuery = (searchTerm, activeCategory) => {
  const search = searchTerm.trim();
  if (search) return search;
  if (activeCategory !== "All") return `${activeCategory} inspiration`;
  return "creative inspiration";
};

const mapUnsplashPhoto = (photo) => ({
  id: `unsplash-${photo.id}`,
  title:
    photo.description ||
    photo.alt_description ||
    "Discover something inspiring",
  description: photo.alt_description || "",
  image: photo.urls.regular,
  thumbnail: photo.urls.small,
  category: "Unsplash",
  author: photo.user?.name || "Unsplash photographer",
  source: photo.links?.html || "",
  photographer: photo.user?.name || "Unsplash photographer",
  photographerUrl: photo.user?.links?.html || "",
  imageProvider: "Unsplash",
  createdByUser: false,
});

const fetchUnsplashPhotos = async (query, page, signal) => {
  if (!UNSPLASH_ACCESS_KEY) {
    throw new Error("Unsplash key not found. Add VITE_UNSPLASH_ACCESS_KEY to .env.local and restart Vite.");
  }

  const params = new URLSearchParams({
    query,
    page: String(page),
    per_page: "12",
    content_filter: "high",
    orientation: "portrait",
    order_by: "relevant",
  });

  const response = await fetch(
    `https://api.unsplash.com/search/photos?${params}`,
    {
      headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
      signal,
    }
  );

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Unsplash request limit reached. Please wait.");
    }
    if (response.status === 401) {
      throw new Error("Unsplash key is invalid. Check your .env.local file.");
    }
    throw new Error(`Unable to load Unsplash images (${response.status}).`);
  }

  return response.json();
};

const normalizeElement = (item) => ({
  ...item,
  id: String(item.id),
  image: item.image || item.image_url,
  title: item.title || "Untitled Element",
  category: item.category || "Other",
  author:
    item.author ||
    item.full_name ||
    item.username ||
    "Elements Creator",
  createdByUser: true,
});

const Search = () => {
  const { getToken, isSignedIn } = useAuth();

  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const [communityPins, setCommunityPins] = useState([]);
  const [unsplashPins, setUnsplashPins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [unsplashLoading, setUnsplashLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [page, setPage] = useState(1);
  const [unsplashPage, setUnsplashPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [unsplashHasMore, setUnsplashHasMore] = useState(false);

  // Search the database after the user pauses typing.
  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      setCommunityPins([]);
      setPage(1);
      setHasMore(false);

      try {
        const params = new URLSearchParams({
          page: "1",
          limit: String(PAGE_SIZE),
          sort: "latest",
        });

        if (searchTerm.trim()) {
          params.set("search", searchTerm.trim());
        }

        if (activeCategory !== "All") {
          params.set("category", activeCategory);
        }

        const response = await fetch(
          `${API_URL}/api/auth/discover?${params}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Could not search Elements."
          );
        }

        const elements =
          data.elements ||
          data.pins ||
          data.results ||
          data.data ||
          (Array.isArray(data) ? data : []);

        setCommunityPins(elements.map(normalizeElement));

        setHasMore(
          data.hasMore ??
          data.pagination?.hasMore ??
          elements.length === PAGE_SIZE
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Search failed.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, activeCategory]);

  // Load matching Unsplash photos for search terms and category buttons.
  useEffect(() => {
    const controller = new AbortController();

    if (!UNSPLASH_ACCESS_KEY) {
      setUnsplashLoading(false);
      setUnsplashPins([]);
      setUnsplashHasMore(false);
      return () => controller.abort();
    }

    const timer = setTimeout(async () => {
      setUnsplashLoading(true);
      setUnsplashPins([]);
      setUnsplashPage(1);

      try {
        const query = getUnsplashQuery(searchTerm, activeCategory);
        const data = await fetchUnsplashPhotos(query, 1, controller.signal);
        const photos = Array.isArray(data.results) ? data.results : [];

        setUnsplashPins(photos.map(mapUnsplashPhoto));
        setUnsplashHasMore((data.total_pages || 0) > 1);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Could not load Unsplash images.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setUnsplashLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, activeCategory]);

  // Combine live Unsplash inspiration and community Elements without duplicates.
  const filteredPins = useMemo(() => {
    const combined = [...unsplashPins, ...communityPins];
    const seen = new Set();

    return combined.filter((pin) => {
      const key = String(pin.id);

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    });
  }, [communityPins, unsplashPins]);

  const loadMore = async () => {
    if (loadingMore || (!hasMore && !unsplashHasMore)) return;

    setLoadingMore(true);
    setError("");

    try {
      const nextPage = page + 1;

      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(PAGE_SIZE),
        sort: "latest",
      });

      if (searchTerm.trim()) {
        params.set("search", searchTerm.trim());
      }

      if (activeCategory !== "All") {
        params.set("category", activeCategory);
      }

      if (unsplashHasMore && UNSPLASH_ACCESS_KEY) {
        const nextUnsplashPage = unsplashPage + 1;
        const query = getUnsplashQuery(searchTerm, activeCategory);
        const unsplashData = await fetchUnsplashPhotos(
          query,
          nextUnsplashPage,
          undefined
        );
        const photos = Array.isArray(unsplashData.results)
          ? unsplashData.results
          : [];

        setUnsplashPins((existing) => {
          const existingIds = new Set(existing.map((pin) => pin.id));
          return [
            ...existing,
            ...photos
              .map(mapUnsplashPhoto)
              .filter((pin) => !existingIds.has(pin.id)),
          ];
        });
        setUnsplashPage(nextUnsplashPage);
        setUnsplashHasMore(
          (unsplashData.total_pages || 0) > nextUnsplashPage
        );
      }

      const response = await fetch(
        `${API_URL}/api/auth/discover?${params}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load more results.");
      }

      const elements =
        data.elements ||
        data.pins ||
        data.results ||
        data.data ||
        (Array.isArray(data) ? data : []);

      const newElements = elements.map(normalizeElement);

      setCommunityPins((existing) => {
        const existingIds = new Set(existing.map((pin) => String(pin.id)));

        return [
          ...existing,
          ...newElements.filter(
            (pin) => !existingIds.has(String(pin.id))
          ),
        ];
      });

      setPage(nextPage);

      setHasMore(
        data.hasMore ??
        data.pagination?.hasMore ??
        elements.length === PAGE_SIZE
      );
    } catch (err) {
      setError(err.message || "Could not load more results.");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSave = async (event, pin) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isSignedIn) {
      setSaveMessage("Please sign in to save Elements.");
      return;
    }

    if (!pin.createdByUser) {
      setSaveMessage(
        "This inspiration image is from Unsplash and is for discovery. Save community Elements to your boards."
      );
      return;
    }

    try {
      const token = await getToken();

      const response = await fetch(
        `${API_URL}/api/auth/saved/${pin.id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not save this Element.");
      }

      setSaveMessage("Element saved successfully!");
    } catch (err) {
      setSaveMessage(err.message || "Could not save Element.");
    }
  };

  const clearSearch = () => {
    setSearchTerm("");
    setActiveCategory("All");
    setSaveMessage("");
  };

  return (
    <main className="search-page">
      {/* HERO */}
      <section className="search-hero">
        <p className="search-eyebrow">ELEMENTS</p>

        <h1>
          Find things that
          <br />
          inspire you.
        </h1>

        <p className="search-description">
          Discover ideas, creativity, places, fashion, food,
          nature and everything in between.
        </p>

        {/* SEARCH BAR */}
        <div className="search-box">
          <span className="search-icon">⌕</span>

          <input
            type="text"
            placeholder="Search for ideas..."
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setSaveMessage("");
            }}
          />

          {searchTerm && (
            <button
              type="button"
              className="clear-search"
              onClick={() => setSearchTerm("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="search-categories">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            className={
              activeCategory === category
                ? "category-button active"
                : "category-button"
            }
            aria-pressed={activeCategory === category}
            onClick={() => {
              setActiveCategory(category);
              setSaveMessage("");
            }}
          >
            {category}
          </button>
        ))}
      </section>

      {/* RESULTS */}
      <section className="search-results">
        <div className="results-header">
          <div>
            <p className="section-label">DISCOVER</p>

            <h2>
              {searchTerm
                ? `Results for "${searchTerm}"`
                : activeCategory === "All"
                  ? "Discover something new"
                  : activeCategory}
            </h2>
          </div>

          <span className="result-count">
            {filteredPins.length} ideas
          </span>
        </div>

        {saveMessage && (
          <p className="feed-status" role="status">
            {saveMessage}
          </p>
        )}

        {error && (
          <div className="feed-status feed-error" role="alert">
            {error}
            <button
              type="button"
              onClick={() => setSearchTerm((value) => value)}
            >
              Retry
            </button>
          </div>
        )}

        {filteredPins.length > 0 ? (
          <div className="search-grid">
            {filteredPins.map((pin) => (
              <article className="search-card" key={pin.id}>
                <Link
                  to={`/pin/${pin.id}`}
                  className="search-image-link"
                >
                  <img
                    src={pin.image || pin.image_url}
                    alt={pin.title}
                    className="search-image"
                    loading="lazy"
                    decoding="async"
                  />
                </Link>

                {pin.createdByUser && (
                  <button
                    type="button"
                    className="save-button"
                    onClick={(event) => handleSave(event, pin)}
                  >
                    Save
                  </button>
                )}

                <div className="search-card-info">
                  <h3>{pin.title}</h3>
                  <p>{pin.author || "ELEMENTS"}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          !loading &&
          !unsplashLoading &&
          !error && (
            <div className="no-results">
              <div className="no-results-icon">⌕</div>

              <h3>No ideas found</h3>

              <p>
                Try searching for something else or choose
                another category.
              </p>

              <button type="button" onClick={clearSearch}>
                Show all ideas
              </button>
            </div>
          )
        )}

        {(loading || unsplashLoading) && (
          <p className="feed-status" role="status">
            Finding inspiration...
          </p>
        )}

        {(hasMore || unsplashHasMore) && filteredPins.length > 0 && (
          <div className="load-more-container">
            <button
              type="button"
              className="load-more-button"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading..." : "Load more"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
};

export default Search;