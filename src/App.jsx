import React from "react";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import Auth from "./pages/Auth/Auth.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar/Navbar";

import Home from "./pages/Home/Home";
import Search from "./pages/Search/Search";
import Profile from "./pages/Profile/Profile";
import Boards from "./pages/Boards/Boards";
import BoardDetails from "./pages/BoardsDetails/BoardDetails";
import Create from "./pages/Create/Create";
import PinDetails from "./pages/PinDetails/PinDetails";
import NotFound from "./pages/NotFound/NotFound";
import EditElement from "./pages/EditElement/EditElement";

import "./App.css";

const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";

function AppLayout() {
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
}

function App() {
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/signup" element={<Auth />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/boards" element={<Boards />} />
          <Route path="/boards/:id" element={<BoardDetails />} />
          <Route path="/create" element={<Create />} />
          <Route path="/pin/:id" element={<PinDetails />} />
          <Route path="/edit/:id" element={<EditElement />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;