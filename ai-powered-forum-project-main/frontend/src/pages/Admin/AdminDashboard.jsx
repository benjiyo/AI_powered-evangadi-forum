import { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Users,
  MessageSquare,
  FileText,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { adminService } from '../../services/admin/admin.service';
import { resolveAvatarUrl } from '../../lib/utils';
import styles from './AdminDashboard.module.css';

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const loadData = useCallback(async (query = '') => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, usersData] = await Promise.all([
        adminService.getStats(),
        adminService.listUsers(query),
      ]);
      setStats(statsData);
      setUsers(usersData);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to load admin data. Ensure your account has admin privileges.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearch = e => {
    e.preventDefault();
    loadData(search);
  };

  const handleToggleRole = async target => {
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    setBusyId(target.id);
    setError(null);
    try {
      const updated = await adminService.updateUser(target.id, {
        role: nextRole,
      });
      setUsers(prev => prev.map(u => (u.id === target.id ? updated : u)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async target => {
    setBusyId(target.id);
    setError(null);
    try {
      const updated = await adminService.updateUser(target.id, {
        isActive: !target.isActive,
      });
      setUsers(prev => prev.map(u => (u.id === target.id ? updated : u)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async target => {
    if (
      !window.confirm(
        `Delete account for ${target.firstName} ${target.lastName} (${target.email})? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyId(target.id);
    setError(null);
    try {
      await adminService.deleteUser(target.id);
      setUsers(prev => prev.filter(u => u.id !== target.id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete account.');
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className={styles.admin__denied}>
        <Shield size={32} />
        <h3>Administrator Access Required</h3>
        <p>
          Your account does not currently have admin privileges. To grant admin
          access, set <code>ADMIN_EMAIL</code> in <code>backend/.env</code> or
          update your user role to <code>&apos;admin&apos;</code> in the database.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.admin}>
      {stats && (
        <div className={styles.admin__stats}>
          <div className={styles.admin__statCard}>
            <Users size={20} />
            <div>
              <span>Total Users</span>
              <strong>{stats.totalUsers}</strong>
            </div>
          </div>
          <div className={styles.admin__statCard}>
            <Shield size={20} />
            <div>
              <span>Admins</span>
              <strong>{stats.totalAdmins}</strong>
            </div>
          </div>
          <div className={styles.admin__statCard}>
            <MessageSquare size={20} />
            <div>
              <span>Questions / Answers</span>
              <strong>
                {stats.totalQuestions} / {stats.totalAnswers}
              </strong>
            </div>
          </div>
          <div className={styles.admin__statCard}>
            <FileText size={20} />
            <div>
              <span>PDFs / Chat Msgs</span>
              <strong>
                {stats.totalDocuments} / {stats.totalChatMessages}
              </strong>
            </div>
          </div>
        </div>
      )}

      <section className={styles.admin__panel}>
        <div className={styles.admin__panelHeader}>
          <h3>User Accounts ({users.length})</h3>
          <form onSubmit={handleSearch} className={styles.admin__searchForm}>
            <Search size={16} />
            <input
              type='text'
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder='Search name or email…'
              className={styles.admin__searchInput}
            />
            <button type='submit' className={styles.admin__searchBtn}>
              Filter
            </button>
          </form>
        </div>

        {error && <div className={styles.admin__error}>{error}</div>}

        <div className={styles.admin__tableWrap}>
          <table className={styles.admin__table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Provider</th>
                <th>Role</th>
                <th>Status</th>
                <th>Activity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.admin__empty}>
                    Loading accounts…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.admin__empty}>
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                users.map(u => {
                  const isSelf = String(u.id) === String(currentUser?.id);
                  const isBusy = busyId === u.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className={styles.admin__userCell}>
                          <img
                            src={resolveAvatarUrl(u)}
                            alt={u.firstName}
                            className={styles.admin__avatar}
                            referrerPolicy='no-referrer'
                          />
                          <div>
                            <div className={styles.admin__userName}>
                              {u.firstName} {u.lastName}{' '}
                              {isSelf && <span>(You)</span>}
                            </div>
                            <div className={styles.admin__userEmail}>
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={styles.admin__capitalize}>
                        {u.authProvider}
                      </td>
                      <td>
                        <span
                          className={`${styles.admin__badge} ${
                            u.role === 'admin'
                              ? styles['admin__badge--admin']
                              : ''
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.admin__badge} ${
                            u.isActive
                              ? styles['admin__badge--active']
                              : styles['admin__badge--suspended']
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td>
                        {u.questionCount}Q · {u.answerCount}A · {u.documentCount}
                        PDF
                      </td>
                      <td>
                        <div className={styles.admin__actions}>
                          <button
                            type='button'
                            disabled={isSelf || isBusy}
                            onClick={() => handleToggleRole(u)}
                            className={styles.admin__actionBtn}
                            title={
                              u.role === 'admin'
                                ? 'Demote to user'
                                : 'Promote to admin'
                            }
                          >
                            <Shield size={14} />
                            <span>
                              {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                            </span>
                          </button>

                          <button
                            type='button'
                            disabled={isSelf || isBusy}
                            onClick={() => handleToggleActive(u)}
                            className={styles.admin__actionBtn}
                            title={
                              u.isActive
                                ? 'Suspend account'
                                : 'Reactivate account'
                            }
                          >
                            {u.isActive ? (
                              <UserX size={14} />
                            ) : (
                              <UserCheck size={14} />
                            )}
                            <span>{u.isActive ? 'Suspend' : 'Activate'}</span>
                          </button>

                          <button
                            type='button'
                            disabled={isSelf || isBusy}
                            onClick={() => handleDeleteUser(u)}
                            className={`${styles.admin__actionBtn} ${styles['admin__actionBtn--danger']}`}
                            title='Delete account'
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
