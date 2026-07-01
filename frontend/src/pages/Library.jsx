import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BookOpen, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { API_URL } from '../api.js';

export default function Library() {
  const [manuals, setManuals] = useState([]);

  useEffect(() => {
    fetchManuals();
    const interval = setInterval(fetchManuals, 5000); // Poll status
    return () => clearInterval(interval);
  }, []);

  const fetchManuals = async () => {
    try {
      const res = await axios.get(`${API_URL}/manuals`);
      setManuals(res.data);
    } catch (err) {
      console.error('Failed to fetch library', err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this manual and all of its pages/embeddings?')) {
      return;
    }
    try {
      await axios.delete(`${API_URL}/manuals/${id}`);
      fetchManuals();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete manual');
    }
  };

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Document Library</h1>
      <div className="grid">
        {manuals.map((m, idx) => (
        <motion.div 
            key={m._id} 
            className="card"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            style={{ cursor: 'pointer' }}
          >
            <div
              onClick={() => window.open(`${API_URL}/manuals/${m._id}/file`, '_blank')}
              style={{ flex: 1 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <BookOpen size={24} color="var(--primary)" />
                <h3 style={{ margin: 0, fontSize: '1.2rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', flex: 1 }}>
                  {m.title}
                </h3>
              </div>
              <p><strong>Pages:</strong> {m.total_pages || '?'}</p>
              <p><strong>Uploaded:</strong> {new Date(m.created_at).toLocaleDateString()}</p>
            </div>
            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className={`badge ${m.upload_status}`}>{m.upload_status}</span>
              <button 
                onClick={(e) => { e.stopPropagation(); handleDelete(m._id); }}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--danger)', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  padding: '0.25rem',
                  borderRadius: '4px',
                  transition: 'opacity 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.opacity = '0.7'}
                onMouseOut={(e) => e.currentTarget.style.opacity = '1'}
                title="Delete Manual"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </motion.div>
        ))}
        {manuals.length === 0 && <p>No manuals uploaded yet.</p>}
      </div>
    </div>
  );
}
