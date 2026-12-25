import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import AdminOverview from '../../components/admin/AdminOverview';
import FitnessTrainerOverview from '../../components/admin/FitnessTrainerOverview';
import StoreManagerPage from '../StoreManager/StoreManagerPage';
import { toast } from 'react-toastify';

const AdminOverviewPage = () => {
  const { authHeaders, role } = useAdminAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const isModerator = (role || '').toLowerCase().replace(/_/g, '') === 'complaintmoderator';

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/stats', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      console.error('fetchStats error:', e);
    } finally {
      setLoading(false);
    }
  };

  const roleNormalized = (role || '').toLowerCase().replace(/_/g, '');
  const isInstructor = roleNormalized === 'fitnessinstructor';
  const isStoreManager = roleNormalized === 'storemanager';

  useEffect(() => {
    if (!isInstructor && !isStoreManager) {
      fetchStats();
    } else {
      setLoading(false);
    }
  }, [isInstructor, isStoreManager]);

  const handleNavigateTab = (tab) => {
    const routeMap = {
      users: '/users',
      gyms: '/gym-verifications',
      complaints: '/complaints',
      moderation: '/moderation',
      payments: '/payments',
      store: '/store-oversight',
      store_oversight: '/store-oversight',
      broadcast: '/broadcast'
    };
    if (routeMap[tab]) {
      navigate(routeMap[tab]);
    }
  };

  if (isInstructor) {
    return <FitnessTrainerOverview />;
  }

  if (isStoreManager) {
    return <StoreManagerPage view="overview" />;
  }

  return (
    <div>
      <AdminOverview
        stats={stats}
        isModerator={isModerator}
        onNavigateTab={handleNavigateTab}
      />
    </div>
  );
};

export default AdminOverviewPage;
