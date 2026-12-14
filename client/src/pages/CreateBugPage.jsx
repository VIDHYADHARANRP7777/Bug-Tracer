import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import BugForm from '../components/bugs/BugForm.jsx';

export default function CreateBugPage() {
  const { user } = useAuth();
  const isCustomer = user?.role === 'reporter';
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (formData) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/bugs', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      navigate(`/bugs/${res.data.bug._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit bug report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">
          {isCustomer ? 'Report an Issue' : 'Log a Technical Bug'}
        </h1>
        <p className="text-sm text-slate-400">
          {isCustomer
            ? 'Share what happened along with screenshots so our engineers can resolve it fast.'
            : 'Capture Playwright reproduction steps, console errors, network logs, and screenshots.'}
        </p>
      </div>
      <BugForm
        onSubmit={handleSubmit}
        submitting={submitting}
        error={error}
        isCustomer={isCustomer}
      />
    </div>
  );
}
