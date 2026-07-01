import React, { useState } from 'react';
import axios from 'axios';
import { Search as SearchIcon, Loader } from 'lucide-react';
import { motion } from 'framer-motion';
import { API_URL, API_BASE } from '../api.js';

export default function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;
    
    setSearching(true);
    setError('');
    setResults([]);

    try {
      const res = await axios.post(`${API_URL}/search`, { query });
      setResults(res.data.results);
    } catch (err) {
      setError(err.response?.data?.error || 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      <h1 style={{ textAlign: 'center', marginBottom: '2rem' }}>What are you looking for?</h1>
      
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', maxWidth: '800px', margin: '0 auto 4rem auto' }}>
        <input 
          type="text" 
          className="input" 
          placeholder="e.g. 'how to fix the pressure issue'" 
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn" disabled={searching}>
          {searching ? <Loader className="animate-spin" /> : <SearchIcon />}
          Search
        </button>
      </form>

      {error && <p style={{ color: 'var(--danger)', textAlign: 'center' }}>{error}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {results.map((res, idx) => (
          <motion.div 
            key={idx} 
            className="card"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
            style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h3 style={{ color: 'var(--primary)', margin: 0 }}>{res.manual_title}</h3>
                <span className="badge done">Page {res.page_number}</span>
              </div>
              
              <div style={{ marginBottom: '1.5rem', background: '#0f172a', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid var(--accent)' }}>
                <strong style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--accent)' }}>AI Summary</strong>
                <p style={{ color: 'var(--text-main)' }}>{res.summary}</p>
              </div>

              <div>
                <strong style={{ display: 'block', marginBottom: '0.5rem' }}>Raw Excerpt</strong>
                <p style={{ fontSize: '0.9rem', fontStyle: 'italic' }}>"{res.snippet}"</p>
              </div>
            </div>

            {res.page_image_url && (
              <div style={{ flexShrink: 0, width: '200px' }}>
                <img 
                  src={`${API_BASE}${res.page_image_url}`} 
                  alt={`Page ${res.page_number}`} 
                  style={{ width: '100%', borderRadius: '8px', border: '1px solid #334155' }}
                />
              </div>
            )}
          </motion.div>
        ))}
        {results.length === 0 && !searching && query && !error && (
          <p style={{ textAlign: 'center' }}>No results found.</p>
        )}
      </div>
    </div>
  );
}
