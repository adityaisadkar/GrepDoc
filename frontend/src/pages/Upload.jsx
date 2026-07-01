import React, { useState } from 'react';
import axios from 'axios';
import { UploadCloud, CheckCircle, AlertCircle, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { API_URL } from '../api.js';

export default function Upload() {
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState('idle'); // idle, uploading, success, error
  const [message, setMessage] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFiles(Array.from(e.target.files));
      setStatus('idle');
    }
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setStatus('uploading');
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));

    try {
      const res = await axios.post(`${API_URL}/manuals/upload`, formData);
      setStatus('success');
      setMessage(res.data.message);
      setFiles([]);
    } catch (err) {
      setStatus('error');
      setMessage(err.response?.data?.error || 'Upload failed');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
      <h2>Upload Manuals</h2>
      <p style={{ marginBottom: '2rem' }}>Upload one or more PDF manuals. They will be parsed, OCR'd if necessary, and indexed for search.</p>

      <label className="dropzone" style={{ display: 'block' }}>
        <input
          type="file"
          accept="application/pdf"
          multiple
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <UploadCloud size={48} color="var(--primary)" style={{ marginBottom: '1rem' }} />
        {files.length === 0
          ? <h3>Click to select PDF(s)</h3>
          : <h3>{files.length} file{files.length > 1 ? 's' : ''} selected</h3>}
        <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>You can select multiple files</p>
      </label>

      {files.length > 0 && (
        <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {files.map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#0f172a', padding: '0.5rem 1rem', borderRadius: '8px' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{f.name}</span>
              <button onClick={() => removeFile(i)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex' }}>
                <X size={16} />
              </button>
            </div>
          ))}
          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <button className="btn" onClick={handleUpload} disabled={status === 'uploading'}>
              {status === 'uploading' ? 'Uploading...' : `Upload ${files.length} File${files.length > 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      )}

      {status === 'success' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: '2rem', color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
          <CheckCircle size={20} /> {message}
        </motion.div>
      )}

      {status === 'error' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: '2rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
          <AlertCircle size={20} /> {message}
        </motion.div>
      )}
    </motion.div>
  );
}
