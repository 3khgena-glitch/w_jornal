import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Dumbbell, Timer as TimerIcon, Calendar as CalendarIcon, Activity, Plus, Settings,
  Trash2, Edit2, Save, X, ChevronLeft, ChevronRight, Play, CheckCircle2,
  ChevronUp, ChevronDown, Search, Copy, Download
} from 'lucide-react';
import Dexie, { Table } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';

type IconProps = { size?: number; className?: string };
const Tag = ({ size = 24, className = '' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
);
const Utensils = ({ size = 24, className = '' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>
);
const Barcode = ({ size = 24, className = '' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M3 5v14"/><path d="M8 5v14"/><path d="M12 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/></svg>
);
const Camera = ({ size = 24, className = '' }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
);

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="p-5 m-4 bg-red-50 border border-red-300 rounded-2xl text-red-900 space-y-3">
          <div className="font-bold text-base">Помилка запуску додатка</div>
          <pre className="text-xs bg-white p-3 rounded-lg border border-red-200 overflow-x-auto whitespace-pre-wrap">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-3 bg-red-600 text-white rounded-xl font-bold text-sm"
          >
            Перезавантажити
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ==========================================
// 1. БАЗА ДАНИХ ТА УТИЛІТИ
// ==========================================
export interface Exercise { id: string; name: string; category: string; muscle?: string; }
export interface WorkoutItem { exerciseId: string; weight: string; band: string; reps: string; note: string; exNameSnapshot?: string; exMuscleSnapshot?: string; }
export interface Workout { id: string; name: string; muscle?: string; items: WorkoutItem[]; note: string; }
export interface Scheduled { id: string; date: string; workoutId: string; name?: string; items?: WorkoutItem[]; isCompleted: boolean; }
export interface History { id: string; date: string; workoutId?: string; workoutName: string; duration: number; items: WorkoutItem[]; note?: string; }

export interface CustomFood {
  id: string;
  name: string;
  barcode?: string;
  kcal100: number;
  protein100: number;
  fat100: number;
  carbs100: number;
}

export interface FoodLogEntry {
  id: string;
  date: string;
  name: string;
  grams?: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  source?: 'custom' | 'barcode' | 'manual';
}

export interface NutritionProfile {
  sex: 'male' | 'female';
  age: number;
  height: number;
  weight: number;
  activity: number;
  goal: 'cut' | 'maintain' | 'bulk';
  proteinPerKg: number;
  workoutBonusKcal: number;
}

export class WorkoutJournalDB extends Dexie {
  exercises!: Table<Exercise, string>;
  workouts!: Table<Workout, string>;
  scheduled!: Table<Scheduled, string>;
  history!: Table<History, string>;
  foods!: Table<CustomFood, string>;
  foodLogs!: Table<FoodLogEntry, string>;

  constructor() {
    super('WJornalDB_v7');
    this.version(1).stores({
      exercises: 'id, name, category',
      workouts: 'id, name',
      scheduled: 'id, date',
      history: 'id, date'
    });
    this.version(2).stores({
      exercises: 'id, name, category, muscle',
      workouts: 'id, name, muscle',
      scheduled: 'id, date, workoutId',
      history: 'id, date, workoutId'
    });
    this.version(3).stores({
      exercises: 'id, name, category, muscle',
      workouts: 'id, name, muscle',
      scheduled: 'id, date, workoutId',
      history: 'id, date, workoutId',
      foods: 'id, name, barcode',
      foodLogs: 'id, date'
    });
  }
}
export const db = new WorkoutJournalDB();

const DEFAULT_MUSCLE_GROUPS = ['Груди', 'Ноги', 'Спина', 'Плечі', 'Руки', 'Загальна'];
const MUSCLE_STORAGE_KEY = 'w_jornal_muscle_groups_v1';
const NUTRITION_ENABLED_KEY = 'w_jornal_nutrition_enabled_v1';
const NUTRITION_PROFILE_KEY = 'w_jornal_nutrition_profile_v1';

const DEFAULT_NUTRITION_PROFILE: NutritionProfile = {
  sex: 'male',
  age: 32,
  height: 178,
  weight: 78,
  activity: 1.375,
  goal: 'maintain',
  proteinPerKg: 1.8,
  workoutBonusKcal: 250
};

const safeGetStorage = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};

const safeSetStorage = (key: string, val: string) => {
  try { localStorage.setItem(key, val); } catch {}
};

const safeRemoveStorage = (key: string) => {
  try { localStorage.removeItem(key); } catch {}
};

const loadNutritionEnabled = (): boolean => {
  const raw = safeGetStorage(NUTRITION_ENABLED_KEY);
  return raw === null ? true : raw === 'true';
};

const saveNutritionEnabled = (enabled: boolean) => {
  safeSetStorage(NUTRITION_ENABLED_KEY, String(enabled));
};

const normalizeNutritionProfile = (rawObj: any): NutritionProfile => {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ...DEFAULT_NUTRITION_PROFILE };
  }
  const parsedActivity = Number(rawObj.activity);
  const validActivities = [1.2, 1.375, 1.55, 1.725];
  const activity = validActivities.includes(parsedActivity) ? parsedActivity : DEFAULT_NUTRITION_PROFILE.activity;

  return {
    sex: rawObj.sex === 'female' ? 'female' : 'male',
    age: Number(rawObj.age) > 0 ? Number(rawObj.age) : DEFAULT_NUTRITION_PROFILE.age,
    height: Number(rawObj.height) > 0 ? Number(rawObj.height) : DEFAULT_NUTRITION_PROFILE.height,
    weight: Number(rawObj.weight) > 0 ? Number(rawObj.weight) : DEFAULT_NUTRITION_PROFILE.weight,
    activity,
    goal: rawObj.goal === 'cut' || rawObj.goal === 'bulk' ? rawObj.goal : 'maintain',
    proteinPerKg: Number(rawObj.proteinPerKg) > 0 ? Number(rawObj.proteinPerKg) : DEFAULT_NUTRITION_PROFILE.proteinPerKg,
    workoutBonusKcal: Number(rawObj.workoutBonusKcal) >= 0 ? Number(rawObj.workoutBonusKcal) : DEFAULT_NUTRITION_PROFILE.workoutBonusKcal
  };
};

const loadNutritionProfile = (): NutritionProfile => {
  try {
    const raw = safeGetStorage(NUTRITION_PROFILE_KEY);
    if (raw) return normalizeNutritionProfile(JSON.parse(raw));
  } catch {}
  return { ...DEFAULT_NUTRITION_PROFILE };
};

const saveNutritionProfile = (profile: NutritionProfile) => {
  safeSetStorage(NUTRITION_PROFILE_KEY, JSON.stringify(profile));
};

export interface DayNutritionNorm {
  bmr: number;
  restKcal: number;
  workoutKcal: number;
  targetKcal: number;
  protein: number;
  fat: number;
  carbs: number;
  isTrainingDay: boolean;
}

export function calculateNutritionNorm(profile: NutritionProfile, isTrainingDay: boolean): DayNutritionNorm {
  const safeWeight = Math.max(25, Number(profile.weight) || 70);
  const safeHeight = Math.max(100, Number(profile.height) || 175);
  const safeAge = Math.max(10, Number(profile.age) || 30);
  const safeActivity = Number(profile.activity) || 1.375;

  const sexOffset = profile.sex === 'male' ? 5 : -161;
  const bmr = Math.round(10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + sexOffset);
  const tdee = bmr * safeActivity;

  const goalFactor = profile.goal === 'cut' ? 0.85 : profile.goal === 'bulk' ? 1.15 : 1.0;
  const restKcal = Math.max(1000, Math.round(tdee * goalFactor));
  const bonus = Math.max(0, Number(profile.workoutBonusKcal) || 0);
  const workoutKcal = restKcal + bonus;
  const targetKcal = isTrainingDay ? workoutKcal : restKcal;

  const proteinRate = Math.max(0.5, Math.min(4.0, Number(profile.proteinPerKg) || 1.8));
  const protein = Math.round(safeWeight * proteinRate);
  const fat = Math.max(20, Math.round(safeWeight * 0.9));
  const carbs = Math.max(0, Math.round((targetKcal - protein * 4 - fat * 9) / 4));

  return { bmr, restKcal, workoutKcal, targetKcal, protein, fat, carbs, isTrainingDay };
}

interface NutritionContextValue {
  nutritionEnabled: boolean;
  toggleNutritionEnabled: (val?: boolean) => void;
  nutritionProfile: NutritionProfile;
  updateNutritionProfile: (next: NutritionProfile) => void;
}

const NutritionContext = createContext<NutritionContextValue>({
  nutritionEnabled: true,
  toggleNutritionEnabled: () => {},
  nutritionProfile: DEFAULT_NUTRITION_PROFILE,
  updateNutritionProfile: () => {}
});

export const useNutrition = () => useContext(NutritionContext);

export function NutritionProvider({ children }: { children: React.ReactNode }) {
  const [nutritionEnabled, setNutritionEnabled] = useState<boolean>(loadNutritionEnabled);
  const [nutritionProfile, setNutritionProfile] = useState<NutritionProfile>(loadNutritionProfile);

  const toggleNutritionEnabled = (val?: boolean) => {
    setNutritionEnabled(prev => {
      const next = typeof val === 'boolean' ? val : !prev;
      saveNutritionEnabled(next);
      return next;
    });
  };

  const updateNutritionProfile = (next: NutritionProfile) => {
    const normalized = normalizeNutritionProfile(next);
    setNutritionProfile(normalized);
    saveNutritionProfile(normalized);
  };

  return (
    <NutritionContext.Provider value={{ nutritionEnabled, toggleNutritionEnabled, nutritionProfile, updateNutritionProfile }}>
      {children}
    </NutritionContext.Provider>
  );
}

const loadStoredMuscleGroups = (): string[] => {
  try {
    const raw = safeGetStorage(MUSCLE_STORAGE_KEY);
    if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length > 0) return p; }
  } catch {}
  return [...DEFAULT_MUSCLE_GROUPS];
};

const saveStoredMuscleGroups = (groups: string[]) => {
  const unique = Array.from(new Set(groups.map(g => String(g || '').trim()).filter(Boolean)));
  safeSetStorage(MUSCLE_STORAGE_KEY, JSON.stringify(unique));
  window.dispatchEvent(new Event('muscle-groups-updated'));
  return unique;
};

function useMuscleGroups() {
  const [groups, setGroups] = useState<string[]>(loadStoredMuscleGroups);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const workouts = useLiveQuery(() => db.workouts.toArray());

  useEffect(() => {
    const sync = () => setGroups(loadStoredMuscleGroups());
    window.addEventListener('muscle-groups-updated', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('muscle-groups-updated', sync); window.removeEventListener('storage', sync); };
  }, []);

  const allGroups = useMemo(() => {
    const set = new Set<string>(groups);
    exercises?.forEach(e => { if (e.muscle?.trim()) set.add(e.muscle.trim()); });
    workouts?.forEach(w => { if (w.muscle?.trim()) set.add(w.muscle.trim()); });
    return Array.from(set);
  }, [groups, exercises, workouts]);

  const addGroup = (name: string) => {
    const t = name.trim();
    if (!t) return;
    setGroups(saveStoredMuscleGroups([...allGroups, t]));
  };

  const renameGroup = async (oldName: string, newName: string) => {
    const t = newName.trim();
    if (!t || t === oldName) return;
    for (const ex of (await db.exercises.toArray()).filter(e => e.muscle === oldName)) await db.exercises.update(ex.id, { muscle: t });
    for (const w of (await db.workouts.toArray()).filter(w => w.muscle === oldName)) await db.workouts.update(w.id, { muscle: t });
    setGroups(saveStoredMuscleGroups(allGroups.map(g => (g === oldName ? t : g))));
  };

  const deleteGroup = async (name: string) => {
    const rem = allGroups.filter(g => g !== name);
    const fallback = rem.includes('Загальна') ? 'Загальна' : (rem[0] || 'Загальна');
    for (const ex of (await db.exercises.toArray()).filter(e => e.muscle === name)) await db.exercises.update(ex.id, { muscle: fallback });
    for (const w of (await db.workouts.toArray()).filter(w => w.muscle === name)) await db.workouts.update(w.id, { muscle: fallback });
    setGroups(saveStoredMuscleGroups(rem.length > 0 ? rem : ['Загальна']));
  };

  return { muscleGroups: allGroups, addGroup, renameGroup, deleteGroup };
}

