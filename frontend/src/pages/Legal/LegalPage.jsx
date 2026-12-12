import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MedicalDisclaimer from '../../components/common/MedicalDisclaimer';
import { fetchSiteContent } from '../../services/appConfigService';

const LegalPage = ({ type = 'privacy' }) => {
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchSiteContent(`legal_${type}`)
      .then((doc) => {
        if (!active) return;
        setPage(doc);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load legal content.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [type]);

  return (
    <div className="container" style={{ minHeight: '70vh', paddingTop: '0', paddingBottom: '60px', maxWidth: '850px' }}>
      <article className="glass-panel" style={{ padding: 'clamp(24px, 5vw, 48px)' }}>
        {loading ? (
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>Loading document...</p>
        ) : error || !page ? (
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            {error || 'Document not available.'}
          </p>
        ) : (
          <>
            <h1>{page.title}</h1>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{page.intro}</p>
            {(page.sections || []).map((sec) => (
              <section key={sec.heading} style={{ marginTop: '28px' }}>
                <h2 style={{ fontSize: '1.2rem', color: sec.heading === 'Medical Disclaimer' ? '#f59e0b' : 'inherit' }}>
                  {sec.heading}
                </h2>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{sec.body}</p>
              </section>
            ))}
          </>
        )}

        <MedicalDisclaimer variant="footer" style={{ marginTop: '32px' }} />

        <Link to="/home" className="btn btn-primary" style={{ marginTop: '24px' }}>Return to GymSync</Link>
      </article>
    </div>
  );
};

export default LegalPage;
