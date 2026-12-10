import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, KeyRound, Save, User as UserIcon, X } from 'lucide-react';
import { api } from '../lib/api';
import { User, Workspace } from '../types';

interface SettingsModalProps {
  open: boolean;
  currentUser: User;
  workspace: Workspace | null;
  onClose: () => void;
  onProfileSaved: (user: User) => void;
  onNotify: (toast: { title: string; body?: string; tone: 'info' | 'success' | 'alert' }) => void;
}

const AVATAR_SWATCHES = ['#007AFF', '#34C759', '#5856D6', '#AF52DE', '#FF9500', '#FF3B30', '#00C7BE'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  currentUser,
  workspace,
  onClose,
  onProfileSaved,
  onNotify,
}) => {
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title);
  const [department, setDepartment] = useState(currentUser.department);
  const [skillsText, setSkillsText] = useState((currentUser.skills || []).join(', '));
  const [capacity, setCapacity] = useState(currentUser.capacityHoursPerWeek || 40);
  const [avatarColor, setAvatarColor] = useState(currentUser.avatarColor);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (open) {
      setName(currentUser.name);
      setTitle(currentUser.title);
      setDepartment(currentUser.department);
      setSkillsText((currentUser.skills || []).join(', '));
      setCapacity(currentUser.capacityHoursPerWeek || 40);
      setAvatarColor(currentUser.avatarColor);
      setCurrentPassword('');
      setNewPassword('');
    }
  }, [open, currentUser]);

  if (!open) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
      const res = await api.updateProfile({
        name: name.trim(),
        title: title.trim(),
        department,
        skills,
        capacityHoursPerWeek: capacity,
        avatarColor,
      });
      onProfileSaved(res.user);
      onNotify({ tone: 'success', title: 'Profile updated', body: `${res.user.name} · ${res.user.capacityHoursPerWeek}h/wk` });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Profile update failed', body: String(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 6) return;
    setSavingPassword(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      onNotify({ tone: 'success', title: 'Password changed', body: res.message });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Password change failed', body: err instanceof Error ? err.message : String(err) });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-md" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[28px] ios-glass p-6 md:p-7 shadow-2xl space-y-6"
      >
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserIcon className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <h2 className="font-display text-[19px] font-bold tracking-tight text-gradient-apple">
              Account &amp; Workspace Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {workspace && (
          <div className="p-3.5 rounded-[16px] ios-grouped flex items-center justify-between gap-2 text-[12px]">
            <div>
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{workspace.name}</span>
              <span className="ml-2 font-mono text-[11px] text-[#0071E3] dark:text-[#64D2FF]">
                {workspace.inviteCode}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#86868B]">
              {workspace.memberCount || 1} / {workspace.maxSeats} seats
            </span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="settings-name" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                Full Name
              </label>
              <input
                id="settings-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="settings-title" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                Role Title
              </label>
              <input
                id="settings-title"
                name="title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="settings-dept" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                Squad / Department
              </label>
              <select
                id="settings-dept"
                name="department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
              >
                <option value="Backend">Backend</option>
                <option value="Frontend">Frontend</option>
                <option value="Platform">Platform</option>
                <option value="DevOps">DevOps</option>
                <option value="QA">QA</option>
                <option value="Security">Security</option>
              </select>
            </div>
            <div>
              <label htmlFor="settings-cap" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                Weekly Capacity (hours)
              </label>
              <input
                id="settings-cap"
                name="capacityHoursPerWeek"
                type="number"
                min={5}
                max={80}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="settings-skills" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
              Skills (comma-separated — used by AI Ticket Architect matching)
            </label>
            <input
              id="settings-skills"
              name="skills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React 19, Node.js, Redis, OAuth2"
              className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
            />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              {AVATAR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Select avatar color ${col}`}
                  onClick={() => setAvatarColor(col)}
                  className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
                  style={{ backgroundColor: col }}
                >
                  {avatarColor === col && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="ios-btn-primary px-4 py-2 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>

        <form onSubmit={handlePasswordUpdate} className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            <KeyRound className="w-3.5 h-3.5 text-[#AF52DE]" />
            <span>Change Password (bcrypt 12 rounds)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              id="settings-curr-pass"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              aria-label="Current Password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="ios-input px-3 py-2 rounded-[12px] text-[12px]"
            />
            <input
              id="settings-new-pass"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              aria-label="New Password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="ios-input px-3 py-2 rounded-[12px] text-[12px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPassword || !currentPassword || newPassword.length < 6}
              className="px-4 py-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[12px] font-semibold cursor-pointer disabled:opacity-45"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