function MuscleGroupsManagerModal({ onClose }: { onClose: () => void }) {
  const { muscleGroups, addGroup, renameGroup, deleteGroup } = useMuscleGroups();
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [editingGroupVal, setEditingGroupVal] = useState('');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end justify-center z-[130] p-2 pb-20">
      <div className="bg-white w-full max-w-md rounded-2xl p-4 shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex justify-between items-center mb-3 border-b pb-2 shrink-0">
          <h3 className="font-bold text-lg">Керування групами м'язів</h3>
          <button onClick={onClose} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button>
        </div>

        <div className="flex gap-2 mb-3 shrink-0">
          <input
            value={newGroupName}
            onChange={e => setNewGroupName(e.target.value)}
            placeholder="Нова група (напр. Прес, Кардіо)..."
            className="flex-1 p-2.5 border rounded-lg bg-gray-50 text-sm font-medium"
          />
          <button
            type="button"
            onClick={() => { if (newGroupName.trim()) { addGroup(newGroupName.trim()); setNewGroupName(''); } }}
            className="px-4 bg-blue-600 text-white rounded-lg font-bold text-sm"
          >
            Додати
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pb-2">
          {muscleGroups.map(g => (
            <div key={g} className="p-2.5 bg-gray-50 border rounded-xl flex items-center justify-between gap-2">
              {editingGroup === g ? (
                <>
                  <input
                    value={editingGroupVal}
                    onChange={e => setEditingGroupVal(e.target.value)}
                    className="flex-1 p-2 border border-blue-400 rounded-lg bg-white text-sm font-bold"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={async () => { await renameGroup(g, editingGroupVal); setEditingGroup(null); }}
                    className="p-2 bg-blue-600 text-white rounded-lg"
                  >
                    <Save size={16} />
                  </button>
                  <button type="button" onClick={() => setEditingGroup(null)} className="p-2 bg-gray-200 text-gray-600 rounded-lg"><X size={16} /></button>
                </>
              ) : (
                <>
                  <span className="font-bold text-sm text-gray-800 pl-1">{g}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setEditingGroup(g); setEditingGroupVal(g); }}
                      className="px-2.5 py-1.5 bg-white border rounded-lg text-gray-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Edit2 size={14} /> Змінити
                    </button>
                    {muscleGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => { if (window.confirm(`Видалити групу «${g}»? Усі вправи з цієї групи перейдуть у «Загальна».`)) await deleteGroup(g); }}
                        className="p-2 bg-red-50 text-red-500 rounded-lg border border-red-100"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MuscleGroupField({ value, onChange }: { value: string; onChange: (val: string) => void; }) {
  const { muscleGroups, addGroup } = useMuscleGroups();
  const [adding, setAdding] = useState(false);
  const [customVal, setCustomVal] = useState('');
  const [managerOpen, setManagerOpen] = useState(false);

  const handleConfirm = () => {
    const t = customVal.trim();
    if (t) { addGroup(t); onChange(t); }
    setCustomVal('');
    setAdding(false);
  };

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1.5">
        <label className="text-[11px] font-bold text-gray-500 uppercase">Група м'язів</label>
        {!adding && (
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setAdding(true)} className="text-xs font-bold text-blue-600 flex items-center gap-1 bg-blue-50 px-2 py-0.5 rounded">
              <Plus size={13} /> Нова
            </button>
            <button type="button" onClick={() => setManagerOpen(true)} className="text-xs font-bold text-gray-600 flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
              <Edit2 size={12} /> Редагувати
            </button>
          </div>
        )}
      </div>
      {adding ? (
        <div className="flex gap-1.5">
          <input value={customVal} onChange={e => setCustomVal(e.target.value)} placeholder="Назва (напр. Прес, Литкові)..." className="flex-1 p-2.5 border border-blue-400 rounded-lg bg-white text-sm font-medium outline-none" autoFocus />
          <button type="button" onClick={handleConfirm} className="px-3.5 bg-blue-600 text-white rounded-lg font-bold text-xs">ОК</button>
          <button type="button" onClick={() => { setAdding(false); setCustomVal(''); }} className="px-2.5 bg-gray-100 text-gray-600 rounded-lg"><X size={16} /></button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {muscleGroups.map(m => (
            <button
              key={m}
              type="button"
              onClick={() => onChange(m)}
              className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${value === m ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-gray-50 text-gray-700 border-gray-200 active:bg-gray-200'}`}
            >
              {m}
            </button>
          ))}
        </div>
      )}
      {managerOpen && <MuscleGroupsManagerModal onClose={() => setManagerOpen(false)} />}
    </div>
  );
}

const generateId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const formatDuration = (secs: number) => (!secs || secs <= 0 ? '--:--' : `${Math.floor(secs / 60)}:${Math.floor(secs % 60).toString().padStart(2, '0')}`);
const getLocalDateString = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const getMondayOfWeek = (d: Date) => { const r = new Date(d.getFullYear(), d.getMonth(), d.getDate()); r.setDate(r.getDate() - ((r.getDay() + 6) % 7)); return r; };

const initialExercises = [
  { category: 'МИНОТАВР', name: 'ГОБЛЕТ-присидання', muscle: 'Ноги' },
  { category: 'МИНОТАВР', name: 'ПРОТЯЖКА до подборіддя', muscle: 'Плечі' },
  { category: 'МИНОТАВР', name: 'МАХИ 2 руками', muscle: 'Загальна' },
  { category: 'МИНОТАВР', name: 'ТЯГА В НАКЛОНІ до поясу', muscle: 'Спина' },
  { category: 'МИНОТАВР', name: 'СТАНОВА ТЯГА з гірею', muscle: 'Спина' },
  { category: 'НОГИ', name: 'ПРИСІДАННЯ з ЕСПАНДЕРОМ', muscle: 'Ноги' },
  { category: 'ДРАБИНА з ГИРЕЮ', name: 'ВІДЖИМАННЯ', muscle: 'Груди' },
  { category: 'ТРАСТЕР', name: 'ТРАСТЕР з еспандером', muscle: 'Загальна' },
  { category: 'БРУСИ', name: 'ВІДЖИМАННЯ на брусах', muscle: 'Груди' },
  { category: 'ДЕЛЬТИ', name: 'ПРОТЯЖКА до подборіддя еспандер', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'ЖИМ ЕСПАНДЕРА над головою', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'РОЗВЕДЕННЯ ЕСПАНДЕРА В СТОРОНИ', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'ПІДНЯТТЯ ЕСПАНДЕРА з ротацією', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'РОЗВЕДЕННЯ ЕСПАНДЕРА однією рукою', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'РОЗВЕДЕННЯ ЕСПАНДЕРА перед собою', muscle: 'Плечі' },
  { category: 'ДЕЛЬТИ', name: 'ТЯГА В НАКЛОНІ на задню дельту', muscle: 'Плечі' },
  { category: 'СПИНА', name: 'ПІДТЯГУВАННЯ', muscle: 'Спина' },
  { category: 'СПИНА', name: 'ПІДТЯГУВАННЯ З ЕСПАНДЕРОМ', muscle: 'Спина' },
  { category: 'СПИНА', name: 'ТЯГА В НАКЛОНІ еспандера зворотнім хватом', muscle: 'Спина' },
  { category: 'СПИНА', name: 'ШРАГИ З ЕСПАНДЕРОМ', muscle: 'Спина' },
  { category: 'СПИНА', name: 'СТАНОВА ТЯГА з еспандером', muscle: 'Спина' }
];

const initialWorkouts = [
  { name: 'МИНОТАВР', muscle: 'Загальна', exercises: ['ГОБЛЕТ-присидання', 'ПРОТЯЖКА до подборіддя', 'МАХИ 2 руками', 'ТЯГА В НАКЛОНІ до поясу', 'СТАНОВА ТЯГА з гірею'] },
  { name: 'НОГИ', muscle: 'Ноги', exercises: ['ПРИСІДАННЯ з ЕСПАНДЕРОМ'] },
  { name: 'ДРАБИНА з ГИРЕЮ', muscle: 'Загальна', exercises: ['МАХИ 2 руками', 'ГОБЛЕТ-присидання', 'ВІДЖИМАННЯ'] },
  { name: 'ТРАСТЕР', muscle: 'Загальна', exercises: ['ТРАСТЕР з еспандером'] },
  { name: 'БРУСИ (драбина)', muscle: 'Груди', exercises: ['ВІДЖИМАННЯ на брусах'] },
  { name: 'БРУСИ (важко)', muscle: 'Груди', exercises: ['ВІДЖИМАННЯ на брусах'] },
  { name: 'ДЕЛЬТИ', muscle: 'Плечі', exercises: ['ПРОТЯЖКА до подборіддя еспандер', 'ЖИМ ЕСПАНДЕРА над головою', 'РОЗВЕДЕННЯ ЕСПАНДЕРА В СТОРОНИ', 'ПІДНЯТТЯ ЕСПАНДЕРА з ротацією', 'РОЗВЕДЕННЯ ЕСПАНДЕРА однією рукою', 'РОЗВЕДЕННЯ ЕСПАНДЕРА перед собою', 'ТЯГА В НАКЛОНІ на задню дельту'] },
  { name: 'СПИНА', muscle: 'Спина', exercises: ['ПІДТЯГУВАННЯ', 'ПІДТЯГУВАННЯ З ЕСПАНДЕРОМ', 'ТЯГА В НАКЛОНІ еспандера зворотнім хватом', 'ШРАГИ З ЕСПАНДЕРОМ', 'ПРОТЯЖКА до подборіддя', 'СТАНОВА ТЯГА з еспандером'] }
];

// ==========================================
// 2. МОДАЛКА ВИБОРУ / СТВОРЕННЯ ВПРАВИ
// ==========================================
function ExercisePickerModal({ exercises, onSelect, onClose }: { exercises?: Exercise[]; onSelect: (ex: Exercise) => void; onClose: () => void; }) {
  const { muscleGroups } = useMuscleGroups();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState(muscleGroups[0] || 'Загальна');

  const filtered = (exercises || [])
    .filter(ex => (ex.name || '').toLowerCase().includes(search.toLowerCase()) || (ex.muscle && ex.muscle.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const newEx: Exercise = { id: generateId(), name: trimmed, category: 'Користувацькі', muscle: newMuscle };
    await db.exercises.add(newEx);
    onSelect(newEx);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end z-[120] pb-20">
      <div className="bg-white w-full rounded-t-2xl p-4 h-[80vh] flex flex-col">
        <div className="flex justify-between items-center mb-3 border-b pb-2 shrink-0">
          <h3 className="font-bold text-lg">{creating ? 'Нова вправа в довідник' : 'Оберіть вправу'}</h3>
          <button onClick={onClose} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button>
        </div>
        {creating ? (
          <div className="space-y-3 pt-2 overflow-y-auto flex-1">
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Назва вправи..." className="w-full p-3 border rounded-lg bg-gray-50 font-medium" autoFocus />
            <MuscleGroupField value={newMuscle} onChange={setNewMuscle} />
            <div className="flex gap-2 pt-2">
              <button onClick={() => setCreating(false)} className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg font-bold">Назад</button>
              <button onClick={handleCreate} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold">Зберегти і додати</button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3 shrink-0 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Пошук (назва або група)..." className="w-full p-2 pl-10 border rounded-lg bg-gray-50" />
            </div>
            <button onClick={() => { setNewName(search.trim()); setCreating(true); }} className="w-full mb-3 py-2.5 bg-blue-50 text-blue-600 rounded-lg font-bold border border-dashed border-blue-300 flex items-center justify-center gap-2 shrink-0 text-sm">
              <Plus size={18} /> {search.trim() ? `Створити «${search.trim()}»` : 'Створити нову вправу'}
            </button>
            <div className="space-y-2 overflow-y-auto flex-1 pb-4">
              {filtered.map(ex => (
                <button key={ex.id} onClick={() => onSelect(ex)} className="w-full text-left p-3 bg-gray-50 border rounded-lg font-medium active:bg-gray-200 flex justify-between items-center">
                  <span className="pr-2">{ex.name}</span>
                  <span className="text-[10px] text-gray-400 uppercase font-bold shrink-0">{ex.muscle || 'Загальна'}</span>
                </button>
              ))}
              {filtered.length === 0 && <div className="text-center text-gray-400 text-sm mt-4">Нічого не знайдено</div>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 3. КОНТЕКСТ ТАЙМЕРІВ (ФОНОВА РОБОТА)
// ==========================================
const TimerContext = createContext<any>(null);
export const useTimer = () => useContext(TimerContext);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [savedWorkoutData, setSavedWorkoutData] = useState<{ plan: Scheduled; workout: Workout } | null>(null);
  const [finishItems, setFinishItems] = useState<WorkoutItem[]>([]);
  const [mode, setMode] = useState<'TABATA' | 'FREE'>(safeGetStorage('active_workout_backup') ? 'FREE' : 'TABATA');

  useEffect(() => {
    if (location.pathname === '/timer' && location.state) {
      const data = location.state as any;
      setSavedWorkoutData(data);
      setMode('FREE');
      safeSetStorage('active_workout_backup', JSON.stringify(data));
      setFinishItems((data.plan?.items || data.workout?.items || []).map((i: any) => ({ ...i })));
      navigate('/timer', { replace: true, state: null });
    } else if (!savedWorkoutData) {
      const backup = safeGetStorage('active_workout_backup');
      if (backup) {
        try {
          const parsed = JSON.parse(backup);
          setSavedWorkoutData(parsed);
          setFinishItems((parsed.plan?.items || parsed.workout?.items || []).map((i: any) => ({ ...i })));
        } catch {}
      }
    }
  }, [location.pathname, location.state, navigate]);

  const audioCtx = useRef<AudioContext | null>(null);
  const wakeLockRef = useRef<any>(null);
  const silentOscRef = useRef<any>(null);

  const [workTime, setWorkTime] = useState<number | ''>(() => Number(safeGetStorage('tabata_work')) || 20);
  const [restTime, setRestTime] = useState<number | ''>(() => Number(safeGetStorage('tabata_rest')) || 10);
  const [rounds, setRounds] = useState<number | ''>(() => Number(safeGetStorage('tabata_rounds')) || 8);
  const [isRunning, setIsRunning] = useState(false);
  const [phase, setPhase] = useState<'PREP' | 'WORK' | 'REST' | 'IDLE'>('IDLE');
  const [timeLeft, setTimeLeft] = useState(Number(workTime) || 20);
  const [currentRound, setCurrentRound] = useState(1);
  const tabataEndTime = useRef(0);
  const lastTabataBeep = useRef(0);

  const [freeTime, setFreeTime] = useState(0);
  const [freePhase, setFreePhase] = useState<'Розминка' | 'Основна' | 'Заминка' | 'Зупинено'>('Зупинено');
  const [workoutNote, setWorkoutNote] = useState('');
  const [phaseTimes, setPhaseTimes] = useState({ warmup: 0, main: 0, cooldown: 0 });
  const lastFreeTick = useRef(Date.now());

  const [freeRestTime, setFreeRestTime] = useState<number | ''>(() => Number(safeGetStorage('free_rest_time')) || 60);
  const [freeRestTimeLeft, setFreeRestTimeLeft] = useState(Number(freeRestTime) || 60);
  const [isFreeResting, setIsFreeResting] = useState(false);
  const freeRestEndTime = useRef(0);
  const lastFreeRestBeep = useRef(0);

  const [showTimeEdit, setShowTimeEdit] = useState(false);
  const [editTimes, setEditTimes] = useState({ wm: 0, ws: 0, mm: 0, ms: 0, cm: 0, cs: 0 });
  const [showFinishAddEx, setShowFinishAddEx] = useState(false);
  const activeName = savedWorkoutData?.plan?.name || savedWorkoutData?.workout?.name || '';

  useEffect(() => {
    if (typeof workTime === 'number') safeSetStorage('tabata_work', String(workTime));
    if (typeof restTime === 'number') safeSetStorage('tabata_rest', String(restTime));
    if (typeof rounds === 'number') safeSetStorage('tabata_rounds', String(rounds));
    if (typeof freeRestTime === 'number') safeSetStorage('free_rest_time', String(freeRestTime));
  }, [workTime, restTime, rounds, freeRestTime]);

  const beep = (freq: number, dur: number) => {
    if (!audioCtx.current) return;
    const osc = audioCtx.current.createOscillator();
    osc.connect(audioCtx.current.destination);
    osc.frequency.value = freq;
    osc.start();
    osc.stop(audioCtx.current.currentTime + dur);
  };
  const startSilent = () => {
    if (!audioCtx.current || silentOscRef.current) return;
    const osc = audioCtx.current.createOscillator();
    const gain = audioCtx.current.createGain();
    gain.gain.value = 0.001;
    osc.connect(gain); gain.connect(audioCtx.current.destination); osc.start();
    silentOscRef.current = osc;
  };
  const stopSilent = () => { if (silentOscRef.current) { silentOscRef.current.stop(); silentOscRef.current.disconnect(); silentOscRef.current = null; } };
  const initAudio = () => { if (!audioCtx.current) audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)(); audioCtx.current.resume(); };
  const reqWL = async () => { try { if ('wakeLock' in navigator) wakeLockRef.current = await (navigator as any).wakeLock.request('screen'); } catch {} };
  const relWL = () => { if (wakeLockRef.current) { wakeLockRef.current.release().catch(() => {}); wakeLockRef.current = null; } };

  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible' && (isRunning || freePhase !== 'Зупинено')) reqWL(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [isRunning, freePhase]);

  useEffect(() => { if (phase === 'IDLE') setTimeLeft(Number(workTime) || 20); }, [workTime, phase]);

  useEffect(() => {
    let t: number;
    const sw = Number(workTime) || 20, sr = Number(restTime) || 10, rnd = Number(rounds) || 8;
    if (isRunning) {
      t = window.setInterval(() => {
        const rem = Math.ceil((tabataEndTime.current - Date.now()) / 1000);
        if (rem <= 3 && rem > 0 && lastTabataBeep.current !== rem) { beep(800, 0.1); lastTabataBeep.current = rem; }
        if (rem <= 0) {
          lastTabataBeep.current = 0;
          if (phase === 'PREP') { setPhase('WORK'); beep(1200, 0.5); tabataEndTime.current = Date.now() + sw * 1000; }
          else if (phase === 'WORK') {
            if (currentRound >= rnd) { setIsRunning(false); setPhase('IDLE'); beep(400, 1); relWL(); stopSilent(); }
            else { setPhase('REST'); beep(1200, 0.5); tabataEndTime.current = Date.now() + sr * 1000; }
          } else if (phase === 'REST') { setPhase('WORK'); setCurrentRound(r => r + 1); beep(1200, 0.5); tabataEndTime.current = Date.now() + sw * 1000; }
        } else setTimeLeft(rem);
      }, 100);
    }
    return () => clearInterval(t);
  }, [isRunning, phase, currentRound, rounds, workTime, restTime]);

  const toggleTabata = () => {
    initAudio();
    if (!isRunning && phase === 'IDLE') { reqWL(); startSilent(); setPhase('PREP'); setCurrentRound(1); tabataEndTime.current = Date.now() + 5000; }
    else if (!isRunning) { reqWL(); startSilent(); tabataEndTime.current = Date.now() + timeLeft * 1000; }
    else { relWL(); stopSilent(); }
    setIsRunning(!isRunning);
  };
  const resetTabata = () => { setPhase('IDLE'); setIsRunning(false); relWL(); stopSilent(); };

  useEffect(() => {
    let t: number;
    if (freePhase !== 'Зупинено') {
      lastFreeTick.current = Date.now();
      t = window.setInterval(() => {
        const now = Date.now(), d = (now - lastFreeTick.current) / 1000;
        lastFreeTick.current = now;
        setFreeTime(p => p + d);
        setPhaseTimes(p => freePhase === 'Розминка' ? { ...p, warmup: p.warmup + d } : freePhase === 'Основна' ? { ...p, main: p.main + d } : { ...p, cooldown: p.cooldown + d });
      }, 1000);
    }
    return () => clearInterval(t);
  }, [freePhase]);

  useEffect(() => {
    let t: number;
    if (isFreeResting) {
      t = window.setInterval(() => {
        const rem = Math.ceil((freeRestEndTime.current - Date.now()) / 1000);
        if (rem <= 5 && rem > 0 && lastFreeRestBeep.current !== rem) { beep(800, 0.1); lastFreeRestBeep.current = rem; }
        if (rem <= 0) { beep(1200, 0.5); setIsFreeResting(false); lastFreeRestBeep.current = 0; }
        else setFreeRestTimeLeft(rem);
      }, 100);
    }
    return () => clearInterval(t);
  }, [isFreeResting]);

  const toggleFreeRest = () => {
    initAudio();
    if (!isFreeResting) { const s = Number(freeRestTime) || 60; setFreeRestTimeLeft(s); freeRestEndTime.current = Date.now() + s * 1000; setIsFreeResting(true); }
    else setIsFreeResting(false);
  };

  const startFreePhase = (np: 'Розминка' | 'Основна' | 'Заминка') => { initAudio(); reqWL(); startSilent(); setFreePhase(np); };
  const initiateStopFreeWorkout = () => {
    initAudio(); relWL(); stopSilent(); setIsFreeResting(false); setFreePhase('Зупинено');
    if (savedWorkoutData) {
      setEditTimes({
        wm: Math.floor(phaseTimes.warmup / 60), ws: Math.floor(phaseTimes.warmup % 60),
        mm: Math.floor(phaseTimes.main / 60), ms: Math.floor(phaseTimes.main % 60),
        cm: Math.floor(phaseTimes.cooldown / 60), cs: Math.floor(phaseTimes.cooldown % 60)
      });
      setShowTimeEdit(true);
    } else { setFreeTime(0); setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 }); }
  };

  const clearActiveWorkout = () => {
    if (!window.confirm('Скасувати поточне тренування?')) return;
    safeRemoveStorage('active_workout_backup');
    setSavedWorkoutData(null); setFreeTime(0); setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 }); setFreePhase('Зупинено'); navigate('/');
  };

  const updateFinishItem = (idx: number, field: keyof WorkoutItem, val: string) => {
    const n = finishItems.map(i => ({ ...i })); n[idx] = { ...n[idx], [field]: val }; setFinishItems(n);
  };

  const saveFinalFreeWorkout = async () => {
    const fw = editTimes.wm * 60 + editTimes.ws, fm = editTimes.mm * 60 + editTimes.ms, fc = editTimes.cm * 60 + editTimes.cs;
    const breakdown = `[Розминка: ${formatDuration(fw)} | Основна: ${formatDuration(fm)} | Заминка: ${formatDuration(fc)}]`;
    const allExs = await db.exercises.toArray();
    const snapItems = finishItems.map(it => { const ex = allExs.find(e => e.id === it.exerciseId); return { ...it, exNameSnapshot: ex?.name, exMuscleSnapshot: ex?.muscle }; });
    const finalNote = workoutNote.trim() ? [workoutNote.trim(), breakdown].join(String.fromCharCode(10, 10)) : breakdown;
    await db.history.add({
      id: generateId(), date: savedWorkoutData?.plan?.date || getLocalDateString(new Date()),
      workoutId: savedWorkoutData?.plan?.workoutId || savedWorkoutData?.workout?.id, workoutName: activeName,
      duration: fw + fm + fc, items: snapItems, note: finalNote
    });
    if (savedWorkoutData?.plan?.id) await db.scheduled.delete(savedWorkoutData.plan.id);
    safeRemoveStorage('active_workout_backup');
    setSavedWorkoutData(null); setFreeTime(0); setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 }); setWorkoutNote(''); setShowTimeEdit(false); navigate('/');
  };

  return (
    <TimerContext.Provider value={{
      mode, setMode, savedWorkoutData, activeName, workTime, setWorkTime, restTime, setRestTime, rounds, setRounds,
      isRunning, phase, timeLeft, currentRound, toggleTabata, resetTabata, freeTime, freePhase, phaseTimes,
      freeRestTime, setFreeRestTime, freeRestTimeLeft, isFreeResting, toggleFreeRest, startFreePhase,
      initiateStopFreeWorkout, clearActiveWorkout, showTimeEdit, setShowTimeEdit, editTimes, setEditTimes,
      finishItems, setFinishItems, updateFinishItem, workoutNote, setWorkoutNote, saveFinalFreeWorkout, showFinishAddEx, setShowFinishAddEx
    }}>{children}</TimerContext.Provider>
  );
}

// ==========================================
// 4. КАЛЕНДАР
// ==========================================
function CalendarView() {
  const navigate = useNavigate();
  const { nutritionEnabled, nutritionProfile } = useNutrition();
  const nowObj = new Date();
  const todayStr = getLocalDateString(nowObj);
  const currentRealMonth = nowObj.getMonth();
  const currentRealYear = nowObj.getFullYear();

  const [view, setView] = useState<'matrix' | 'month'>('matrix');
  const [dayOffset, setDayOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [monthStartMonday, setMonthStartMonday] = useState<Date>(() => getMondayOfWeek(new Date(currentRealYear, currentRealMonth, 1)));

  const scheduled = useLiveQuery(() => db.scheduled.toArray());
  const historyData = useLiveQuery(() => db.history.toArray());
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());

  const [planModalDate, setPlanModalDate] = useState<string | null>(null);
  const [dayDetailsDate, setDayDetailsDate] = useState<string | null>(null);
  const [activePlanAction, setActivePlanAction] = useState<Scheduled | null>(null);
  const [activeHistoryAction, setActiveHistoryAction] = useState<History | null>(null);
  const [planSetup, setPlanSetup] = useState<{ date: string; baseWorkoutId: string; editName: string; editItems: WorkoutItem[]; showAddEx: boolean; } | null>(null);
  const [planNote, setPlanNote] = useState('');

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { if (!activePlanAction) setPlanNote(''); }, [activePlanAction]);

  const visibleDays = Array.from({ length: 7 }).map((_, i) => { const d = new Date(); d.setDate(d.getDate() + dayOffset + i - 5); return d; });
  const visibleDateStrings = visibleDays.map(getLocalDateString);

  const sixWeeks: Date[][] = Array.from({ length: 6 }).map((_, w) =>
    Array.from({ length: 7 }).map((__, d) => { const dt = new Date(monthStartMonday); dt.setDate(monthStartMonday.getDate() + w * 7 + d); return dt; })
  );
  const midDate = sixWeeks[2][3];
  const primaryMonth = midDate.getMonth();
  const primaryYear = midDate.getFullYear();

  const shiftMonthWeeks = (weeksDelta: number) => setMonthStartMonday(prev => { const n = new Date(prev); n.setDate(n.getDate() + weeksDelta * 7); return n; });

  const onMatrixTouchStart = (e: React.TouchEvent) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onMatrixTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x, dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const shift = Math.min(7, Math.max(1, Math.round(Math.abs(dx) / 55)));
      setDayOffset(p => p + (dx < 0 ? shift : -shift));
    }
  };

  const onMonthTouchStart = (e: React.TouchEvent) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onMonthTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x, dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      const weeksShift = Math.min(4, Math.max(1, Math.round(Math.abs(dy) / 70)));
      shiftMonthWeeks(dy < 0 ? weeksShift : -weeksShift);
    }
  };

  const initiatePlanSetup = (date: string, w: Workout) => {
    setSelectedDate(date);
    setPlanSetup({ date, baseWorkoutId: w.id, editName: w.name, editItems: (w.items || []).map(i => ({ ...i })), showAddEx: false });
  };
  const savePlanSetup = async () => {
    if (!planSetup) return;
    await db.scheduled.add({ id: generateId(), date: planSetup.date, workoutId: planSetup.baseWorkoutId, name: planSetup.editName, items: planSetup.editItems, isCompleted: false });
    setPlanSetup(null);
  };
  const handleMarkDone = async (plan: Scheduled) => {
    const w = workouts?.find(x => x.id === plan.workoutId);
    const items = (plan.items || w?.items || []).map(it => { const ex = exercises?.find(e => e.id === it.exerciseId); return { ...it, exNameSnapshot: ex?.name, exMuscleSnapshot: ex?.muscle }; });
    await db.history.add({ id: generateId(), date: plan.date, workoutId: plan.workoutId, workoutName: plan.name || w?.name || 'Невідомо', duration: 0, items, note: planNote });
    await db.scheduled.delete(plan.id);
    setActivePlanAction(null);
  };
  const handleStart = (plan: Scheduled, workout?: Workout) => {
    const fallback: Workout = workout || { id: plan.workoutId, name: plan.name || 'Тренування', items: plan.items || [], note: '' };
    setActivePlanAction(null);
    navigate('/timer', { state: { plan, workout: fallback } });
  };
  const handleCellClickMatrix = (dStr: string, w: Workout, isPlanned: boolean, planObj?: Scheduled) => {
    setSelectedDate(dStr);
    if (isPlanned && planObj) setActivePlanAction(planObj); else initiatePlanSetup(dStr, w);
  };

  const sortedWorkouts = workouts?.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));
  const activeWorkoutsInPeriod = sortedWorkouts?.filter(w =>
    historyData?.some(h => visibleDateStrings.includes(h.date) && (h.workoutId === w.id || h.workoutName === w.name)) ||
    scheduled?.some(s => visibleDateStrings.includes(s.date) && s.workoutId === w.id)
  );

  const selectedPlans = scheduled?.filter(s => s.date === selectedDate) || [];
  const selectedHists = historyData?.filter(h => h.date === selectedDate) || [];
  const dayNorm = useMemo(
    () => calculateNutritionNorm(nutritionProfile, selectedPlans.length > 0 || selectedHists.length > 0),
    [nutritionProfile, selectedPlans.length, selectedHists.length]
  );

  const selectedDateFormatted = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const wd = new Date(y, m - 1, d).toLocaleDateString('uk-UA', { weekday: 'short' });
    return `${selectedDate === todayStr ? 'Сьогодні • ' : ''}${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')} (${wd})`;
  })();

  const primaryMonthIndex = primaryYear * 12 + primaryMonth;
  const realCurrentMonthIndex = currentRealYear * 12 + currentRealMonth;
  const monthStatusBadge =
    primaryMonthIndex === realCurrentMonthIndex
      ? { label: 'Поточний місяць', cls: 'bg-blue-600 text-white' }
      : primaryMonthIndex < realCurrentMonthIndex
      ? { label: 'Минулий місяць', cls: 'bg-slate-600 text-white' }
      : { label: 'Майбутній місяць', cls: 'bg-sky-600 text-white' };

  return (
    <div className="p-1.5 pb-24">
      <div className="flex justify-between items-center mb-3 px-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded">v4.2</span>
          <div className="flex bg-gray-200 rounded-lg p-0.5">
            <button className={`px-3 py-1 rounded-md text-xs font-bold ${view === 'matrix' ? 'bg-white shadow' : ''}`} onClick={() => setView('matrix')}>Таблиця</button>
            <button className={`px-3 py-1 rounded-md text-xs font-bold ${view === 'month' ? 'bg-white shadow' : ''}`} onClick={() => setView('month')}>Місяць</button>
          </div>
        </div>
        <button
          onClick={() => { const n = new Date(); setDayOffset(0); setSelectedDate(getLocalDateString(n)); setMonthStartMonday(getMondayOfWeek(new Date(n.getFullYear(), n.getMonth(), 1))); }}
          className="text-blue-600 font-bold text-xs bg-blue-50 px-3 py-1.5 rounded-lg"
        >Сьогодні</button>
      </div>

      {view === 'month' && (
        <div className="bg-white rounded-xl shadow-sm p-2.5 mx-0.5 touch-none border border-gray-200" onTouchStart={onMonthTouchStart} onTouchEnd={onMonthTouchEnd}>
          <div className="flex items-center gap-1.5 mb-2">
            <select value={primaryMonth} onChange={e => setMonthStartMonday(getMondayOfWeek(new Date(primaryYear, Number(e.target.value), 1)))} className="p-2 border border-gray-300 rounded-lg font-bold bg-gray-50 flex-1 text-sm capitalize">
              {Array.from({ length: 12 }).map((_, i) => <option key={i} value={i}>{new Date(2000, i).toLocaleDateString('uk-UA', { month: 'long' })}</option>)}
            </select>
            <select value={primaryYear} onChange={e => setMonthStartMonday(getMondayOfWeek(new Date(Number(e.target.value), primaryMonth, 1)))} className="p-2 border border-gray-300 rounded-lg font-bold bg-gray-50 w-20 text-sm">
              {[2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <div className="flex flex-col gap-0.5">
              <button onClick={() => shiftMonthWeeks(-1)} className="px-2 py-0.5 bg-gray-100 rounded text-gray-700"><ChevronUp size={14} /></button>
              <button onClick={() => shiftMonthWeeks(1)} className="px-2 py-0.5 bg-gray-100 rounded text-gray-700"><ChevronDown size={14} /></button>
            </div>
          </div>

          <div className="flex items-center justify-between mb-2 px-0.5">
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${monthStatusBadge.cls}`}>
              {monthStatusBadge.label}
            </span>
            <div className="flex items-center gap-2 text-[9px] font-bold text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-slate-300 border border-slate-500 inline-block" /> Попередній</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-200 border border-emerald-600 inline-block" /> Обраний</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-sky-200 border border-sky-600 inline-block" /> Прийдешній</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] mb-1.5 text-gray-600 font-bold border-b pb-1">
            <div>Пн</div><div>Вт</div><div>Ср</div><div>Чт</div><div>Пт</div><div>Сб</div><div>Нд</div>
          </div>

          <div className="space-y-1.5">
            {sixWeeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 gap-1">
                {week.map(day => {
                  const dStr = getLocalDateString(day);
                  const plans = scheduled?.filter(s => s.date === dStr) || [];
                  const hists = historyData?.filter(h => h.date === dStr) || [];
                  const cellMonthIndex = day.getFullYear() * 12 + day.getMonth();
                  const isPrevMonth = cellMonthIndex < primaryMonthIndex;
                  const isNextMonth = cellMonthIndex > primaryMonthIndex;
                  const isFirst = day.getDate() === 1;
                  const isToday = dStr === todayStr;

                  let bgClass = 'bg-white border-gray-300 shadow-[0_1px_2px_rgba(0,0,0,0.04)]';
                  let textClass = 'text-gray-900';
                  let topBorderClass = '';

                  if (isPrevMonth) {
                    bgClass = 'bg-slate-200 border-slate-400';
                    textClass = 'text-slate-600';
                  } else if (isNextMonth) {
                    bgClass = 'bg-sky-50 border-sky-300';
                    textClass = 'text-sky-950';
                    if (day.getDate() <= 7) topBorderClass = 'border-t-[3px] border-t-sky-600';
                  } else if (isFirst) {
                    topBorderClass = 'border-t-[3px] border-t-emerald-600';
                  }

                  let content = null;
                  if (hists.length > 0) {
                    const wObj = workouts?.find(w => w.id === hists[0].workoutId || w.name === hists[0].workoutName);
                    if (isPrevMonth) {
                      bgClass = 'bg-slate-200 border-slate-400';
                      textClass = 'text-slate-700 font-bold';
                    } else if (isNextMonth) {
                      bgClass = 'bg-sky-100 border-sky-500 shadow-sm';
                      textClass = 'text-sky-950 font-bold';
                    } else {
                      bgClass = 'bg-emerald-200/80 border-emerald-500 shadow-sm';
                      textClass = 'text-emerald-950 font-bold';
                    }
                    content = (
                      <div className="flex flex-col items-center mt-1 leading-tight">
                        <span className="text-[9px] font-extrabold truncate max-w-[44px]">{wObj?.muscle || 'Загальна'}</span>
                        <span className="text-[9px] font-mono font-bold mt-0.5">{formatDuration(hists[0].duration)}</span>
                      </div>
                    );
                  } else if (plans.length > 0) {
                    const wObj = workouts?.find(w => w.id === plans[0].workoutId);
                    const pName = plans[0].name || wObj?.name || '?';
                    bgClass = isNextMonth ? 'bg-indigo-100 border-indigo-500 shadow-sm' : 'bg-blue-100 border-blue-500 shadow-sm';
                    textClass = 'text-blue-950 font-bold';
                    content = (
                      <div className="flex flex-col items-center mt-1 leading-tight">
                        <span className="text-sm text-blue-700 font-black leading-none">{pName.charAt(0).toUpperCase()}</span>
                        <span className="text-[8px] font-mono font-bold text-blue-600">план</span>
                      </div>
                    );
                  }

                  const monthShort = day.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '');

                  return (
                    <div
                      key={dStr}
                      onClick={() => setDayDetailsDate(dStr)}
                      className={`min-h-[70px] flex flex-col items-center pt-1 pb-1 rounded-lg text-xs cursor-pointer border ${bgClass} ${textClass} ${topBorderClass} ${isToday ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
                    >
                      {isFirst ? (
                        <span className={`text-[9px] leading-none font-black uppercase px-1.5 py-0.5 rounded ${isNextMonth ? 'bg-sky-600 text-white' : 'bg-emerald-700 text-white'}`}>
                          1 {monthShort}
                        </span>
                      ) : (
                        <span className={`text-[11px] leading-none font-extrabold ${isToday ? 'bg-blue-600 text-white px-1.5 py-0.5 rounded-full' : ''}`}>
                          {day.getDate()}
                        </span>
                      )}
                      {content}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'matrix' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto relative touch-pan-y" onTouchStart={onMatrixTouchStart} onTouchEnd={onMatrixTouchEnd}>
            <table className="w-full text-left border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-white z-10 p-1 border-b border-r w-[82px]">
                    <div className="flex justify-between items-center bg-gray-100 rounded p-0.5">
                      <button onClick={() => setDayOffset(d => d - 1)} className="p-1 bg-white rounded shadow-sm text-gray-600"><ChevronLeft size={14} /></button>
                      <button onClick={() => setDayOffset(d => d + 1)} className="p-1 bg-white rounded shadow-sm text-gray-600"><ChevronRight size={14} /></button>
                    </div>
                  </th>
                  {visibleDays.map(day => {
                    const dStr = getLocalDateString(day), isToday = dStr === todayStr, isSelected = dStr === selectedDate;
                    return (
                      <th key={dStr} onClick={() => setSelectedDate(dStr)} className={`py-1.5 px-0.5 border-b text-center cursor-pointer ${isSelected ? 'bg-blue-100/80 border-b-2 border-b-blue-600' : isToday ? 'bg-blue-50/60' : ''}`}>
                        <div className={`text-[9px] uppercase leading-none ${isSelected || isToday ? 'text-blue-600 font-bold' : 'text-gray-400'}`}>{day.toLocaleDateString('uk-UA', { weekday: 'short' })}</div>
                        <div className={`text-[11px] font-bold leading-tight mt-0.5 ${isSelected || isToday ? 'text-blue-800' : 'text-gray-800'}`}>{day.getDate()}.{(day.getMonth() + 1).toString().padStart(2, '0')}</div>
                        <button onClick={e => { e.stopPropagation(); setSelectedDate(dStr); setPlanModalDate(dStr); }} className="mt-1 w-5 h-5 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200/60"><Plus size={12} /></button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {activeWorkoutsInPeriod && activeWorkoutsInPeriod.length > 0 ? activeWorkoutsInPeriod.map(w => (
                  <tr key={w.id} className="hover:bg-gray-50">
                    <td className="sticky left-0 bg-white z-10 px-1.5 py-2 border-b border-r w-[82px]" style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                      <div className="text-[8px] font-bold text-gray-400 uppercase leading-none mb-1">{w.muscle || 'Загальна'}</div>
                      <div className="text-[11px] font-bold text-gray-800 leading-tight">{w.name}</div>
                    </td>
                    {visibleDays.map(day => {
                      const dStr = getLocalDateString(day), isSelected = dStr === selectedDate;
                      const hist = historyData?.find(h => h.date === dStr && (h.workoutId === w.id || h.workoutName === w.name));
                      const plan = scheduled?.find(s => s.date === dStr && s.workoutId === w.id);
                      const letter = (plan?.name || w.name || '?').charAt(0).toUpperCase();
                      return (
                        <td key={dStr} className={`p-0.5 border-b text-center align-middle border-l border-gray-100 ${isSelected && !hist ? 'bg-blue-50/40' : ''}`}>
                          {hist ? (
                            <div onClick={() => { setSelectedDate(dStr); setActiveHistoryAction(hist); }} className="bg-green-100 text-green-800 rounded-md flex flex-col items-center justify-center cursor-pointer w-full h-16 border border-green-200">
                              <span className="text-base font-black leading-none">{letter}</span>
                              <span className="text-[10px] mt-1 font-mono leading-none font-bold">{formatDuration(hist.duration)}</span>
                            </div>
                          ) : plan ? (
                            <button onClick={() => handleCellClickMatrix(dStr, w, true, plan)} className="bg-blue-500 text-white rounded-md w-full h-16 shadow-sm flex flex-col items-center justify-center">
                              <span className="text-base font-black leading-none">{letter}</span>
                              <span className="text-[10px] mt-1 font-mono text-blue-100 leading-none">план</span>
                            </button>
                          ) : (
                            <div onClick={() => handleCellClickMatrix(dStr, w, false)} className="h-16 w-full rounded flex items-center justify-center text-gray-300 cursor-pointer"><Plus size={14} /></div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )) : (
                  <tr><td colSpan={8} className="p-6 text-center text-xs text-gray-400">У цьому періоді немає тренувань. Натисніть <b>+</b> під датою або свайпніть вліво/вправо.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3.5">
            <div className="flex justify-between items-center mb-2.5 pb-2 border-b border-gray-100">
              <span className="text-xs font-bold uppercase text-gray-500">{selectedDateFormatted}</span>
              <button onClick={() => setPlanModalDate(selectedDate)} className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1"><Plus size={14} /> План</button>
            </div>

            {nutritionEnabled && (
              <div className="mb-3 px-2.5 py-2 rounded-lg bg-amber-50/90 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-700 block">
                    КБЖУ ({dayNorm.isTrainingDay ? 'День тренування' : 'День відпочинку'})
                  </span>
                  <span className="font-mono font-bold text-gray-900">
                    {dayNorm.targetKcal} ккал • Б {dayNorm.protein} / Ж {dayNorm.fat} / В {dayNorm.carbs}
                  </span>
                </div>
                <button
                  onClick={() => navigate('/nutrition', { state: { date: selectedDate } })}
                  className="text-[11px] font-bold text-amber-800 bg-white px-2 py-1 rounded border border-amber-300 shrink-0"
                >
                  Журнал
                </button>
              </div>
            )}

            {selectedPlans.length === 0 && selectedHists.length === 0 && (
              <div className="py-3 text-center">
                <div className="text-xs text-gray-400 mb-2">На цей день тренувань не заплановано</div>
                <button onClick={() => setPlanModalDate(selectedDate)} className="w-full py-2.5 bg-blue-50 text-blue-600 rounded-xl font-bold text-xs border border-dashed border-blue-300">+ Запланувати тренування</button>
              </div>
            )}

            <div className="space-y-3">
              {selectedPlans.map(plan => {
                const wObj = workouts?.find(w => w.id === plan.workoutId);
                const pItems = plan.items || wObj?.items || [];
                return (
                  <div key={plan.id} className="bg-blue-50/60 border border-blue-200 rounded-xl p-3">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-blue-500">{wObj?.muscle || 'Загальна'} • ПЛАН</span>
                        <h4 className="font-bold text-base text-gray-900">{plan.name || wObj?.name || 'Тренування'}</h4>
                      </div>
                      <button onClick={() => setActivePlanAction(plan)} className="text-gray-400 bg-white p-1.5 rounded-lg border"><Edit2 size={15} /></button>
                    </div>
                    {pItems.length > 0 && (
                      <div className="bg-white rounded-lg p-2.5 border border-blue-100 space-y-1.5 mb-3">
                        {pItems.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-xs border-b border-gray-50 pb-1 last:border-0 last:pb-0">
                            <span className="font-medium text-gray-800 pr-2">{it.exNameSnapshot || exercises?.find(e => e.id === it.exerciseId)?.name || 'Вправа'}</span>
                            <span className="font-mono text-gray-500 shrink-0">{[it.weight, it.band, it.reps].filter(Boolean).join(' | ') || '-'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button onClick={() => handleStart(plan, wObj)} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm">
                      <Play size={18} /> Почати тренування
                    </button>
                  </div>
                );
              })}

              {selectedHists.map(hist => {
                const wObj = workouts?.find(w => w.id === hist.workoutId || w.name === hist.workoutName);
                return (
                  <div key={hist.id} className="bg-green-50/70 border border-green-200 rounded-xl p-3">
                    <div className="flex justify-between items-center mb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-green-600">{wObj?.muscle || 'Загальна'} • ВИКОНАНО</span>
                        <h4 className="font-bold text-base text-green-900">✓ {hist.workoutName}</h4>
                      </div>
                      <span className="text-sm font-mono font-bold bg-green-100 text-green-800 px-2.5 py-1 rounded-lg border border-green-200">{formatDuration(hist.duration)}</span>
                    </div>
                    {hist.items && hist.items.length > 0 && (
                      <div className="bg-white rounded-lg p-2.5 border border-green-100 space-y-1.5">
                        {hist.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-xs border-b border-gray-50 pb-1 last:border-0 last:pb-0">
                            <span className="font-medium text-gray-800 pr-2">{it.exNameSnapshot || exercises?.find(e => e.id === it.exerciseId)?.name || 'Вправа'}</span>
                            <span className="font-mono text-gray-500 shrink-0">{[it.weight, it.band, it.reps].filter(Boolean).join(' | ') || '-'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {hist.note && <div className="mt-2 text-xs text-gray-600 bg-white/80 p-2 rounded-lg border border-green-100 whitespace-pre-wrap">{hist.note}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {planSetup && (
        <div className="fixed inset-0 bg-black/60 flex items-end justify-center z-[110] p-2 pb-16">
          <div className="bg-white w-full max-w-md rounded-2xl p-4 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex justify-between items-center mb-3 border-b pb-2"><h3 className="font-bold text-lg">План на {planSetup.date}</h3><button onClick={() => setPlanSetup(null)} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button></div>
            <input value={planSetup.editName} onChange={e => setPlanSetup({ ...planSetup, editName: e.target.value })} placeholder="Назва плану" className="w-full p-2.5 border rounded-lg mb-3 font-bold bg-gray-50" />
            <div className="flex-1 overflow-y-auto space-y-2.5 mb-3">
              {planSetup.editItems.map((item, idx) => (
                <div key={idx} className="p-3 bg-white border rounded-xl shadow-sm">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-sm text-blue-800">{exercises?.find(e => e.id === item.exerciseId)?.name || 'Вправа'}</span>
                    <button onClick={() => { const n = [...planSetup.editItems]; n.splice(idx, 1); setPlanSetup({ ...planSetup, editItems: n }); }} className="text-red-400"><Trash2 size={16} /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input type="text" placeholder="Вага" value={item.weight} onChange={e => { const n = [...planSetup.editItems]; n[idx] = { ...n[idx], weight: e.target.value }; setPlanSetup({ ...planSetup, editItems: n }); }} className="p-2 border rounded text-xs bg-gray-50" />
                    <input type="text" placeholder="Еспандер" value={item.band} onChange={e => { const n = [...planSetup.editItems]; n[idx] = { ...n[idx], band: e.target.value }; setPlanSetup({ ...planSetup, editItems: n }); }} className="p-2 border rounded text-xs bg-gray-50" />
                    <input type="text" inputMode="text" placeholder="5x8" value={item.reps} onChange={e => { const n = [...planSetup.editItems]; n[idx] = { ...n[idx], reps: e.target.value }; setPlanSetup({ ...planSetup, editItems: n }); }} className="p-2 border rounded text-xs bg-gray-50" />
                  </div>
                </div>
              ))}
              <button onClick={() => setPlanSetup({ ...planSetup, showAddEx: true })} className="w-full py-3 bg-blue-50 text-blue-600 rounded-lg font-bold border border-dashed border-blue-300 flex justify-center items-center gap-2"><Plus size={18} /> Додати вправу</button>
            </div>
            <div className="flex gap-3 shrink-0">
              <button onClick={() => setPlanSetup(null)} className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg font-bold">Скасувати</button>
              <button onClick={savePlanSetup} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold flex justify-center items-center gap-2"><Save size={18} /> Зберегти</button>
            </div>
          </div>
          {planSetup.showAddEx && <ExercisePickerModal exercises={exercises} onClose={() => setPlanSetup({ ...planSetup, showAddEx: false })} onSelect={ex => setPlanSetup({ ...planSetup, editItems: [...planSetup.editItems, { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }], showAddEx: false })} />}
        </div>
      )}

      {dayDetailsDate && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 border-b pb-2"><h3 className="font-bold text-lg">Деталі за {dayDetailsDate}</h3><button onClick={() => setDayDetailsDate(null)} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button></div>
            {historyData?.filter(h => h.date === dayDetailsDate).map(h => (
              <div key={h.id} className="mb-3 p-3.5 bg-green-50 border border-green-200 rounded-xl">
                <div className="flex justify-between items-center mb-1"><span className="font-bold text-green-800">✓ {h.workoutName}</span><span className="text-xs font-mono bg-green-100 text-green-800 px-2 py-1 rounded">{formatDuration(h.duration)}</span></div>
                {h.note && <div className="text-xs text-gray-700 bg-white p-2 rounded border whitespace-pre-wrap mb-2">{h.note}</div>}
                <button onClick={() => { if (window.confirm('Видалити запис з історії?')) db.history.delete(h.id); }} className="w-full bg-red-100 text-red-600 p-2 rounded-lg font-bold text-xs flex justify-center items-center gap-1"><Trash2 size={14} /> Видалити запис</button>
              </div>
            ))}
            {scheduled?.filter(s => s.date === dayDetailsDate).map(p => {
              const w = workouts?.find(x => x.id === p.workoutId);
              return (
                <div key={p.id} className="mb-3 p-3.5 bg-gray-50 border rounded-xl">
                  <div className="font-bold text-gray-800 mb-2">ПЛАН: {p.name || w?.name || 'Видалене'}</div>
                  <div className="flex gap-2">
                    <button onClick={() => { setDayDetailsDate(null); handleStart(p, w); }} className="flex-1 bg-blue-500 text-white p-2.5 rounded-lg font-bold text-xs flex justify-center items-center gap-1"><Play size={15} /> СТАРТ</button>
                    <button onClick={() => { setDayDetailsDate(null); setActivePlanAction(p); }} className="flex-1 bg-gray-200 text-gray-800 p-2.5 rounded-lg font-bold text-xs flex justify-center items-center gap-1"><CheckCircle2 size={15} /> ВІДМІТИТИ</button>
                    <button onClick={() => { if (window.confirm('Видалити план?')) db.scheduled.delete(p.id); }} className="bg-red-50 text-red-500 p-2.5 rounded-lg"><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            })}
            <button onClick={() => { setPlanModalDate(dayDetailsDate); setDayDetailsDate(null); }} className="w-full mt-2 p-3 bg-blue-50 text-blue-600 rounded-lg font-bold border border-dashed border-blue-300">+ Додати план на цей день</button>
          </div>
        </div>
      )}

      {activePlanAction && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4">
            <div className="flex justify-between items-center mb-4 border-b pb-2"><h3 className="font-bold text-lg">Дія з планом</h3><button onClick={() => setActivePlanAction(null)} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button></div>
            <div className="space-y-3">
              <button onClick={() => { const w = workouts?.find(x => x.id === activePlanAction.workoutId); handleStart(activePlanAction, w); }} className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold flex items-center justify-center gap-2"><Play size={20} /> Почати (Фактичний час)</button>
              <div className="bg-gray-50 p-3 rounded-xl border">
                <textarea value={planNote} onChange={e => setPlanNote(e.target.value)} placeholder="Примітка..." className="w-full p-2.5 border rounded-lg mb-2 bg-white text-sm min-h-[60px]" />
                <button onClick={() => handleMarkDone(activePlanAction)} className="w-full bg-gray-200 text-gray-800 p-3 rounded-lg font-bold flex items-center justify-center gap-2"><CheckCircle2 size={18} /> Відмітити ВИКОНАНО</button>
              </div>
              <button onClick={async () => { if (window.confirm('Видалити план?')) { await db.scheduled.delete(activePlanAction.id); setActivePlanAction(null); } }} className="w-full bg-red-50 text-red-600 p-3 rounded-xl font-bold flex items-center justify-center gap-2"><Trash2 size={18} /> Видалити план</button>
            </div>
          </div>
        </div>
      )}

      {activeHistoryAction && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3 border-b pb-2"><h3 className="font-bold text-lg text-green-800 flex items-center gap-2"><CheckCircle2 /> {activeHistoryAction.workoutName}</h3><button onClick={() => setActiveHistoryAction(null)} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button></div>
            <div className="text-2xl font-mono text-gray-800 mb-3">{formatDuration(activeHistoryAction.duration)}</div>
            {activeHistoryAction.items && activeHistoryAction.items.length > 0 && (
              <div className="mb-3 bg-gray-50 p-3 rounded-xl border space-y-1">
                {activeHistoryAction.items.map((it, idx) => (
                  <div key={idx} className="text-xs flex justify-between border-b border-gray-200/60 pb-1 last:border-0">
                    <span className="font-medium pr-2">{it.exNameSnapshot || exercises?.find(e => e.id === it.exerciseId)?.name || 'Вправа'}</span>
                    <span className="font-mono text-gray-600 shrink-0">{[it.weight, it.band, it.reps].filter(Boolean).join(' | ') || '-'}</span>
                  </div>
                ))}
              </div>
            )}
            {activeHistoryAction.note && <div className="mb-4 bg-gray-50 p-3 rounded-xl border text-sm whitespace-pre-wrap">{activeHistoryAction.note}</div>}
            <button onClick={() => { if (window.confirm('Видалити запис з історії?')) { db.history.delete(activeHistoryAction.id); setActiveHistoryAction(null); } }} className="w-full bg-red-100 text-red-600 p-3 rounded-xl font-bold flex items-center justify-center gap-2"><Trash2 size={18} /> Видалити з історії</button>
          </div>
        </div>
      )}

      {planModalDate && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[70vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3"><h3 className="font-bold text-lg">План на {planModalDate}</h3><button onClick={() => setPlanModalDate(null)} className="text-red-500 bg-red-50 rounded-full p-1"><X size={20} /></button></div>
            <div className="space-y-2">
              {sortedWorkouts?.map(w => (
                <button key={w.id} onClick={() => { const d = planModalDate; setPlanModalDate(null); initiatePlanSetup(d, w); }} className="w-full text-left p-3.5 bg-gray-50 rounded-xl font-bold border flex justify-between items-center">
                  <span>{w.name}</span><span className="text-[10px] text-gray-400 uppercase">{w.muscle || 'Загальна'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 5. ШАБЛОНИ ТРЕНУВАНЬ
// ==========================================
function Workouts() {
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState('Загальна');
  const [items, setItems] = useState<WorkoutItem[]>([]);
  const [showAddEx, setShowAddEx] = useState(false);
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);

  const startEdit = (w: Workout | null) => {
    if (w) { setEditingId(w.id); setName(w.name); setMuscle(w.muscle || 'Загальна'); setItems((w.items || []).map(i => ({ ...i }))); }
    else { setEditingId('new'); setName(''); setMuscle('Загальна'); setItems([]); }
  };
  const saveWorkout = async () => {
    if (!name.trim()) return;
    if (editingId === 'new') await db.workouts.add({ id: generateId(), name, muscle, items, note: '' });
    else if (editingId) await db.workouts.update(editingId, { name, muscle, items });
    setEditingId(null);
  };
  const updateItem = (idx: number, f: keyof WorkoutItem, v: string) => { const n = items.map(i => ({ ...i })); n[idx] = { ...n[idx], [f]: v }; setItems(n); };
  const moveItem = (idx: number, dir: -1 | 1) => { const t = idx + dir; if (t < 0 || t >= items.length) return; const n = [...items]; [n[idx], n[t]] = [n[t], n[idx]]; setItems(n); };

  if (editingId) {
    return (
      <div className="p-4 pb-24">
        <div className="flex justify-between items-center mb-4">
          <button onClick={() => setEditingId(null)} className="text-gray-500 font-bold">Скасувати</button>
          <button onClick={saveWorkout} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2"><Save size={20} /> Зберегти</button>
        </div>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Назва тренування" className="w-full p-3 border rounded-lg mb-3 font-bold text-lg bg-white" />
        <MuscleGroupField value={muscle} onChange={setMuscle} />
        <div className="space-y-3 mb-4">
          {items.map((item, idx) => (
            <div key={idx} className="bg-white p-3 rounded-lg border">
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-blue-800 text-sm">{exercises?.find(e => e.id === item.exerciseId)?.name || 'Вправа'}</span>
                <div className="flex gap-1">
                  <button onClick={() => moveItem(idx, -1)} disabled={idx === 0} className="p-1 bg-gray-100 rounded disabled:opacity-20"><ChevronUp size={16} /></button>
                  <button onClick={() => moveItem(idx, 1)} disabled={idx === items.length - 1} className="p-1 bg-gray-100 rounded disabled:opacity-20"><ChevronDown size={16} /></button>
                  <button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-red-500 bg-red-50 p-1 rounded ml-1"><Trash2 size={16} /></button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="text" placeholder="Вага" value={item.weight} onChange={e => updateItem(idx, 'weight', e.target.value)} className="p-2 border rounded text-xs bg-gray-50" />
                <input type="text" placeholder="Еспандер" value={item.band} onChange={e => updateItem(idx, 'band', e.target.value)} className="p-2 border rounded text-xs bg-gray-50" />
                <input type="text" inputMode="text" placeholder="5x8" value={item.reps} onChange={e => updateItem(idx, 'reps', e.target.value)} className="p-2 border rounded text-xs bg-gray-50" />
              </div>
            </div>
          ))}
        </div>
        <button onClick={() => setShowAddEx(true)} className="w-full bg-blue-50 text-blue-600 py-3 rounded-lg font-bold border border-dashed border-blue-300 flex justify-center items-center gap-2"><Plus size={20} /> Додати вправу</button>
        {showAddEx && <ExercisePickerModal exercises={exercises} onClose={() => setShowAddEx(false)} onSelect={ex => { setItems([...items, { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }]); setShowAddEx(false); }} />}
      </div>
    );
  }

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-2xl font-bold">Шаблони тренувань</h2>
        <div className="flex gap-2">
          <button onClick={() => setGroupsModalOpen(true)} className="bg-gray-100 text-gray-700 px-3 py-2 rounded-lg font-bold text-xs flex items-center gap-1 border border-gray-200">
            <Tag size={15} /> Групи
          </button>
          <button onClick={() => startEdit(null)} className="bg-blue-600 text-white p-2 rounded-lg"><Plus /></button>
        </div>
      </div>
      <div className="space-y-3">
        {workouts?.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA')).map(w => (
          <div key={w.id} className="bg-white p-4 rounded-xl shadow-sm border">
            <div className="flex justify-between items-start mb-2">
              <div><div className="text-[10px] font-bold text-gray-400 uppercase">{w.muscle || 'Загальна'}</div><h3 className="font-bold text-lg text-blue-800">{w.name}</h3></div>
              <div className="flex gap-3">
                <button onClick={() => startEdit(w)} className="text-gray-400 p-1"><Edit2 size={18} /></button>
                <button onClick={() => { if (window.confirm(`Видалити шаблон «${w.name}»?`)) db.workouts.delete(w.id); }} className="text-red-400 bg-red-50 p-1 rounded"><Trash2 size={18} /></button>
              </div>
            </div>
            <div className="text-sm text-gray-600 space-y-1">
              {w.items?.map((it, i) => (
                <div key={i} className="flex justify-between border-b border-gray-50 pb-1">
                  <span>{exercises?.find(e => e.id === it.exerciseId)?.name || 'Видалена'}</span>
                  <span className="text-xs text-gray-400 font-mono">[{it.weight || '-'} | {it.reps || '-'}]</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {groupsModalOpen && <MuscleGroupsManagerModal onClose={() => setGroupsModalOpen(false)} />}
    </div>
  );
}

// ==========================================
// 6. ДОВІДНИК ВПРАВ
// ==========================================
function Exercises() {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const { muscleGroups } = useMuscleGroups();

  const [search, setSearch] = useState('');
  const [selectedMuscleFilter, setSelectedMuscleFilter] = useState<string>('Усі');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formMuscle, setFormMuscle] = useState('Загальна');
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);

  const openForm = (ex?: Exercise) => {
    if (ex) { setEditId(ex.id); setFormName(ex.name); setFormMuscle(ex.muscle || 'Загальна'); }
    else { setEditId(null); setFormName(''); setFormMuscle(selectedMuscleFilter !== 'Усі' ? selectedMuscleFilter : (muscleGroups[0] || 'Загальна')); }
    setModalOpen(true);
  };
  const saveEx = async () => {
    if (!formName.trim()) return;
    if (editId) await db.exercises.update(editId, { name: formName, muscle: formMuscle });
    else await db.exercises.add({ id: generateId(), name: formName, category: 'Користувацькі', muscle: formMuscle });
    setModalOpen(false);
  };

  const filtered = (exercises || [])
    .filter(ex => {
      const matchesFilter = selectedMuscleFilter === 'Усі' || (ex.muscle || 'Загальна') === selectedMuscleFilter;
      const matchesSearch = (ex.name || '').toLowerCase().includes(search.toLowerCase()) || (ex.muscle && ex.muscle.toLowerCase().includes(search.toLowerCase()));
      return matchesFilter && matchesSearch;
    })
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-2xl font-bold">Довідник вправ</h2>
        <div className="flex gap-2">
          <button onClick={() => setGroupsModalOpen(true)} className="bg-blue-50 text-blue-700 px-3 py-2 rounded-lg font-bold text-xs flex items-center gap-1 border border-blue-200">
            <Tag size={15} /> Групи м'язів
          </button>
          <button onClick={() => openForm()} className="bg-blue-600 text-white p-2 rounded-lg"><Plus /></button>
        </div>
      </div>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-3 text-gray-400" size={18} />
        <input className="w-full p-2 pl-10 border rounded-lg bg-gray-50" placeholder="Пошук за назвою або групою..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
        {['Усі', ...muscleGroups].map(m => (
          <button
            key={m}
            onClick={() => setSelectedMuscleFilter(m)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border ${selectedMuscleFilter === m ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'}`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map(ex => (
          <div key={ex.id} className="bg-white p-3 rounded-lg shadow-sm border-l-4 border-blue-500 flex justify-between items-center">
            <div>
              <div className="font-medium text-gray-800">{ex.name}</div>
              <button onClick={() => openForm(ex)} className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded uppercase">
                {ex.muscle || 'Загальна'} <Edit2 size={10} />
              </button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openForm(ex)} className="text-gray-400 p-1"><Edit2 size={16} /></button>
              <button onClick={() => { if (window.confirm(`Видалити вправу «${ex.name}»?`)) db.exercises.delete(ex.id); }} className="text-red-400 p-1 bg-red-50 rounded"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-[110] p-2 pb-20">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h3 className="font-bold text-lg">{editId ? 'Редагувати вправу' : 'Нова вправа'}</h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 bg-gray-100 rounded-full p-1"><X size={20} /></button>
            </div>
            <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Назва вправи" className="w-full p-3 border rounded-lg mb-4 font-medium bg-gray-50" />
            <MuscleGroupField value={formMuscle} onChange={setFormMuscle} />
            <div className="flex gap-3 pt-2">
              <button onClick={() => setModalOpen(false)} className="flex-1 bg-gray-100 py-3 rounded-lg font-bold">Скасувати</button>
              <button onClick={saveEx} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold">Зберегти</button>
            </div>
          </div>
        </div>
      )}

      {groupsModalOpen && <MuscleGroupsManagerModal onClose={() => setGroupsModalOpen(false)} />}
    </div>
  );
}

// ==========================================
// 7. ЕКРАН ТАЙМЕРІВ
// ==========================================
function NumberControl({ label, value, setValue }: { label: string; value: number | ''; setValue: (v: any) => void }) {
  return (
    <div className="flex items-center justify-between w-full py-2 border-b border-gray-100 last:border-0">
      <div className="text-sm text-gray-500 font-bold uppercase">{label}</div>
      <div className="flex items-center gap-2">
        <button onClick={() => setValue((v: any) => Math.max(1, (Number(v) || 1) - 1))} className="w-11 h-11 flex items-center justify-center bg-gray-100 rounded-xl text-2xl font-bold text-gray-600">-</button>
        <input type="number" value={value} onChange={e => setValue(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))} className="w-14 text-center font-bold text-xl bg-transparent outline-none" />
        <button onClick={() => setValue((v: any) => (Number(v) || 0) + 1)} className="w-11 h-11 flex items-center justify-center bg-gray-100 rounded-xl text-2xl font-bold text-gray-600">+</button>
      </div>
    </div>
  );
}

function Timers() {
  const t = useTimer();
  const exercises = useLiveQuery(() => db.exercises.toArray());
  return (
    <div className="p-4 pb-24">
      {t.savedWorkoutData && (
        <div className="bg-blue-100 border border-blue-300 p-3 rounded-lg mb-4 flex justify-between items-center">
          <span className="font-bold text-blue-800 text-sm">Виконується: {t.activeName}</span>
          <button onClick={t.clearActiveWorkout} className="text-blue-500 bg-white rounded-full p-1"><X size={16} /></button>
        </div>
      )}
      <div className="flex bg-gray-200 rounded-lg p-1 mb-4">
        <button className={`flex-1 py-2 font-bold rounded-md ${t.mode === 'TABATA' ? 'bg-white shadow' : 'text-gray-500'}`} onClick={() => t.setMode('TABATA')}>Табата</button>
        <button className={`flex-1 py-2 font-bold rounded-md ${t.mode === 'FREE' ? 'bg-white shadow' : 'text-gray-500'}`} onClick={() => t.setMode('FREE')}>Фактичний час</button>
      </div>

      {t.mode === 'TABATA' ? (
        <div className="flex flex-col items-center">
          {!t.isRunning && t.phase === 'IDLE' && (
            <div className="w-full bg-white p-4 rounded-xl shadow-sm mb-5">
              <NumberControl label="Робота (сек)" value={t.workTime} setValue={t.setWorkTime} />
              <NumberControl label="Відпочинок (сек)" value={t.restTime} setValue={t.setRestTime} />
              <NumberControl label="Цикли" value={t.rounds} setValue={t.setRounds} />
            </div>
          )}
          <div className={`w-60 h-60 rounded-full flex flex-col items-center justify-center text-white shadow-lg ${t.phase === 'WORK' ? 'bg-red-500' : t.phase === 'REST' ? 'bg-green-500' : t.phase === 'PREP' ? 'bg-yellow-500' : 'bg-gray-800'}`}>
            <span className="text-xl font-bold">{t.phase === 'WORK' ? 'РОБОТА' : t.phase === 'REST' ? 'ВІДПОЧИНОК' : t.phase === 'PREP' ? 'ПРИГОТУВАТИСЬ' : 'ГОТОВИЙ'}</span>
            <span className="text-6xl font-mono mt-2">{formatDuration(t.timeLeft)}</span>
            {t.phase !== 'IDLE' && <span className="text-base mt-2">Цикл {t.currentRound}/{t.rounds}</span>}
          </div>
          <button onClick={t.toggleTabata} className="mt-8 bg-blue-600 text-white py-4 rounded-xl text-xl font-bold w-full shadow-lg">{t.isRunning ? 'ПАУЗА' : t.phase === 'IDLE' ? 'СТАРТ' : 'ПРОДОВЖИТИ'}</button>
          {t.phase !== 'IDLE' && !t.isRunning && <button onClick={t.resetTabata} className="mt-3 text-red-600 py-3 rounded-xl font-bold w-full">Скинути</button>}
        </div>
      ) : (
        <div className="flex flex-col items-center w-full">
          <div className="text-5xl font-mono mt-1 mb-1">{formatDuration(t.freeTime)}</div>
          <div className="text-sm font-bold mb-3 text-blue-600 uppercase">{t.freePhase}</div>
          <div className="w-full flex justify-between bg-white p-3 rounded-xl shadow-sm mb-3 border">
            <div className="text-center w-1/3"><div className="text-[10px] text-gray-400 font-bold uppercase">Розминка</div><div className="font-mono text-base">{formatDuration(t.phaseTimes.warmup)}</div></div>
            <div className="text-center w-1/3 border-x"><div className="text-[10px] text-gray-400 font-bold uppercase">Основна</div><div className="font-mono text-base">{formatDuration(t.phaseTimes.main)}</div></div>
            <div className="text-center w-1/3"><div className="text-[10px] text-gray-400 font-bold uppercase">Заминка</div><div className="font-mono text-base">{formatDuration(t.phaseTimes.cooldown)}</div></div>
          </div>
          <div className="grid grid-cols-3 gap-2 w-full mb-4">
            <button onClick={() => t.startFreePhase('Розминка')} className={`py-3 rounded-xl font-bold text-xs ${t.freePhase === 'Розминка' ? 'bg-yellow-400 text-black' : 'bg-gray-100 text-gray-700'}`}>Розминка</button>
            <button onClick={() => t.startFreePhase('Основна')} className={`py-3 rounded-xl font-bold text-xs ${t.freePhase === 'Основна' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-700'}`}>Основна</button>
            <button onClick={() => t.startFreePhase('Заминка')} className={`py-3 rounded-xl font-bold text-xs ${t.freePhase === 'Заминка' ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-700'}`}>Заминка</button>
          </div>

          <div className={`w-full rounded-2xl border-2 mb-4 p-4 shadow-md transition-colors ${t.isFreeResting ? (t.freeRestTimeLeft <= 5 ? 'bg-red-600 border-red-700 text-white' : 'bg-orange-500 border-orange-600 text-white') : 'bg-white border-gray-200 text-gray-900'}`}>
            <div className={`text-xs font-bold uppercase text-center mb-2 ${t.isFreeResting ? 'text-white/90' : 'text-gray-400'}`}>
              {t.isFreeResting ? 'Відпочинок між підходами' : 'Таймер відпочинку'}
            </div>
            {t.isFreeResting ? (
              <div className="flex flex-col items-center">
                <div className="text-7xl font-mono font-black tracking-tight my-1 leading-none">{formatDuration(t.freeRestTimeLeft)}</div>
                <button onClick={t.toggleFreeRest} className="mt-3 w-full py-3.5 rounded-xl bg-white text-gray-900 font-black text-base shadow">СТОП</button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-center gap-4 mb-3">
                  <button onClick={() => t.setFreeRestTime((v: any) => Math.max(5, (Number(v) || 60) - 5))} className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-700 text-3xl font-bold flex items-center justify-center">−</button>
                  <div className="text-4xl font-mono font-black w-28 text-center">{formatDuration(Number(t.freeRestTime) || 60)}</div>
                  <button onClick={() => t.setFreeRestTime((v: any) => (Number(v) || 60) + 5)} className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-700 text-3xl font-bold flex items-center justify-center">+</button>
                </div>
                <button onClick={t.toggleFreeRest} className="w-full py-3.5 rounded-xl bg-blue-600 text-white font-bold text-base shadow-sm">СТАРТ ВІДПОЧИНКУ</button>
              </div>
            )}
          </div>

          {t.savedWorkoutData && t.finishItems.length > 0 && (
            <div className="w-full bg-white p-3 rounded-xl border mb-4 space-y-1.5">
              <div className="text-[10px] font-bold text-gray-400 uppercase">План вправ</div>
              {t.finishItems.map((it: WorkoutItem, idx: number) => (
                <div key={idx} className="flex justify-between text-xs border-b border-gray-100 pb-1 last:border-0">
                  <span className="font-bold text-gray-800 pr-2">{exercises?.find(e => e.id === it.exerciseId)?.name || 'Вправа'}</span>
                  <span className="font-mono text-gray-500 shrink-0">{[it.weight, it.band, it.reps].filter(Boolean).join(' | ') || '-'}</span>
                </div>
              ))}
            </div>
          )}

          <button onClick={t.initiateStopFreeWorkout} className="w-full bg-gray-800 text-white py-4 rounded-xl font-bold shadow-lg">{t.savedWorkoutData ? 'Завершити тренування' : 'Скинути таймер'}</button>
        </div>
      )}

      {t.showTimeEdit && t.savedWorkoutData && (
        <div className="fixed inset-0 bg-black/60 flex items-end justify-center z-[110] p-2 pb-16">
          <div className="bg-white w-full max-w-md rounded-2xl p-4 shadow-2xl max-h-[88vh] flex flex-col">
            <h3 className="font-bold text-xl mb-3 text-center">Підсумки тренування</h3>
            <div className="flex-1 overflow-y-auto space-y-3 mb-3">
              {(['wm', 'mm', 'cm'] as const).map((k, idx) => {
                const labels = ['Розминка', 'Основна', 'Заминка'], sk = (['ws', 'ms', 'cs'] as const)[idx];
                return (
                  <div key={k} className="flex items-center justify-between bg-gray-50 p-2.5 rounded-lg border text-sm">
                    <span className="font-bold">{labels[idx]}</span>
                    <div className="flex items-center gap-1">
                      <input type="number" min="0" value={t.editTimes[k]} onChange={e => t.setEditTimes({ ...t.editTimes, [k]: Number(e.target.value) })} className="w-11 text-center p-1 border rounded bg-white font-mono" /> хв
                      <input type="number" min="0" max="59" value={t.editTimes[sk]} onChange={e => t.setEditTimes({ ...t.editTimes, [sk]: Number(e.target.value) })} className="w-11 text-center p-1 border rounded bg-white font-mono ml-1" /> с
                    </div>
                  </div>
                );
              })}
              {t.finishItems.map((it: WorkoutItem, idx: number) => (
                <div key={idx} className="p-2.5 bg-gray-50 border rounded-lg">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="font-bold text-xs text-blue-800">{exercises?.find(e => e.id === it.exerciseId)?.name || 'Вправа'}</span>
                    <button onClick={() => t.setFinishItems(t.finishItems.filter((_: any, i: number) => i !== idx))} className="text-red-400"><Trash2 size={14} /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input type="text" placeholder="Вага" value={it.weight} onChange={e => t.updateFinishItem(idx, 'weight', e.target.value)} className="p-1.5 border rounded text-xs bg-white" />
                    <input type="text" placeholder="Еспандер" value={it.band} onChange={e => t.updateFinishItem(idx, 'band', e.target.value)} className="p-1.5 border rounded text-xs bg-white" />
                    <input type="text" inputMode="text" placeholder="5x8" value={it.reps} onChange={e => t.updateFinishItem(idx, 'reps', e.target.value)} className="p-1.5 border rounded text-xs bg-white" />
                  </div>
                </div>
              ))}
              <button onClick={() => t.setShowFinishAddEx(true)} className="w-full py-2 bg-blue-50 text-blue-600 rounded-lg font-bold text-xs border border-dashed border-blue-300">+ Додати вправу</button>
              <textarea value={t.workoutNote} onChange={e => t.setWorkoutNote(e.target.value)} placeholder="Примітка до тренування..." className="w-full p-2.5 border rounded-lg bg-gray-50 text-sm min-h-[70px]" />
            </div>
            <div className="flex gap-3 shrink-0">
              <button onClick={() => t.setShowTimeEdit(false)} className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg font-bold">Скасувати</button>
              <button onClick={t.saveFinalFreeWorkout} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2"><Save size={18} /> Зберегти</button>
            </div>
          </div>
          {t.showFinishAddEx && <ExercisePickerModal exercises={exercises} onClose={() => t.setShowFinishAddEx(false)} onSelect={ex => { t.setFinishItems([...t.finishItems, { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }]); t.setShowFinishAddEx(false); }} />}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 8. ХАРЧУВАННЯ
// ==========================================
const ACTIVITY_OPTIONS = [
  { value: 1.2, label: 'Сидячий спосіб', factor: '×1.2' },
  { value: 1.375, label: 'Легка активність', factor: '×1.375' },
  { value: 1.55, label: 'Помірна активність', factor: '×1.55' },
  { value: 1.725, label: 'Висока активність', factor: '×1.725' }
];

function NutritionView() {
  const location = useLocation();
  const { nutritionEnabled, toggleNutritionEnabled, nutritionProfile, updateNutritionProfile } = useNutrition();
  const todayStr = getLocalDateString(new Date());

  const [selectedDate, setSelectedDate] = useState<string>(() => (location.state as any)?.date || todayStr);
  const [subTab, setSubTab] = useState<'log' | 'custom' | 'profile'>('log');
  const [entryMode, setEntryMode] = useState<'custom' | 'barcode' | 'manual'>('custom');

  const [ageInput, setAgeInput] = useState<string>(() => String(nutritionProfile.age));
  const [heightInput, setHeightInput] = useState<string>(() => String(nutritionProfile.height));
  const [weightInput, setWeightInput] = useState<string>(() => String(nutritionProfile.weight));
  const [proteinInput, setProteinInput] = useState<string>(() => String(nutritionProfile.proteinPerKg));
  const [bonusInput, setBonusInput] = useState<string>(() => String(nutritionProfile.workoutBonusKcal));

  const patchProfile = (patch: Partial<NutritionProfile>) => {
    updateNutritionProfile({ ...nutritionProfile, ...patch });
  };

  const handleNumericField = (
    raw: string,
    setStr: (s: string) => void,
    field: keyof NutritionProfile,
    minVal: number
  ) => {
    const normalized = raw.replace(',', '.');
    setStr(normalized);
    if (normalized.trim() === '') return;
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed) && parsed >= minVal) {
      patchProfile({ [field]: parsed } as Partial<NutritionProfile>);
    }
  };

  const handleNumericBlur = (
    currentStr: string,
    setStr: (s: string) => void,
    fallbackVal: number,
    minVal: number,
    field: keyof NutritionProfile
  ) => {
    const parsed = Number(currentStr.replace(',', '.'));
    if (currentStr.trim() === '' || Number.isNaN(parsed) || parsed < minVal) {
      setStr(String(fallbackVal));
    } else {
      setStr(String(parsed));
      patchProfile({ [field]: parsed } as Partial<NutritionProfile>);
    }
  };

  const scheduled = useLiveQuery(() => db.scheduled.toArray());
  const historyData = useLiveQuery(() => db.history.toArray());
  const customFoods = useLiveQuery(() => db.foods.toArray());
  const dayLogs = useLiveQuery(() => db.foodLogs.where('date').equals(selectedDate).toArray(), [selectedDate]);

  // Ручний ввід
  const [manualName, setManualName] = useState('');
  const [manualGrams, setManualGrams] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [manualP, setManualP] = useState('');
  const [manualF, setManualF] = useState('');
  const [manualC, setManualC] = useState('');
  const [manualSaveToCustom, setManualSaveToCustom] = useState(false);
  const [manualStatus, setManualStatus] = useState('');

  // Власна база
  const [foodSearch, setFoodSearch] = useState('');
  const [selectedFoodId, setSelectedFoodId] = useState<string>('');
  const [portionGrams, setPortionGrams] = useState('150');

  // Новий продукт у власну базу
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodBarcode, setNewFoodBarcode] = useState('');
  const [newFoodKcal, setNewFoodKcal] = useState('');
  const [newFoodP, setNewFoodP] = useState('');
  const [newFoodF, setNewFoodF] = useState('');
  const [newFoodC, setNewFoodC] = useState('');

  // Пошук за штрих-кодом / назвою
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResults, setLookupResults] = useState<Array<{
    name: string;
    barcode?: string;
    kcal100: number;
    protein100: number;
    fat100: number;
    carbs100: number;
  }>>([]);
  const [scanGrams, setScanGrams] = useState('100');
  const [scanningCamera, setScanningCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraScan = () => {
    setScanningCamera(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(tr => tr.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => () => stopCameraScan(), []);

  const isTrainingDay = useMemo(
    () => (scheduled?.some(s => s.date === selectedDate) || historyData?.some(h => h.date === selectedDate)) || false,
    [scheduled, historyData, selectedDate]
  );

  const norm = useMemo(() => calculateNutritionNorm(nutritionProfile, isTrainingDay), [nutritionProfile, isTrainingDay]);

  const eatenTotals = useMemo(() => {
    return (dayLogs || []).reduce(
      (acc, item) => ({
        kcal: acc.kcal + (Number(item.kcal) || 0),
        protein: acc.protein + (Number(item.protein) || 0),
        fat: acc.fat + (Number(item.fat) || 0),
        carbs: acc.carbs + (Number(item.carbs) || 0)
      }),
      { kcal: 0, protein: 0, fat: 0, carbs: 0 }
    );
  }, [dayLogs]);

  const shiftDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    setSelectedDate(getLocalDateString(dt));
  };

  const addLogEntry = async (entry: Omit<FoodLogEntry, 'id' | 'date'>) => {
    await db.foodLogs.add({ id: generateId(), date: selectedDate, ...entry });
  };

  const showManualFlash = (msg: string) => {
    setManualStatus(msg);
    setTimeout(() => setManualStatus(''), 3000);
  };

  const saveManualToCustomDb = async (foodTitle: string, kcalVal: number) => {
    const gramsNum = Number(manualGrams);
    const baseGrams = gramsNum > 0 ? gramsNum : 100;
    const per100Factor = 100 / baseGrams;
    await db.foods.add({
      id: generateId(),
      name: foodTitle,
      kcal100: Math.round(kcalVal * per100Factor),
      protein100: Number(((Number(manualP) || 0) * per100Factor).toFixed(1)),
      fat100: Number(((Number(manualF) || 0) * per100Factor).toFixed(1)),
      carbs100: Number(((Number(manualC) || 0) * per100Factor).toFixed(1))
    });
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(manualKcal);
    if (!kcal || kcal <= 0) return;
    const cleanName = manualName.trim() || 'Прийом їжі';
    const gramsNum = Number(manualGrams);
    const displayName = gramsNum > 0 ? `${cleanName} (${gramsNum} г)` : cleanName;

    await addLogEntry({
      name: displayName,
      grams: gramsNum > 0 ? gramsNum : undefined,
      kcal: Math.round(kcal),
      protein: Number(manualP) || 0,
      fat: Number(manualF) || 0,
      carbs: Number(manualC) || 0,
      source: 'manual'
    });

    if (manualSaveToCustom) {
      await saveManualToCustomDb(cleanName, kcal);
      showManualFlash(`«${cleanName}» додано в раціон та у власну базу!`);
    } else {
      showManualFlash(`«${displayName}» додано в раціон!`);
    }

    setManualName(''); setManualGrams(''); setManualKcal(''); setManualP(''); setManualF(''); setManualC('');
  };

  const handleManualOnlyToCustom = async () => {
    const kcal = Number(manualKcal);
    if (!kcal || kcal <= 0) {
      showManualFlash('Вкажіть калорії (Ккал *)');
      return;
    }
    const cleanName = manualName.trim() || 'Продукт';
    await saveManualToCustomDb(cleanName, kcal);
    showManualFlash(`«${cleanName}» збережено у власну базу!`);
    setManualName(''); setManualGrams(''); setManualKcal(''); setManualP(''); setManualF(''); setManualC('');
  };

  const filteredCustomFoods = useMemo(
    () => (customFoods || [])
      .filter(f => (f.name || '').toLowerCase().includes(foodSearch.toLowerCase()) || (f.barcode && f.barcode.includes(foodSearch.trim())))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA')),
    [customFoods, foodSearch]
  );

  const activeCustomFood = useMemo(
    () => customFoods?.find(f => f.id === selectedFoodId) || filteredCustomFoods[0] || null,
    [customFoods, selectedFoodId, filteredCustomFoods]
  );

  const handleAddFromCustomFood = async () => {
    if (!activeCustomFood) return;
    const grams = Math.max(1, Number(portionGrams) || 100);
    const factor = grams / 100;
    await addLogEntry({
      name: `${activeCustomFood.name} (${grams} г)`,
      grams,
      kcal: Math.round(activeCustomFood.kcal100 * factor),
      protein: Number((activeCustomFood.protein100 * factor).toFixed(1)),
      fat: Number((activeCustomFood.fat100 * factor).toFixed(1)),
      carbs: Number((activeCustomFood.carbs100 * factor).toFixed(1)),
      source: 'custom'
    });
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    const kcal100 = Number(newFoodKcal) || 0;
    await db.foods.add({
      id: generateId(),
      name: newFoodName.trim(),
      barcode: newFoodBarcode.trim() || undefined,
      kcal100,
      protein100: Number(newFoodP) || 0,
      fat100: Number(newFoodF) || 0,
      carbs100: Number(newFoodC) || 0
    });
    setNewFoodName(''); setNewFoodBarcode(''); setNewFoodKcal(''); setNewFoodP(''); setNewFoodF(''); setNewFoodC('');
  };

  const lookupByBarcode = async (codeOverride?: string) => {
    const code = (codeOverride ?? barcodeQuery).trim();
    if (!code) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupResults([]);

    const localMatch = customFoods?.find(f => f.barcode && f.barcode.trim() === code);
    if (localMatch) {
      setLookupResults([{
        name: localMatch.name,
        barcode: localMatch.barcode,
        kcal100: localMatch.kcal100,
        protein100: localMatch.protein100,
        fat100: localMatch.fat100,
        carbs100: localMatch.carbs100
      }]);
      setLookupLoading(false);
      return;
    }

    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
      const json = await res.json();
      if (json.status === 1 && json.product) {
        const p = json.product;
        const nut = p.nutriments || {};
        const kcal100 = Math.round(Number(nut['energy-kcal_100g'] ?? (nut['energy-kj_100g'] ? Number(nut['energy-kj_100g']) / 4.184 : 0)) || 0);
        setLookupResults([{
          name: p.product_name_uk || p.product_name || `Товар ${code}`,
          barcode: code,
          kcal100,
          protein100: Number(Number(nut.proteins_100g || 0).toFixed(1)),
          fat100: Number(Number(nut.fat_100g || 0).toFixed(1)),
          carbs100: Number(Number(nut.carbohydrates_100g || 0).toFixed(1))
        }]);
      } else {
        setLookupError('Продукт за цим штрих-кодом не знайдено. Можна внести вручну або зберегти у власну базу.');
      }
    } catch {
      setLookupError('Немає з’єднання з базою штрих-кодів. Скористайтесь власною базою або ручним вводом.');
    } finally {
      setLookupLoading(false);
    }
  };

  const lookupByName = async () => {
    const q = nameQuery.trim();
    if (!q) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupResults([]);
    try {
      const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8`);
      const json = await res.json();
      const products = Array.isArray(json.products) ? json.products : [];
      const mapped = products
        .map((p: any) => {
          const nut = p.nutriments || {};
          const kcal100 = Math.round(Number(nut['energy-kcal_100g'] ?? (nut['energy-kj_100g'] ? Number(nut['energy-kj_100g']) / 4.184 : 0)) || 0);
          return {
            name: p.product_name_uk || p.product_name || '',
            barcode: p.code || undefined,
            kcal100,
            protein100: Number(Number(nut.proteins_100g || 0).toFixed(1)),
            fat100: Number(Number(nut.fat_100g || 0).toFixed(1)),
            carbs100: Number(Number(nut.carbohydrates_100g || 0).toFixed(1))
          };
        })
        .filter((item: any) => item.name);
      if (mapped.length === 0) setLookupError('Нічого не знайдено.');
      setLookupResults(mapped);
    } catch {
      setLookupError('Помилка пошуку в інтернеті.');
    } finally {
      setLookupLoading(false);
    }
  };

  const startCameraScan = async () => {
    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (!BarcodeDetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setLookupError('Камера/сканер штрих-кодів не підтримується у цьому браузері. Введіть цифри коду вручну.');
      return;
    }
    try {
      setLookupError('');
      setScanningCamera(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new BarcodeDetectorCtor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            const found = String(codes[0].rawValue);
            setBarcodeQuery(found);
            stopCameraScan();
            await lookupByBarcode(found);
            return;
          }
        } catch {}
        if (streamRef.current) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch {
      stopCameraScan();
      setLookupError('Не вдалося відкрити камеру. Перевірте дозвіл або введіть штрих-код вручну.');
    }
  };

  const saveResultToCustomDb = async (item: { name: string; barcode?: string; kcal100: number; protein100: number; fat100: number; carbs100: number }) => {
    await db.foods.add({ id: generateId(), ...item });
    setLookupError('');
    showManualFlash(`«${item.name}» збережено у власну базу.`);
  };

  const addResultToDayLog = async (item: { name: string; kcal100: number; protein100: number; fat100: number; carbs100: number }) => {
    const grams = Math.max(1, Number(scanGrams) || 100);
    const factor = grams / 100;
    await addLogEntry({
      name: `${item.name} (${grams} г)`,
      grams,
      kcal: Math.round(item.kcal100 * factor),
      protein: Number((item.protein100 * factor).toFixed(1)),
      fat: Number((item.fat100 * factor).toFixed(1)),
      carbs: Number((item.carbs100 * factor).toFixed(1)),
      source: 'barcode'
    });
  };

  return (
    <div className="p-4 pb-24 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Харчування</h2>
        <button
          type="button"
          onClick={() => toggleNutritionEnabled()}
          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
            nutritionEnabled
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-gray-200 text-gray-700 border-gray-300'
          }`}
        >
          {nutritionEnabled ? 'КБЖУ: Увімкнено' : 'КБЖУ: Вимкнено'}
        </button>
      </div>

      {!nutritionEnabled ? (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm text-center space-y-3">
          <div className="text-base font-bold text-gray-800">Розрахунок КБЖУ та норми калоражу вимкнено</div>
          <p className="text-xs text-gray-500">
            Усі дані профілю, власна база продуктів і записи раціону зберігаються. Увімкніть модуль, щоб бачити норму та вести облік.
          </p>
          <button
            type="button"
            onClick={() => toggleNutritionEnabled(true)}
            className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-sm"
          >
            Увімкнути розрахунок КБЖУ
          </button>
        </div>
      ) : (
        <>
          <div className="flex bg-gray-200 rounded-lg p-1 text-xs font-bold">
            <button type="button" onClick={() => setSubTab('log')} className={`flex-1 py-2 rounded-md ${subTab === 'log' ? 'bg-white shadow text-gray-900' : 'text-gray-600'}`}>
              Раціон дня
            </button>
            <button type="button" onClick={() => setSubTab('custom')} className={`flex-1 py-2 rounded-md ${subTab === 'custom' ? 'bg-white shadow text-gray-900' : 'text-gray-600'}`}>
              Власна база ({customFoods?.length || 0})
            </button>
            <button type="button" onClick={() => setSubTab('profile')} className={`flex-1 py-2 rounded-md ${subTab === 'profile' ? 'bg-white shadow text-gray-900' : 'text-gray-600'}`}>
              Профіль і норма
            </button>
          </div>

          {subTab === 'log' && (
            <div className="space-y-4">
              <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between">
                <button type="button" onClick={() => shiftDate(-1)} className="p-2 bg-gray-100 rounded-lg"><ChevronLeft size={16} /></button>
                <div className="text-center">
                  <div className="text-sm font-bold text-gray-900">{selectedDate === todayStr ? `Сьогодні (${selectedDate})` : selectedDate}</div>
                  <div className={`text-[10px] font-bold uppercase ${isTrainingDay ? 'text-blue-600' : 'text-gray-500'}`}>
                    {isTrainingDay ? 'День тренування' : 'День відпочинку'} • Норма {norm.targetKcal} ккал
                  </div>
                </div>
                <button type="button" onClick={() => shiftDate(1)} className="p-2 bg-gray-100 rounded-lg"><ChevronRight size={16} /></button>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2.5">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-bold uppercase text-gray-500">Калорії за день</span>
                  <span className="font-mono text-sm font-bold text-gray-900">
                    {Math.round(eatenTotals.kcal)} / {norm.targetKcal} ккал
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${eatenTotals.kcal > norm.targetKcal ? 'bg-orange-500' : 'bg-blue-600'}`}
                    style={{ width: `${Math.min(100, Math.round((eatenTotals.kcal / Math.max(1, norm.targetKcal)) * 100))}%` }}
                  />
                </div>
                <div className="text-[11px] text-gray-500 flex justify-between">
                  <span>Залишок: <b>{norm.targetKcal - Math.round(eatenTotals.kcal)} ккал</b></span>
                  <span>Відпочинок: {norm.restKcal} • Тренування: {norm.workoutKcal}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                  <div className="bg-blue-50/70 rounded-lg p-2 border border-blue-100">
                    <div className="text-[10px] font-bold text-blue-700 uppercase">Білки</div>
                    <div className="font-mono font-bold text-gray-900">{eatenTotals.protein.toFixed(0)} / {norm.protein} г</div>
                  </div>
                  <div className="bg-amber-50/70 rounded-lg p-2 border border-amber-100">
                    <div className="text-[10px] font-bold text-amber-700 uppercase">Жири</div>
                    <div className="font-mono font-bold text-gray-900">{eatenTotals.fat.toFixed(0)} / {norm.fat} г</div>
                  </div>
                  <div className="bg-emerald-50/70 rounded-lg p-2 border border-emerald-100">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Вуглеводи</div>
                    <div className="font-mono font-bold text-gray-900">{eatenTotals.carbs.toFixed(0)} / {norm.carbs} г</div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3">
                <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-xl text-[11px] font-bold">
                  <button type="button" onClick={() => setEntryMode('custom')} className={`py-2 rounded-lg ${entryMode === 'custom' ? 'bg-white shadow text-blue-700' : 'text-gray-600'}`}>
                    Власна база
                  </button>
                  <button type="button" onClick={() => setEntryMode('barcode')} className={`py-2 rounded-lg ${entryMode === 'barcode' ? 'bg-white shadow text-blue-700' : 'text-gray-600'}`}>
                    Штрих-код / Пошук
                  </button>
                  <button type="button" onClick={() => setEntryMode('manual')} className={`py-2 rounded-lg ${entryMode === 'manual' ? 'bg-white shadow text-blue-700' : 'text-gray-600'}`}>
                    Ручний ввід
                  </button>
                </div>

                {manualStatus && (
                  <div className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg text-center">
                    {manualStatus}
                  </div>
                )}

                {entryMode === 'custom' && (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
                      <input
                        value={foodSearch}
                        onChange={e => setFoodSearch(e.target.value)}
                        placeholder="Пошук у власній базі..."
                        className="w-full pl-9 pr-3 py-2 border rounded-lg bg-gray-50 text-sm"
                      />
                    </div>
                    {filteredCustomFoods.length === 0 ? (
                      <div className="text-xs text-gray-400 text-center py-3">
                        Власна база порожня. Додайте продукти у вкладці <b>«Власна база»</b>, у <b>«Ручному вводі»</b> або за штрих-кодом.
                      </div>
                    ) : (
                      <>
                        <select
                          value={activeCustomFood?.id || ''}
                          onChange={e => setSelectedFoodId(e.target.value)}
                          className="w-full p-2.5 border rounded-lg bg-gray-50 text-sm font-medium"
                        >
                          {filteredCustomFoods.map(f => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.kcal100} ккал / 100г • Б {f.protein100} / Ж {f.fat100} / В {f.carbs100})
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            value={portionGrams}
                            onChange={e => setPortionGrams(e.target.value)}
                            placeholder="Грами"
                            className="w-28 p-2.5 border rounded-lg bg-gray-50 text-sm font-mono font-bold text-center"
                          />
                          <button
                            type="button"
                            onClick={handleAddFromCustomFood}
                            className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm"
                          >
                            Додати в раціон
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {entryMode === 'barcode' && (
                  <div className="space-y-2.5">
                    <div className="flex gap-1.5">
                      <input
                        value={barcodeQuery}
                        onChange={e => setBarcodeQuery(e.target.value)}
                        placeholder="Штрих-код (напр. 48200...)"
                        className="flex-1 p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                      />
                      <button type="button" onClick={() => lookupByBarcode()} className="px-3 bg-blue-600 text-white rounded-lg font-bold text-xs flex items-center gap-1">
                        <Barcode size={15} /> Знайти
                      </button>
                      <button type="button" onClick={scanningCamera ? stopCameraScan : startCameraScan} className="px-3 bg-gray-100 border text-gray-800 rounded-lg font-bold text-xs flex items-center gap-1">
                        <Camera size={15} /> {scanningCamera ? 'Стоп' : 'Скан'}
                      </button>
                    </div>

                    {scanningCamera && (
                      <div className="rounded-xl overflow-hidden border bg-black">
                        <video ref={videoRef} className="w-full max-h-48 object-cover" playsInline muted />
                      </div>
                    )}

                    <div className="flex gap-1.5">
                      <input
                        value={nameQuery}
                        onChange={e => setNameQuery(e.target.value)}
                        placeholder="Або пошук за назвою продукту..."
                        className="flex-1 p-2.5 border rounded-lg bg-gray-50 text-sm"
                      />
                      <button type="button" onClick={lookupByName} className="px-3.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg font-bold text-xs">
                        Пошук
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <span>Порція (г):</span>
                      <input
                        type="number"
                        value={scanGrams}
                        onChange={e => setScanGrams(e.target.value)}
                        className="w-24 p-1.5 border rounded-lg bg-gray-50 font-mono font-bold text-center"
                      />
                    </div>

                    {lookupLoading && <div className="text-xs text-gray-500 text-center py-2">Пошук...</div>}
                    {lookupError && <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">{lookupError}</div>}

                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {lookupResults.map((res, idx) => (
                        <div key={idx} className="p-2.5 bg-gray-50 border rounded-xl space-y-2">
                          <div className="text-xs font-bold text-gray-900">{res.name}</div>
                          <div className="text-[11px] font-mono text-gray-600">
                            На 100 г: {res.kcal100} ккал • Б {res.protein100} / Ж {res.fat100} / В {res.carbs100}
                          </div>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => addResultToDayLog(res)} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold">
                              У раціон
                            </button>
                            <button type="button" onClick={() => saveResultToCustomDb(res)} className="px-3 py-2 bg-white border rounded-lg text-xs font-bold text-gray-700">
                              У власну базу
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {entryMode === 'manual' && (
                  <form onSubmit={handleManualSubmit} className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        value={manualName}
                        onChange={e => setManualName(e.target.value)}
                        placeholder="Назва продукту або страви"
                        className="flex-1 p-2.5 border rounded-lg bg-gray-50 text-sm"
                      />
                      <input
                        type="number"
                        step="any"
                        value={manualGrams}
                        onChange={e => setManualGrams(e.target.value)}
                        placeholder="Грам (100)"
                        className="w-24 p-2.5 border rounded-lg bg-gray-50 text-sm font-mono text-center"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="any"
                        required
                        value={manualKcal}
                        onChange={e => setManualKcal(e.target.value)}
                        placeholder="Ккал *"
                        className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono font-bold"
                      />
                      <input
                        type="number"
                        step="any"
                        value={manualP}
                        onChange={e => setManualP(e.target.value)}
                        placeholder="Білки (г)"
                        className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        value={manualF}
                        onChange={e => setManualF(e.target.value)}
                        placeholder="Жири (г)"
                        className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        value={manualC}
                        onChange={e => setManualC(e.target.value)}
                        placeholder="Вуглеводи (г)"
                        className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-700 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={manualSaveToCustom}
                        onChange={e => setManualSaveToCustom(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span>Також зберегти у «Власну базу» (перерахунок на 100 г)</span>
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm">
                        У раціон
                      </button>
                      <button
                        type="button"
                        onClick={handleManualOnlyToCustom}
                        className="px-3.5 bg-white border border-gray-300 text-gray-800 py-2.5 rounded-lg font-bold text-xs"
                      >
                        У власну базу
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2">
                <div className="text-xs font-bold uppercase text-gray-500">Записи за {selectedDate}</div>
                {(!dayLogs || dayLogs.length === 0) ? (
                  <div className="text-xs text-gray-400 py-3 text-center">Записів за цей день ще немає</div>
                ) : (
                  dayLogs.map(log => (
                    <div key={log.id} className="flex justify-between items-center p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                      <div className="pr-2">
                        <div className="text-xs font-bold text-gray-900">{log.name}</div>
                        <div className="text-[11px] font-mono text-gray-500">
                          {log.kcal} ккал • Б {log.protein} / Ж {log.fat} / В {log.carbs}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => db.foodLogs.delete(log.id)}
                        className="p-2 text-red-500 bg-red-50 rounded-lg shrink-0"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {subTab === 'custom' && (
            <div className="space-y-4">
              <form onSubmit={handleCreateCustomFood} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2.5">
                <div className="text-xs font-bold uppercase text-gray-500">Новий продукт / страва (на 100 г)</div>
                <input
                  value={newFoodName}
                  onChange={e => setNewFoodName(e.target.value)}
                  required
                  placeholder="Назва продукту або страви *"
                  className="w-full p-2.5 border rounded-lg bg-gray-50 text-sm font-medium"
                />
                <input
                  value={newFoodBarcode}
                  onChange={e => setNewFoodBarcode(e.target.value)}
                  placeholder="Штрих-код (необов'язково)"
                  className="w-full p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" step="any" required value={newFoodKcal} onChange={e => setNewFoodKcal(e.target.value)} placeholder="Ккал / 100г *" className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono" />
                  <input type="number" step="any" value={newFoodP} onChange={e => setNewFoodP(e.target.value)} placeholder="Білки / 100г" className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono" />
                  <input type="number" step="any" value={newFoodF} onChange={e => setNewFoodF(e.target.value)} placeholder="Жири / 100г" className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono" />
                  <input type="number" step="any" value={newFoodC} onChange={e => setNewFoodC(e.target.value)} placeholder="Вуглеводи / 100г" className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono" />
                </div>
                <button type="submit" className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm">
                  Зберегти у власну базу
                </button>
              </form>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2">
                <div className="text-xs font-bold uppercase text-gray-500">Збережені продукти</div>
                {(!customFoods || customFoods.length === 0) ? (
                  <div className="text-xs text-gray-400 py-3 text-center">Поки що немає збережених продуктів</div>
                ) : (
                  customFoods
                    .slice()
                    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'))
                    .map(f => (
                      <div key={f.id} className="flex justify-between items-center p-2.5 bg-gray-50 rounded-xl border">
                        <div>
                          <div className="text-xs font-bold text-gray-900">{f.name} {f.barcode ? <span className="font-mono text-gray-400">#{f.barcode}</span> : null}</div>
                          <div className="text-[11px] font-mono text-gray-500">{f.kcal100} ккал • Б {f.protein100} / Ж {f.fat100} / В {f.carbs100}</div>
                        </div>
                        <button type="button" onClick={() => db.foods.delete(f.id)} className="p-2 text-red-500 bg-red-50 rounded-lg">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {subTab === 'profile' && (
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3">
              <div className="text-xs font-bold uppercase text-gray-500">Калькулятор профілю</div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => patchProfile({ sex: 'male' })}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${nutritionProfile.sex === 'male' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700'}`}
                >
                  Чоловік
                </button>
                <button
                  type="button"
                  onClick={() => patchProfile({ sex: 'female' })}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${nutritionProfile.sex === 'female' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700'}`}
                >
                  Жінка
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Вік</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ageInput}
                    onChange={e => handleNumericField(e.target.value, setAgeInput, 'age', 10)}
                    onBlur={() => handleNumericBlur(ageInput, setAgeInput, nutritionProfile.age, 10, 'age')}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Зріст (см)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={heightInput}
                    onChange={e => handleNumericField(e.target.value, setHeightInput, 'height', 100)}
                    onBlur={() => handleNumericBlur(heightInput, setHeightInput, nutritionProfile.height, 100, 'height')}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Вага (кг)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={weightInput}
                    onChange={e => handleNumericField(e.target.value, setWeightInput, 'weight', 25)}
                    onBlur={() => handleNumericBlur(weightInput, setWeightInput, nutritionProfile.weight, 25, 'weight')}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Побутова активність</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACTIVITY_OPTIONS.map(opt => {
                    const isSelected = Math.abs(nutritionProfile.activity - opt.value) < 0.001;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => patchProfile({ activity: opt.value })}
                        className={`p-2 rounded-xl border text-left transition-colors ${isSelected ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700 border-gray-200'}`}
                      >
                        <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                        <div className={`text-[10px] font-mono ${isSelected ? 'text-blue-100' : 'text-gray-400'}`}>{opt.factor}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                {(['cut', 'maintain', 'bulk'] as const).map(g => {
                  const labels = { cut: 'Схуднення -15%', maintain: 'Підтримка', bulk: 'Набір +15%' };
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => patchProfile({ goal: g })}
                      className={`py-2 px-1.5 rounded-xl border text-[11px] ${nutritionProfile.goal === g ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700'}`}
                    >
                      {labels[g]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Білок (г / кг ваги)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={proteinInput}
                    onChange={e => handleNumericField(e.target.value, setProteinInput, 'proteinPerKg', 0.5)}
                    onBlur={() => handleNumericBlur(proteinInput, setProteinInput, nutritionProfile.proteinPerKg, 0.5, 'proteinPerKg')}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Бонус ккал у день трен.</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bonusInput}
                    onChange={e => handleNumericField(e.target.value, setBonusInput, 'workoutBonusKcal', 0)}
                    onBlur={() => handleNumericBlur(bonusInput, setBonusInput, nutritionProfile.workoutBonusKcal, 0, 'workoutBonusKcal')}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
              </div>

              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
                <div className="font-bold text-blue-900">Розраховані орієнтири (BMR: {norm.bmr} ккал):</div>
                <div className="font-mono text-gray-800">День відпочинку: <b>{norm.restKcal} ккал</b></div>
                <div className="font-mono text-gray-800">День тренування: <b>{norm.workoutKcal} ккал</b></div>
                <div className="font-mono text-gray-700">Макроси: Б {norm.protein} г • Ж {norm.fat} г • В {norm.carbs} г</div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ==========================================
// 9. ДАНІ ТА ЕКСПОРТ + ІНСТРУКЦІЯ
// ==========================================
function UserGuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-[120] p-2 pb-16 sm:pb-2">
      <div className="bg-white w-full max-w-md rounded-2xl p-5 max-h-[84vh] overflow-y-auto shadow-2xl">
        <div className="flex justify-between items-center mb-4 border-b pb-3 sticky top-0 bg-white z-10">
          <h3 className="font-bold text-lg text-gray-900">📖 Інструкція користувача</h3>
          <button onClick={onClose} className="text-gray-400 bg-gray-100 rounded-full p-1.5">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 text-sm text-gray-700 leading-relaxed">
          <div className="bg-blue-50 p-3 rounded-xl border border-blue-100">
            <div className="font-bold text-blue-900 mb-1">1. Встановлення на телефон (PWA)</div>
            <p className="mb-1">
              <b>iPhone (Safari):</b> відкрийте посилання у Safari → натисніть «Поділитися» (квадрат зі стрілкою вгору) → <b>«На початковий екран»</b> → «Додати».
            </p>
            <p className="mb-1">
              <b>Android (Chrome):</b> меню <b>⋮</b> → <b>«Додати на головний екран»</b>.
            </p>
            <p className="text-xs text-blue-800 mt-1">
              ⚠️ Після встановлення відкривайте щоденник лише з іконки на головному екрані: пам'ять Safari та пам'ять іконки розділені.
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">2. Вправи, Шаблони та Групи м'язів</div>
            <p>
              <b>Вправи:</b> довідник рухів із пошуком та фільтром. Натисніть <b>+</b>, щоб створити свою вправу, або <b>«Групи м'язів»</b>, щоб додавати, перейменовувати чи видаляти категорії.
            </p>
            <p className="mt-1">
              <b>Тренування:</b> конструктор програм. Можна додати одну вправу кілька разів (окремо під кожен підхід), вказати вагу, еспандер, повтори (<code>10-5-10</code>, <code>5x8</code>) і змінити порядок стрілками.
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">3. Календар («План»)</div>
            <p>
              <b>Таблиця (7 днів):</b> планування на тиждень, гортання дат свайпом вліво/вправо та картка обраного дня знизу зі швидким стартом.
            </p>
            <p className="mt-1">
              <b>Місяць:</b> огляд історії з кольоровим розділенням місяців. Натисніть на день, щоб запустити таймер, переглянути примітку або відмітити тренування виконаним без таймера (<code>--:--</code>).
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">4. Таймери</div>
            <p>
              <b>Фактичний час:</b> рахує розминку, основну частину та заминку (працює навіть при вимкненому екрані) + має великий таймер відпочинку між підходами зі звуком за 5 сек до кінця.
            </p>
            <p className="mt-1">
              <b>Табата:</b> інтервальний таймер (робота / відпочинок / цикли) зі звуковими сигналами за 3-2-1 секунду.
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">5. Харчування та КБЖУ</div>
            <p>
              Модуль можна увімкнути або вимкнути перемикачем угорі вкладки. Розраховує норму для дня відпочинку та дня тренування, підтримує власну базу продуктів, пошук за штрих-кодом/назвою та ручне внесення.
            </p>
          </div>

          <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
            <div className="font-bold text-amber-900 mb-1">6. Резервне копіювання (Бекап)</div>
            <p className="mb-1.5">
              Усі дані зберігаються <b>тільки в пам'яті вашого телефону</b> без серверів і реєстрації. Якщо очистити кеш браузера або видалити іконку — історія зітреться.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950">
              <li>
                <b>Зберегти копію:</b> натисніть <b>«Вивантажити бекап»</b> у цьому розділі. Збережеться файл <code>w_jornal_backup_РРРР-ММ-ДД.json</code>.
              </li>
              <li>
                <b>Відновити базу:</b> натисніть <b>«Відновлення з файлу JSON»</b> та оберіть збережений файл.
              </li>
              <li>
                <b>Аналіз прогресу:</b> блок <b>CSV</b> вивантажує таблицю для Excel або копіює текстовий звіт.
              </li>
            </ul>
          </div>
        </div>

        <button onClick={onClose} className="w-full mt-5 bg-blue-600 text-white py-3 rounded-xl font-bold shadow-sm">
          Зрозуміло
        </button>
      </div>
    </div>
  );
}

function DataSync() {
  const { nutritionEnabled, toggleNutritionEnabled, nutritionProfile, updateNutritionProfile } = useNutrition();
  const [csvPeriod, setCsvPeriod] = useState<'all' | '30' | '7'>('all');
  const [copyStatus, setCopyStatus] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const parseBreakdown = (noteText: string) => {
    const start = noteText.indexOf('[Розминка:');
    const end = start >= 0 ? noteText.indexOf(']', start) : -1;
    if (start < 0 || end < 0) return { warmup: '', main: '', cooldown: '', cleanNote: noteText.trim() };
    const inside = noteText.slice(start + 1, end);
    const parts = inside.split('|').map(p => p.trim());
    const getVal = (s?: string) => (s && s.includes(':') ? s.split(':').slice(1).join(':').trim() : '');
    const cleanNote = (noteText.slice(0, start) + ' ' + noteText.slice(end + 1)).trim();
    return { warmup: getVal(parts[0]), main: getVal(parts[1]), cooldown: getVal(parts[2]), cleanNote };
  };

  const buildAnalysisCSV = async () => {
    const history = await db.history.toArray();
    const exercises = await db.exercises.toArray();
    const workouts = await db.workouts.toArray();
    let filtered = history.sort((a, b) => a.date.localeCompare(b.date));
    if (csvPeriod !== 'all') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(csvPeriod));
      filtered = filtered.filter(h => h.date >= getLocalDateString(cutoff));
    }
    const nl = String.fromCharCode(10);
    const cr = String.fromCharCode(13);
    const esc = (val: string | number | undefined) => {
      const s = String(val ?? '').split(cr).join('').split(nl).join(' ').split('"').join('""');
      return `"${s}"`;
    };
    const header = ['Дата', 'Тренування', "Група м'язів", 'Загальний час', 'Розминка', 'Основна', 'Заминка', 'Вправа', 'Вага', 'Еспандер', 'Повтори', 'Примітка'];
    const rows: string[] = [header.map(esc).join(',')];
    for (const h of filtered) {
      const w = workouts.find(x => x.id === h.workoutId || x.name === h.workoutName);
      const { warmup, main, cooldown, cleanNote } = parseBreakdown(h.note || '');
      const items = h.items && h.items.length > 0 ? h.items : [{ exerciseId: '', weight: '', band: '', reps: '', note: '' }];
      for (const item of items) {
        const ex = exercises.find(e => e.id === item.exerciseId);
        rows.push([
          h.date,
          h.workoutName,
          w?.muscle || 'Загальна',
          formatDuration(h.duration),
          warmup,
          main,
          cooldown,
          item.exNameSnapshot || ex?.name || '',
          item.weight,
          item.band,
          item.reps,
          cleanNote
        ].map(esc).join(','));
      }
    }
    return rows.join(nl);
  };

  const downloadCSV = async () => {
    const csv = await buildAnalysisCSV();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `w_jornal_analysis_${getLocalDateString(new Date())}.csv`;
    a.click();
  };

  const copyCSV = async () => {
    const csv = await buildAnalysisCSV();
    try {
      await navigator.clipboard.writeText(csv);
      setCopyStatus('Скопійовано! Можна вставляти в чат.');
      setTimeout(() => setCopyStatus(''), 3000);
    } catch {
      alert('Не вдалося скопіювати автоматично. Скористайтесь кнопкою «Завантажити CSV».');
    }
  };

  const exportData = async () => {
    const data = {
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      scheduled: await db.scheduled.toArray(),
      history: await db.history.toArray(),
      foods: await db.foods.toArray(),
      foodLogs: await db.foodLogs.toArray(),
      muscleGroups: loadStoredMuscleGroups(),
      nutritionEnabled,
      nutritionProfile
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `w_jornal_backup_${getLocalDateString(new Date())}.json`;
    a.click();
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (!Array.isArray(data.exercises) || !Array.isArray(data.workouts)) {
          alert('Невірний формат файлу бекапу.');
          return;
        }
        if (!window.confirm('Замінити всі поточні дані на дані з файлу?')) return;
        if (Array.isArray(data.muscleGroups)) saveStoredMuscleGroups(data.muscleGroups);
        if (typeof data.nutritionEnabled === 'boolean') toggleNutritionEnabled(data.nutritionEnabled);
        if (data.nutritionProfile && typeof data.nutritionProfile === 'object') updateNutritionProfile(data.nutritionProfile);

        await db.transaction('rw', db.exercises, db.workouts, db.scheduled, db.history, db.foods, db.foodLogs, async () => {
          await db.exercises.clear();
          await db.workouts.clear();
          await db.scheduled.clear();
          await db.history.clear();
          await db.foods.clear();
          await db.foodLogs.clear();
          await db.exercises.bulkAdd(data.exercises);
          await db.workouts.bulkAdd(data.workouts);
          if (Array.isArray(data.scheduled)) await db.scheduled.bulkAdd(data.scheduled);
          if (Array.isArray(data.history)) await db.history.bulkAdd(data.history);
          if (Array.isArray(data.foods)) await db.foods.bulkAdd(data.foods);
          if (Array.isArray(data.foodLogs)) await db.foodLogs.bulkAdd(data.foodLogs);
        });
        alert('Дані успішно відновлено!');
        window.location.reload();
      } catch {
        alert('Помилка читання файлу');
      }
    };
    reader.readAsText(file);
  };

  const clearPhone = async () => {
    if (window.confirm('УВАГА! Всі локальні дані будуть видалені. Ви зробили бекап?')) {
      await db.delete();
      alert('Телефон очищено.');
      window.location.reload();
    }
  };

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-2xl font-bold">Дані та Бекап</h2>
        <button
          onClick={() => setShowGuide(true)}
          className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          📖 Інструкція
        </button>
      </div>

      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm">
          <h3 className="font-bold text-blue-800 mb-2">Аналіз тренувань (CSV)</h3>
          <select value={csvPeriod} onChange={e => setCsvPeriod(e.target.value as any)} className="w-full p-2.5 border rounded-lg mb-3 bg-gray-50 text-sm font-medium">
            <option value="all">За весь час</option>
            <option value="30">За останні 30 днів</option>
            <option value="7">За останні 7 днів</option>
          </select>
          <div className="flex gap-2">
            <button onClick={downloadCSV} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold text-sm flex items-center justify-center gap-1.5">
              <Download size={16} /> Завантажити CSV
            </button>
            <button onClick={copyCSV} className="flex-1 bg-blue-50 text-blue-700 py-3 rounded-lg font-bold text-sm border border-blue-200 flex items-center justify-center gap-1.5">
              <Copy size={16} /> Скопіювати звіт
            </button>
          </div>
          {copyStatus && <div className="text-xs text-green-600 font-bold mt-2 text-center">{copyStatus}</div>}
        </div>

        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h3 className="font-bold mb-2">Експорт (Повний бекап JSON)</h3>
          <button onClick={exportData} className="w-full bg-gray-800 text-white py-3 rounded-lg font-bold">Вивантажити бекап</button>
        </div>

        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h3 className="font-bold mb-2">Відновлення з файлу JSON</h3>
          <input type="file" accept=".json" onChange={importData} className="w-full text-sm" />
        </div>

        <div className="bg-red-50 p-4 rounded-xl border border-red-200 mt-6">
          <h3 className="font-bold text-red-700 mb-2">Небезпечна зона</h3>
          <button onClick={clearPhone} className="w-full bg-red-600 text-white py-3 rounded-lg font-bold">Очистити телефон</button>
        </div>
      </div>

      {showGuide && <UserGuideModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}

// ==========================================
// 10. НАВІГАЦІЯ ТА ІНІЦІАЛІЗАЦІЯ
// ==========================================
export default function App() {
  useEffect(() => {
    document.title = 'Щоденник Тренувань';
    document.documentElement.lang = 'uk';
    const initDb = async () => {
      try {
        if ((await db.exercises.count()) === 0) {
          const inserted = initialExercises.map(ex => ({ id: generateId(), ...ex }));
          await db.exercises.bulkAdd(inserted);
          await db.workouts.bulkAdd(initialWorkouts.map(w => ({
            id: generateId(), name: w.name, muscle: w.muscle, note: '',
            items: w.exercises.map(exName => ({ exerciseId: inserted.find(e => e.name === exName)?.id || '', weight: '', band: '', reps: '', note: '' })).filter(it => it.exerciseId !== '')
          })));
        }
      } catch (err) {
        console.error('Помилка ініціалізації БД:', err);
      }
    };
    initDb();
  }, []);

  return (
    <ErrorBoundary>
      <NutritionProvider>
        <BrowserRouter basename="/w_jornal">
          <TimerProvider>
            <div className="min-h-screen bg-gray-50 font-sans">
              <Routes>
                <Route path="/" element={<CalendarView />} />
                <Route path="/workouts" element={<Workouts />} />
                <Route path="/exercises" element={<Exercises />} />
                <Route path="/timer" element={<Timers />} />
                <Route path="/nutrition" element={<NutritionView />} />
                <Route path="/data" element={<DataSync />} />
              </Routes>
              <nav className="fixed bottom-0 w-full bg-white border-t flex justify-between px-1 py-3 pb-6 shadow-[0_-5px_15px_-10px_rgba(0,0,0,0.1)] z-50">
                <NavLink to="/" end className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <CalendarIcon size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">План</span>
                </NavLink>
                <NavLink to="/workouts" className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <Activity size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Тренування</span>
                </NavLink>
                <NavLink to="/exercises" className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <Dumbbell size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Вправи</span>
                </NavLink>
                <NavLink to="/timer" className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <TimerIcon size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Таймер</span>
                </NavLink>
                <NavLink to="/nutrition" className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <Utensils size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Харчування</span>
                </NavLink>
                <NavLink to="/data" className={({ isActive }) => `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>
                  <Settings size={20} /><span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Дані</span>
                </NavLink>
              </nav>
            </div>
          </TimerProvider>
        </BrowserRouter>
      </NutritionProvider>
    </ErrorBoundary>
  );
}
