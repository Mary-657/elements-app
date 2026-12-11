import React from "react";
import "./CategoryBar.css";

const categories = [
  "All",
  "Food",
  "Fashion",
  "Travel",
  "Design",
  "Beauty",
  "Lifestyle",
  "Nature",
];

const CategoryBar = () => {
  return (
    <div className="category-bar">

      {categories.map((category) => (
        <button key={category}>
          {category}
        </button>
      ))}

    </div>
  );
};

export default CategoryBar;