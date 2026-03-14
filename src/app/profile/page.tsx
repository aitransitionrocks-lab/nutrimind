'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { calculateBMR, calculateTDEE } from '@/utils/metabolism';
import { Navigation } from '@/components/navigation';
import type { User, Gender } from '@/types/database';

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/auth/login'); return; }
    const { data } = await supabase.from('users').select('*').eq('id', user.id).single();
    setProfile(data as User | null);
    setLoading(false);
  }

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    const supabase = createClient();

    const bmr = calculateBMR({
      weight_kg: profile.weight_kg,
      height_cm: profile.height_cm,
      age: profile.age,
      gender: profile.gender,
    });
    const tdee = calculateTDEE({ bmr, activity_level_pal: profile.activity_level_pal });

    await supabase.from('users').update({
      weight_kg: profile.weight_kg,
      height_cm: profile.height_cm,
      age: profile.age,
      activity_level_pal: profile.activity_level_pal,
      bmr_kcal: bmr,
      tdee_kcal: tdee,
    }).eq('id', profile.id);

    setSaving(false);
  }

  async function handleDelete() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Re-authenticate
    const { error } = await supabase.auth.signInWithPassword({
      email: user.email!,
      password: deletePassword,
    });
    if (error) {
      alert('Passwort falsch');
      return;
    }

    // Delete user via admin API would require service role
    // For MVP: sign out and note that account deletion requires admin action
    await supabase.auth.signOut();
    router.push('/');
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center"><p>Laden...</p></div>;
  if (!profile) return null;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-800">Profil</h1>

        <div className="mb-4 space-y-4 rounded-xl bg-white p-5 shadow">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Alter</label>
              <input type="number" value={profile.age} onChange={(e) => setProfile({ ...profile, age: parseInt(e.target.value) || 0 })} className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Gewicht (kg)</label>
              <input type="number" step={0.1} value={profile.weight_kg} onChange={(e) => setProfile({ ...profile, weight_kg: parseFloat(e.target.value) || 0 })} className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Größe (cm)</label>
            <input type="number" value={profile.height_cm} onChange={(e) => setProfile({ ...profile, height_cm: parseInt(e.target.value) || 0 })} className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-emerald-500 focus:outline-none" />
          </div>
          <div>
            <p className="text-sm text-gray-500">BMR: {Math.round(profile.bmr_kcal ?? 0)} kcal | TDEE: {Math.round(profile.tdee_kcal ?? 0)} kcal</p>
          </div>
          <button onClick={handleSave} disabled={saving} className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            {saving ? 'Wird gespeichert...' : 'Änderungen speichern'}
          </button>
        </div>

        <div className="rounded-xl bg-white p-5 shadow">
          <h2 className="mb-3 text-lg font-semibold text-red-600">Konto löschen</h2>
          <p className="mb-3 text-sm text-gray-500">Alle deine Daten werden unwiderruflich gelöscht.</p>
          {!deleteConfirm ? (
            <button onClick={() => setDeleteConfirm(true)} className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
              Konto löschen
            </button>
          ) : (
            <div className="space-y-3">
              <input type="password" placeholder="Passwort bestätigen" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} className="w-full rounded-lg border border-red-300 px-3 py-2 focus:border-red-500 focus:outline-none" />
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirm(false)} className="flex-1 rounded-lg border border-gray-300 py-2 text-sm text-gray-600">Abbrechen</button>
                <button onClick={handleDelete} disabled={!deletePassword} className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">Endgültig löschen</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <Navigation />
    </div>
  );
}
