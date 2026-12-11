import React, { useEffect, useRef, useState } from "react";
import PinCard from "../../components/PinCard/PinCard";
import defaultPins from "../../data/pins";
import "./Home.css";

const ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY;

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

const categoryTopics = {
  Food: ["food photography", "food styling", "beautiful meals"],
  Fashion: ["fashion editorial", "street style fashion", "fashion portrait"],
  Nature: ["nature photography", "forests and mountains", "wildflower nature"],
  Travel: ["travel destinations", "coastal travel", "beautiful cities travel"],
  Design: ["interior design", "graphic design inspiration", "modern architecture"],
  Lifestyle: ["lifestyle photography", "creative lifestyle", "everyday moments"],
};

const allTopics = Object.entries(categoryTopics).flatMap(
  ([category, topics]) => topics.map((query) => ({ category, query }))
);

const attributionParams = new URLSearchParams({
  utm_source: "elements_app",
  utm_medium: "referral",
});

function chooseTopics(category) {
  if (category !== "All") {
    const topics = categoryTopics[category];

    if (!topics) return [];

    const query = topics[Math.floor(Math.random() * topics.length)];
    return [{ category, query }];
  }

  const availableCategories = [
    ...new Set(allTopics.map((topic) => topic.category)),
  ];

  const selectedCategories = availableCategories
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  return selectedCategories.map((selectedCategory) => {
    const topics = allTopics.filter(
      (topic) => topic.category === selectedCategory
    );

    return topics[Math.floor(Math.random() * topics.length)];
  });
}

function interleaveResults(resultSets) {
  const seenIds = new Set();
  const results = [];
  const longestSet = Math.max(0, ...resultSets.map((set) => set.length));

  for (let index = 0; index < longestSet; index += 1) {
    resultSets.forEach((resultSet) => {
      const photo = resultSet[index];

      if (photo && !seenIds.has(photo.id)) {
        seenIds.add(photo.id);
        results.push(photo);
      }
    });
  }

  return results;
}

function mapPhoto(photo, category) {
  const photoPage = `${photo.links.html}?${attributionParams}`;
  const photographerPage = `${photo.user.links.html}?${attributionParams}`;

  return {
    id: `unsplash-${photo.id}`,
    title:
      photo.description ||
      photo.alt_description ||
      "Discover something inspiring",
    description: photo.alt_description || "",
    image: photo.urls.regular,
    thumbnail: photo.urls.small,
    category,
    author: photo.user.name,
    source: photoPage,
    photographer: photo.user.name,
    photographerUrl: photographerPage,
    imageProvider: "Unsplash",
    createdByUser: false,
  };
}

function mapDatabaseElement(element) {
  return {
    ...element,
    id: String(element.id),
    title: element.title || "Untitled Element",
    description: element.description || "",
    image: element.image_url || element.image,
    thumbnail: element.image_url || element.image,
    category: element.category || "Other",
    source: element.source_url || element.source || "",
    photographer: element.photographer || "",
    photographerUrl: element.photographer_url || "",
    author:
      element.full_name ||
      element.username ||
      element.author ||
      "Elements Creator",
    createdByUser: true,
  };
}

async function fetchPhotos(query, page, signal) {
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
      headers: {
        Authorization: `Client-ID ${ACCESS_KEY}`,
      },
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

    throw new Error(`Unable to load inspiration (${response.status}).`);
  }

  return response.json();
}

