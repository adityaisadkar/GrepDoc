import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { FileUp, Library, Search as SearchIcon } from 'lucide-react';
import Upload from './pages/Upload';
import LibraryPage from './pages/Library';
import SearchPage from './pages/Search';

function App() {
  return (
    <Router>
      <div className="app-container">
        <nav className="nav">
          <NavLink to="/" className={({ isActive }) => isActive ? 'active' : ''}>
            <SearchIcon size={20} /> Search
          </NavLink>
          <NavLink to="/library" className={({ isActive }) => isActive ? 'active' : ''}>
            <Library size={20} /> Library
          </NavLink>
          <NavLink to="/upload" className={({ isActive }) => isActive ? 'active' : ''}>
            <FileUp size={20} /> Upload
          </NavLink>
        </nav>

        <main>
          <Routes>
            <Route path="/" element={<SearchPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/upload" element={<Upload />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
