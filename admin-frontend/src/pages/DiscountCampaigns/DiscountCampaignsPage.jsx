import React, { useState, useEffect, useCallback } from 'react';
import { Tag, Plus, RefreshCw, Calendar, Percent, DollarSign } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAdminAuth } from '../../context/AdminAuthContext';

const DiscountCampaignsPage = () => {
  const { authHeaders } = useAdminAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [campaignName, setCampaignName] = useState('');
  const [discountType, setDiscountType] = useState('Percentage');
  const [discountValue, setDiscountValue] = useState(15);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [usageLimit, setUsageLimit] = useState(100);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/discount-campaigns', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setCampaigns(Array.isArray(data) ? data : []);
      } else {
        toast.error('Failed to load discount campaigns');
      }
    } catch {
      toast.error('Network error loading campaigns');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!campaignName.trim()) {
      toast.warn('Campaign name is required');
      return;
    }
    const parsedVal = Number(discountValue);
    if (!Number.isFinite(parsedVal) || parsedVal <= 0) {
      toast.warn('Discount value must be greater than 0');
      return;
    }
    if (discountType === 'Percentage' && parsedVal > 100) {
      toast.warn('Percentage discount cannot exceed 100%');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/discount-campaigns', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          campaignName: campaignName.trim(),
          discountType,
          discountValue: parsedVal,
          validUntil,
          usageLimit: Number(usageLimit) || 0
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create campaign');
      }
      toast.success(data.message || 'Discount campaign created!');
      setCampaignName('');
      fetchCampaigns();
    } catch (err) {
      toast.error(err.message || 'Could not create campaign');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Tag size={24} color="#60a5fa" /> Platform Discount Campaigns
          </h1>
          <p style={{ color: '#9ca3af', fontSize: '0.88rem', margin: 0 }}>
            Launch platform-wide coupon campaigns dispatched across registered gym facilities and track redemption usage.
          </p>
        </div>
        <button type="button" onClick={fetchCampaigns} className="btn-admin btn-admin-secondary">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Create Campaign Form */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} color="#10b981" /> Create New Campaign
        </h3>
        <form onSubmit={handleCreateCampaign} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Campaign Name *
            </label>
            <input
              type="text"
              required
              className="search-input"
              placeholder="e.g. WINTER2026"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Discount Type
            </label>
            <select
              className="search-input"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value)}
            >
              <option value="Percentage">Percentage (%)</option>
              <option value="Fixed">Fixed Amount ($)</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Discount Value *
            </label>
            <input
              type="number"
              min="1"
              max={discountType === 'Percentage' ? 100 : 10000}
              required
              className="search-input"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Valid Until *
            </label>
            <input
              type="date"
              required
              className="search-input"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Usage Limit (0 = Unlimited)
            </label>
            <input
              type="number"
              min="0"
              className="search-input"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
              {submitting ? 'Creating...' : 'Launch Campaign'}
            </button>
          </div>
        </form>
      </div>

      {/* Active Campaigns List */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ margin: '0 0 16px 0' }}>Active &amp; Past Campaigns ({campaigns.length})</h3>
        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading campaigns...</div>
        ) : campaigns.length === 0 ? (
          <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            No platform discount campaigns created yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            {campaigns.map((camp) => (
              <div
                key={camp.campaignId}
                style={{
                  background: '#0b1220',
                  border: '1px solid #1f2937',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <code style={{ color: '#60a5fa', fontWeight: 700, fontSize: '0.86rem' }}>{camp.campaignId}</code>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    fontSize: '0.78rem',
                    fontWeight: 700
                  }}>
                    {camp.discountType === 'Percentage' ? <Percent size={12} /> : <DollarSign size={12} />}
                    {camp.discountValue}{camp.discountType === 'Percentage' ? '% OFF' : ' OFF'}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={13} /> Valid until: {camp.validUntil ? new Date(camp.validUntil).toLocaleDateString() : 'N/A'}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#d1d5db' }}>
                  Total redemptions: <strong>{camp.totalUsage || 0}</strong> • Gyms covered: <strong>{camp.coupons?.length || 0}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DiscountCampaignsPage;
