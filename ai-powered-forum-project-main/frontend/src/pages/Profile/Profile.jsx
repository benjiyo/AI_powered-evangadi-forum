import { useState, useEffect, useRef } from 'react';
import { Camera, Save, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services/auth/auth.service';
import { resolveAvatarUrl } from '../../lib/utils';
import styles from './Profile.module.css';

export default function Profile() {
  const { user, updateSessionUser } = useAuth();
  const fileInputRef = useRef(null);

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [bio, setBio] = useState(user?.bio || '');

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
      setBio(user.bio || '');
    }
  }, [user]);

  const handleAvatarChange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploadingAvatar(true);

    try {
      const { user: updatedUser } = await authService.uploadAvatar(file);
      updateSessionUser(updatedUser);
      setMessage('Profile picture updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to upload profile picture.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setError('First and last names must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const { user: updatedUser } = await authService.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        bio: bio.trim(),
      });
      updateSessionUser(updatedUser);
      setMessage('Profile details saved.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.profile}>
      <section className={styles.profile__card}>
        <div className={styles.profile__header}>
          <div className={styles.profile__avatarWrap}>
            <img
              src={resolveAvatarUrl(user)}
              alt={`${user?.firstName || 'User'} avatar`}
              className={styles.profile__avatar}
              referrerPolicy='no-referrer'
            />
            <button
              type='button'
              className={styles.profile__avatarBtn}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              title='Upload new profile picture'
            >
              <Camera size={16} />
              <span>{uploadingAvatar ? 'Uploading…' : 'Change Photo'}</span>
            </button>
            <input
              ref={fileInputRef}
              type='file'
              accept='image/png,image/jpeg,image/webp,image/gif'
              onChange={handleAvatarChange}
              hidden
            />
          </div>

          <div className={styles.profile__identity}>
            <h2 className={styles.profile__name}>
              {user?.firstName} {user?.lastName}
            </h2>
            <p className={styles.profile__email}>{user?.email}</p>
            <div className={styles.profile__badges}>
              <span
                className={`${styles.profile__badge} ${
                  user?.role === 'admin' ? styles['profile__badge--admin'] : ''
                }`}
              >
                <Shield size={13} />
                {user?.role === 'admin' ? 'Administrator' : 'Member'}
              </span>
              <span className={styles.profile__badge}>
                <UserCheck size={13} />
                Signed in via {user?.authProvider || 'email'}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className={styles.profile__form}>
          <div className={styles.profile__row}>
            <div className={styles.profile__field}>
              <label htmlFor='profile-first-name' className={styles.profile__label}>
                First name
              </label>
              <input
                id='profile-first-name'
                type='text'
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className={styles.profile__input}
                required
                minLength={2}
                maxLength={50}
              />
            </div>

            <div className={styles.profile__field}>
              <label htmlFor='profile-last-name' className={styles.profile__label}>
                Last name
              </label>
              <input
                id='profile-last-name'
                type='text'
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className={styles.profile__input}
                required
                minLength={2}
                maxLength={50}
              />
            </div>
          </div>

          <div className={styles.profile__field}>
            <label htmlFor='profile-bio' className={styles.profile__label}>
              Bio
            </label>
            <textarea
              id='profile-bio'
              rows={4}
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder='Tell the community what you are studying or building…'
              className={styles.profile__textarea}
              maxLength={500}
            />
            <span className={styles.profile__hint}>{bio.length}/500 characters</span>
          </div>

          {message && <div className={styles.profile__success}>{message}</div>}
          {error && <div className={styles.profile__error}>{error}</div>}

          <div className={styles.profile__actions}>
            <button
              type='submit'
              disabled={saving}
              className={styles.profile__saveBtn}
            >
              <Save size={16} />
              <span>{saving ? 'Saving…' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
