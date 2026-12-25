import { useEffect, useMemo, useState } from 'react';
import {
  fetchAllCloudProfilesDetailed,
  fetchDailyChallenges,
  resetUserChallengeAttempt,
  updateUserPremiumStatus,
  updateUserProfileByEmailDetailed,
} from './adminService';
import { AVATARS } from '../../data/avatars';
import { maskEmail } from '../../utils/privacy';

export function useAdminUsers(user, setActionStatus) {
  const [cloudProfiles, setCloudProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingEmail, setDeletingEmail] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [userDraft, setUserDraft] = useState(null);
  const [resetChallengeId, setResetChallengeId] = useState('');
  const [availableChallenges, setAvailableChallenges] = useState([]);

  const loadProfiles = async () => {
    setLoading(true);
    const result = await fetchAllCloudProfilesDetailed();
    if (!result.ok) {
      setActionStatus?.({
        type: 'error',
        message: `Nie udało się pobrać listy użytkowników z Firestore (${result.code}: ${result.message}).`,
      });
      setCloudProfiles([]);
    } else {
      setCloudProfiles(result.users || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!user.authReady || !user.isLoggedIn || !user.isAdmin) return;
    loadProfiles();
    fetchDailyChallenges().then(items => setAvailableChallenges(items || [])).catch(() => setAvailableChallenges([]));
  }, [user.authReady, user.isLoggedIn, user.isAdmin]);

  const getAvatarImage = (profile) => {
    if (profile?.customAvatar) return profile.customAvatar;
    const avatar = AVATARS.find(a => a.id === profile?.avatarId) || AVATARS[0];
    return avatar?.image || '';
  };

  const openUserEditor = (profile) => {
    const draft = {
      email: profile.email || '',
      name: profile.name || '',
      town: profile.town || 'Legnica',
      avatarId: profile.avatarId || AVATARS[0]?.id,
      customAvatar: profile.customAvatar || null,
      hideEmail: !!profile.hideEmail,
      isPremium: !!profile.isPremium,
      stats: profile.stats || {},
      challengeAttempts: profile.challengeAttempts || {},
      onlineWins: profile.onlineWins || 0,
      onlineLosses: profile.onlineLosses || 0,
      onlineDraws: profile.onlineDraws || 0,
    };
    setEditingUser(profile);
    setUserDraft(draft);
    setResetChallengeId('');
  };

  const closeUserEditor = () => {
    setEditingUser(null);
    setUserDraft(null);
    setResetChallengeId('');
  };

  const patchActiveLocalUser = (email, fields) => {
    if (email.toLowerCase().trim() === user.email?.toLowerCase()?.trim()) {
      // Avoid a redundant client sync after the admin write has already succeeded
      user.updateProfile(fields, { syncCloud: false });
    }
  };

  const handleUserPhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file || !userDraft) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setUserDraft(prev => ({
        ...prev,
        customAvatar: reader.result,
        avatarId: 'custom',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUserProfile = async () => {
    if (!userDraft?.email && !editingUser?.docId) return;
    const fields = {
      name: userDraft.name.trim() || 'Użytkownik Spotastreet',
      town: userDraft.town.trim() || 'Legnica',
      avatarId: userDraft.avatarId,
      hideEmail: !!userDraft.hideEmail,
      isPremium: !!userDraft.isPremium,
    };

    const nextAvatar = userDraft.customAvatar || null;
    const prevAvatar = editingUser?.customAvatar || null;
    if (nextAvatar !== prevAvatar) {
      fields.customAvatar = nextAvatar;
    }

    setActionStatus({ type: 'info', message: `Zapisywanie profilu ${maskEmail(userDraft.email)}...` });
    const result = await updateUserProfileByEmailDetailed(userDraft.email, fields, editingUser?.docId || null);
    if (result.ok) {
      patchActiveLocalUser(userDraft.email, fields);
      await loadProfiles();
      closeUserEditor();
      setActionStatus({ type: 'success', message: 'Profil użytkownika został zaktualizowany.' });
    } else {
      setActionStatus({
        type: 'error',
        message: `Nie udało się zapisać zmian profilu (${result.code}: ${result.message}).`,
      });
    }
  };

  const handleResetUserChallenge = async () => {
    if (!userDraft?.email) return;
    const challengeId = resetChallengeId.trim();
    const ok = await resetUserChallengeAttempt(userDraft.email, challengeId || null, editingUser?.docId || null);
    if (ok) {
      const nextAttempts = challengeId
        ? Object.fromEntries(Object.entries(userDraft.challengeAttempts || {}).filter(([id]) => id !== challengeId))
        : {};
      setUserDraft(prev => ({ ...prev, challengeAttempts: nextAttempts }));
      patchActiveLocalUser(userDraft.email, { challengeAttempts: nextAttempts });
      await loadProfiles();
      setActionStatus({
        type: 'success',
        message: challengeId ? `Zresetowano wyzwanie ${challengeId}.` : 'Zresetowano wszystkie wyzwania użytkownika.',
      });
      setResetChallengeId('');
    } else {
      setActionStatus({ type: 'error', message: 'Nie udało się zresetować wyzwania.' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingEmail) return;
    const target = deletingEmail;
    setDeletingEmail(null);
    setActionStatus({ type: 'info', message: `Usuwanie konta ${target}...` });

    try {
      const targetUser = allUsers.find(u => u.email?.toLowerCase()?.trim() === target.toLowerCase().trim());
      await user.deleteUserAccount(target, targetUser?.docId || null);
      await loadProfiles();
      closeUserEditor();
      setActionStatus({ type: 'success', message: `Konto ${target} zostało pomyślnie usunięte.` });
    } catch (e) {
      console.error('Delete error:', e);
      setActionStatus({ type: 'error', message: `Nie udało się usunąć konta ${target}.` });
    }
  };

  const handleTogglePremium = async (email, currentPremium) => {
    setActionStatus({ type: 'info', message: `Zapisywanie statusu Premium dla ${maskEmail(email)}...` });
    try {
      const targetUser = allUsers.find(u => u.email?.toLowerCase()?.trim() === email.toLowerCase().trim());
      const success = await updateUserPremiumStatus(email, !currentPremium, targetUser?.docId || null);
      if (success) {
        setActionStatus({ type: 'success', message: `Pomyślnie zmieniono status Premium dla ${maskEmail(email)}!` });

        if (email.toLowerCase().trim() === user.email?.toLowerCase()?.trim()) {
          user.updateProfile({ isPremium: !currentPremium }, { syncCloud: false });
        }

        await loadProfiles();
      } else {
        setActionStatus({ type: 'error', message: `Błąd podczas aktualizowania statusu Premium.` });
      }
    } catch (e) {
      console.error(e);
      setActionStatus({ type: 'error', message: `Wystąpił błąd podczas zmiany statusu Premium.` });
    }
  };

  const allUsers = useMemo(() => {
    const profileMap = {};

    cloudProfiles.forEach(p => {
      if (p.email || p.name) {
        const key = (p.email || p.name).toLowerCase().trim();
        profileMap[key] = {
          docId: p.docId || null,
          email: p.email || 'Brak emaila',
          name: p.name || 'Użytkownik Spotastreet',
          town: p.town || 'Legnica',
          avatarId: p.avatarId || '3ddd-1',
          customAvatar: p.customAvatar || null,
          car: p.car,
          stats: p.stats || {},
          challengeAttempts: p.challengeAttempts || {},
          hideEmail: !!p.hideEmail,
          onlineWins: p.onlineWins || 0,
          onlineLosses: p.onlineLosses || 0,
          onlineDraws: p.onlineDraws || 0,
          createdAt: p.createdAt || null,
          updatedAt: p.updatedAt,
          source: 'Chmura',
          isPremium: !!p.isPremium
        };
      }
    });

    Object.values(user.savedProfiles || {}).forEach(p => {
      if (p.email || p.name) {
        const key = (p.email || p.name).toLowerCase().trim();
        const cloudEntry = profileMap[key];
        profileMap[key] = {
          ...(cloudEntry || {}),
          docId: cloudEntry?.docId || null,
          email: p.email || cloudEntry?.email || 'Brak emaila',
          name: p.name || cloudEntry?.name || 'Użytkownik Spotastreet',
          town: p.town || cloudEntry?.town || 'Legnica',
          avatarId: p.avatarId || cloudEntry?.avatarId || '3ddd-1',
          customAvatar: p.customAvatar || cloudEntry?.customAvatar || null,
          car: p.car || cloudEntry?.car,
          stats: p.stats || cloudEntry?.stats || {},
          challengeAttempts: p.challengeAttempts || cloudEntry?.challengeAttempts || {},
          hideEmail: cloudEntry ? !!cloudEntry.hideEmail : !!p.hideEmail,
          onlineWins: p.onlineWins || cloudEntry?.onlineWins || 0,
          onlineLosses: p.onlineLosses || cloudEntry?.onlineLosses || 0,
          onlineDraws: p.onlineDraws || cloudEntry?.onlineDraws || 0,
          createdAt: cloudEntry?.createdAt || p.createdAt || null,
          updatedAt: cloudEntry?.updatedAt || p.updatedAt || null,
          source: cloudEntry ? 'Chmura + Lokalnie' : 'Lokalnie',
          isPremium: cloudEntry ? !!cloudEntry.isPremium : !!p.isPremium
        };
      }
    });

    if (user.isLoggedIn && user.email) {
      const key = user.email.toLowerCase().trim();
      if (!profileMap[key]) {
        profileMap[key] = {
          docId: null,
          email: user.email,
          name: user.name || 'Aktywny Użytkownik',
          town: user.town || 'Legnica',
          avatarId: user.avatarId || '3ddd-1',
          customAvatar: user.customAvatar || null,
          car: user.car,
          stats: user.stats || {},
          challengeAttempts: user.challengeAttempts || {},
          hideEmail: !!user.hideEmail,
          onlineWins: user.onlineWins || 0,
          onlineLosses: user.onlineLosses || 0,
          onlineDraws: user.onlineDraws || 0,
          createdAt: user.createdAt || null,
          source: 'Sesja Aktywna',
          isPremium: !!user.isPremium
        };
      }
    }

    return Object.values(profileMap);
  }, [
    cloudProfiles,
    user.savedProfiles,
    user.isLoggedIn,
    user.email,
    user.name,
    user.town,
    user.avatarId,
    user.customAvatar,
    user.car,
    user.stats,
    user.challengeAttempts,
    user.hideEmail,
    user.onlineWins,
    user.onlineLosses,
    user.onlineDraws,
    user.isPremium,
    user.createdAt,
  ]);

  const filteredUsers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return allUsers.filter(u => {
      const email = u.email || '';
      const name = u.name || '';
      return (
        email.toLowerCase().includes(term) ||
        name.toLowerCase().includes(term)
      );
    });
  }, [allUsers, searchTerm]);

  return {
    allUsers,
    closeUserEditor,
    deletingEmail,
    editingUser,
    filteredUsers,
    getAvatarImage,
    handleDeleteConfirm,
    handleResetUserChallenge,
    handleSaveUserProfile,
    handleTogglePremium,
    handleUserPhotoChange,
    loadProfiles,
    loading,
    openUserEditor,
    resetChallengeId,
    searchTerm,
    setDeletingEmail,
    setResetChallengeId,
    setSearchTerm,
    setUserDraft,
    userDraft,
    availableChallenges,
  };
}

export default useAdminUsers;