async function fetchCommunityElements(category, page, signal) {
  const params = new URLSearchParams({
    page: String(page),
    limit: "40",
    sort: "latest",
  });

  if (category !== "All") {
    params.set("category", category);
  }

  const response = await fetch(
    `${API_URL}/api/auth/discover?${params}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error("Could not load community Elements.");
  }

  const data = await response.json();

  // Accept the common response formats from the discovery API.
  const elements =
    data.elements ||
    data.pins ||
    data.results ||
    data.data ||
    (Array.isArray(data) ? data : []);

  return {
    elements: elements.map(mapDatabaseElement),
    hasMore:
      data.hasMore ??
      data.pagination?.hasMore ??
      elements.length >= 40,
  };
}

const Home = () => {
  const [activeCategory, setActiveCategory] = useState("All");

  const [unsplashPins, setUnsplashPins] = useState([]);
  const [communityPins, setCommunityPins] = useState([]);

  const [page, setPage] = useState(1);
  const [communityPage, setCommunityPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [communityLoading, setCommunityLoading] = useState(false);

  const [error, setError] = useState(
    ACCESS_KEY
      ? ""
      : "Unsplash key not found. Add it to .env.local and restart Vite."
  );

  const [communityError, setCommunityError] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [communityHasMore, setCommunityHasMore] = useState(true);

  const [feedTopics, setFeedTopics] = useState(() => chooseTopics("All"));

  const requestRef = useRef(null);
  const communityRequestRef = useRef(null);

  // Load Unsplash inspiration independently.
  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;

    if (!ACCESS_KEY) {
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError("");
    setUnsplashPins([]);
    setPage(1);
    setHasMore(true);

    Promise.all(
      feedTopics.map(async ({ category, query }) => ({
        category,
        data: await fetchPhotos(query, 1, controller.signal),
      }))
    )
      .then((responses) => {
        const resultSets = responses.map(({ category, data }) =>
          (Array.isArray(data.results) ? data.results : []).map((photo) =>
            mapPhoto(photo, category)
          )
        );

        setUnsplashPins(interleaveResults(resultSets));

        setHasMore(
          responses.some(({ data }) => (data.total_pages || 0) > 1)
        );
      })
      .catch((fetchError) => {
        if (fetchError.name !== "AbortError") {
          setError(fetchError.message || "Could not load inspiration.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [feedTopics]);

  // Load community Elements independently.
  useEffect(() => {
    const controller = new AbortController();
    communityRequestRef.current = controller;

    setCommunityLoading(true);
    setCommunityError("");
    setCommunityPins([]);
    setCommunityPage(1);
    setCommunityHasMore(true);

    fetchCommunityElements(activeCategory, 1, controller.signal)
      .then((result) => {
        setCommunityPins(result.elements);
        setCommunityHasMore(result.hasMore);
      })
      .catch((fetchError) => {
        if (fetchError.name !== "AbortError") {
          setCommunityError(fetchError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCommunityLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeCategory]);

  const refreshFeed = () => {
    setFeedTopics(chooseTopics(activeCategory));
  };

  const chooseCategory = (category) => {
    setActiveCategory(category);
    setFeedTopics(chooseTopics(category));
  };

  const loadMore = async () => {
    if (loading || communityLoading) return;

    const unsplashController = new AbortController();
    const communityController = new AbortController();

    requestRef.current?.abort();
    communityRequestRef.current?.abort();

    requestRef.current = unsplashController;
    communityRequestRef.current = communityController;

    const nextPage = page + 1;
    const nextCommunityPage = communityPage + 1;

    if (hasMore && ACCESS_KEY) {
      setLoading(true);

      try {
        const responses = await Promise.all(
          feedTopics.map(async ({ category, query }) => ({
            category,
            data: await fetchPhotos(
              query,
              nextPage,
              unsplashController.signal
            ),
          }))
        );

        const resultSets = responses.map(({ category, data }) =>
          (Array.isArray(data.results) ? data.results : []).map((photo) =>
            mapPhoto(photo, category)
          )
        );

        const newPins = interleaveResults(resultSets);

        setUnsplashPins((existing) => {
          const existingIds = new Set(existing.map((pin) => pin.id));

          return [
            ...existing,
            ...newPins.filter((pin) => !existingIds.has(pin.id)),
          ];
        });

        setPage(nextPage);

        setHasMore(
          responses.some(({ data }) => nextPage < (data.total_pages || 0))
        );
      } catch (fetchError) {
        if (fetchError.name !== "AbortError") {
          setError(fetchError.message || "Could not load more inspiration.");
        }
      } finally {
        if (!unsplashController.signal.aborted) setLoading(false);
      }
    }

    if (communityHasMore) {
      setCommunityLoading(true);

      try {
        const result = await fetchCommunityElements(
          activeCategory,
          nextCommunityPage,
          communityController.signal
        );

        setCommunityPins((existing) => {
          const existingIds = new Set(existing.map((pin) => pin.id));

          return [
            ...existing,
            ...result.elements.filter((pin) => !existingIds.has(pin.id)),
          ];
        });

        setCommunityPage(nextCommunityPage);
        setCommunityHasMore(result.hasMore);
      } catch (fetchError) {
        if (fetchError.name !== "AbortError") {
          setCommunityError(fetchError.message);
        }
      } finally {
        if (!communityController.signal.aborted) {
          setCommunityLoading(false);
        }
      }
    }
  };

  const inspirationPins =
    unsplashPins.length > 0 ? unsplashPins : defaultPins;

  const categoryPins = [
    ...communityPins,
    ...inspirationPins,
  ].filter(
    (pin) =>
      activeCategory === "All" ||
      pin.category?.toLowerCase() === activeCategory.toLowerCase()
  );

  const isLoading = loading || communityLoading;

  return (
    <main className="home-page">
      <section className="home-content">
        <section className="category-section" aria-label="Filter by category">
          <div className="category-list">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={`category-button ${
                  activeCategory === category ? "active" : ""
                }`}
                aria-pressed={activeCategory === category}
                onClick={() => chooseCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="feed-status feed-error" role="alert">
            <p>{error}</p>

            <button
              type="button"
              className="create-link"
              onClick={refreshFeed}
              disabled={loading}
            >
              Try again
            </button>
          </div>
        )}

        {communityError && (
          <div className="feed-status feed-error" role="status">
            <p>{communityError}</p>
          </div>
        )}

        {categoryPins.length > 0 ? (
          <div className="pins-grid">
            {categoryPins.map((pin) => (
              <PinCard key={pin.id} pin={pin} />
            ))}
          </div>
        ) : (
          !isLoading &&
          !error &&
          !communityError && (
            <div className="empty-feed">
              <h3>No Pins yet</h3>
              <p>Try another category or refresh your inspiration.</p>

              <button
                type="button"
                className="create-link"
                onClick={refreshFeed}
              >
                Discover images
              </button>
            </div>
          )
        )}

        {isLoading && (
          <p className="feed-status" role="status">
            Finding more inspiration...
          </p>
        )}

        {(hasMore || communityHasMore) && categoryPins.length > 0 && (
          <div className="load-more-container">
            <button
              type="button"
              className="load-more-button"
              onClick={loadMore}
              disabled={isLoading}
            >
              {isLoading ? "Loading..." : "Load more"}
            </button>
          </div>
        )}

        {unsplashPins.length > 0 && (
          <p className="unsplash-attribution">
            Photography from{" "}
            <a
              href={`https://unsplash.com/?${attributionParams}`}
              target="_blank"
              rel="noreferrer"
            >
              Unsplash
            </a>
          </p>
        )}
      </section>
    </main>
  );
};

export default Home;