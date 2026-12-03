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
// 1. БАЗА ДАНИХ, НАЛАШТУВАННЯ КБЖУ ТА УТИЛІТИ
// ==========================================
export interface Exercise {
  id: string;
  name: string;
  category: string;
  muscle?: string;
}

export interface WorkoutItem {
  exerciseId: string;
  weight: string;
  band: string;
  reps: string;
  note: string;
  exNameSnapshot?: string;
  exMuscleSnapshot?: string;
}

export interface Workout {
  id: string;
  name: string;
  muscle?: string;
  items: WorkoutItem[];
  note: string;
}

export interface Scheduled {
  id: string;
  date: string;
  workoutId: string;
  name?: string;
  items?: WorkoutItem[];
  isCompleted: boolean;
}

export interface History {
  id: string;
  date: string;
  workoutId?: string;
  workoutName: string;
  duration: number;
  items: WorkoutItem[];
  note?: string;
}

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
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorage = (key: string, val: string) => {
  try {
    localStorage.setItem(key, val);
  } catch {}
};

const loadNutritionEnabled = (): boolean => {
  const raw = safeGetStorage(NUTRITION_ENABLED_KEY);
  return raw === null ? true : raw === 'true';
};

const saveNutritionEnabled = (enabled: boolean) => {
  safeSetStorage(NUTRITION_ENABLED_KEY, String(enabled));
};

const loadNutritionProfile = (): NutritionProfile => {
  try {
    const raw = safeGetStorage(NUTRITION_PROFILE_KEY);
    if (raw) return { ...DEFAULT_NUTRITION_PROFILE, ...JSON.parse(raw) };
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
  const safeWeight = Math.max(30, Number(profile.weight) || 70);
  const safeHeight = Math.max(120, Number(profile.height) || 175);
  const safeAge = Math.max(12, Number(profile.age) || 30);
  const safeActivity = Number(profile.activity) || 1.375;

  const sexOffset = profile.sex === 'male' ? 5 : -161;
  const bmr = Math.round(10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + sexOffset);
  const tdee = bmr * safeActivity;

  const goalFactor = profile.goal === 'cut' ? 0.85 : profile.goal === 'bulk' ? 1.15 : 1.0;
  const restKcal = Math.max(1100, Math.round(tdee * goalFactor));
  const bonus = Math.max(0, Number(profile.workoutBonusKcal) || 0);
  const workoutKcal = restKcal + bonus;
  const targetKcal = isTrainingDay ? workoutKcal : restKcal;

  const proteinRate = Math.max(0.8, Math.min(3.5, Number(profile.proteinPerKg) || 1.8));
  const protein = Math.round(safeWeight * proteinRate);
  const fat = Math.max(25, Math.round(safeWeight * 0.9));
  const carbs = Math.max(0, Math.round((targetKcal - protein * 4 - fat * 9) / 4));

  return { bmr, restKcal, workoutKcal, targetKcal, protein, fat, carbs, isTrainingDay };
}

interface NutritionContextValue {
  nutritionEnabled: boolean;
  toggleNutritionEnabled: (val?: boolean) => void;
  nutritionProfile: NutritionProfile;
  updateNutritionProfile: (next: NutritionProfile) => void;
}

const NutritionContext = createContext<NutritionContextValue | null>(null);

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
    saveNutritionProfile(next);
    setNutritionProfile(next);
  };

  return (
    <NutritionContext.Provider
      value={{ nutritionEnabled, toggleNutritionEnabled, nutritionProfile, updateNutritionProfile }}
    >
      {children}
    </NutritionContext.Provider>
  );
}

function useNutritionSettings(): NutritionContextValue {
  const ctx = useContext(NutritionContext);
  if (!ctx) {
    return {
      nutritionEnabled: loadNutritionEnabled(),
      toggleNutritionEnabled: saveNutritionEnabled,
      nutritionProfile: loadNutritionProfile(),
      updateNutritionProfile: saveNutritionProfile
    };
  }
  return ctx;
}

const loadStoredMuscleGroups = (): string[] => {
  try {
    const raw = safeGetStorage(MUSCLE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p) && p.length > 0) return p;
    }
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
    return () => {
      window.removeEventListener('muscle-groups-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const allGroups = useMemo(() => {
    const set = new Set<string>(groups);
    exercises?.forEach(e => {
      if (e.muscle?.trim()) set.add(e.muscle.trim());
    });
    workouts?.forEach(w => {
      if (w.muscle?.trim()) set.add(w.muscle.trim());
    });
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
    for (const ex of (await db.exercises.toArray()).filter(e => e.muscle === oldName)) {
      await db.exercises.update(ex.id, { muscle: t });
    }
    for (const w of (await db.workouts.toArray()).filter(w => w.muscle === oldName)) {
      await db.workouts.update(w.id, { muscle: t });
    }
    setGroups(saveStoredMuscleGroups(allGroups.map(g => (g === oldName ? t : g))));
  };

  const deleteGroup = async (name: string) => {
    const rem = allGroups.filter(g => g !== name);
    const fallback = rem.includes('Загальна') ? 'Загальна' : rem[0] || 'Загальна';
    for (const ex of (await db.exercises.toArray()).filter(e => e.muscle === name)) {
      await db.exercises.update(ex.id, { muscle: fallback });
    }
    for (const w of (await db.workouts.toArray()).filter(w => w.muscle === name)) {
      await db.workouts.update(w.id, { muscle: fallback });
    }
    setGroups(saveStoredMuscleGroups(rem.length > 0 ? rem : ['Загальна']));
  };

  return { muscleGroups: allGroups, addGroup, renameGroup, deleteGroup };
}

function MuscleGroupsManagerModal({ onClose }: { onClose: () => void }) {
  const { muscleGroups, addGroup, renameGroup, deleteGroup } = useMuscleGroups();
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [editingGroupVal, setEditingGroupVal] = useState('');

  const handleAdd = () => {
    if (!newGroupName.trim()) return;
    addGroup(newGroupName);
    setNewGroupName('');
  };

  const handleRename = async (oldName: string) => {
    if (!editingGroupVal.trim()) return;
    await renameGroup(oldName, editingGroupVal);
    setEditingGroup(null);
    setEditingGroupVal('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end justify-center z-[130] p-2 pb-20">
      <div className="bg-white w-full max-w-md rounded-2xl p-4 shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex justify-between items-center mb-3 border-b pb-2 shrink-0">
          <h3 className="font-bold text-lg">{"Керування групами м'язів"}</h3>
          <button type="button" onClick={onClose} className="text-gray-400 bg-gray-100 rounded-full p-1">
            <X size={20} />
          </button>
        </div>

        <div className="flex gap-2 mb-3 shrink-0">
          <input
            value={newGroupName}
            onChange={e => setNewGroupName(e.target.value)}
            placeholder="Нова група (напр. Прес)..."
            className="flex-1 p-2.5 border rounded-lg bg-gray-50 text-sm font-medium"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="px-4 bg-blue-600 text-white rounded-lg font-bold text-xs"
          >
            Додати
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto flex-1">
          {muscleGroups.map(g => (
            <div key={g} className="flex items-center justify-between p-2.5 bg-gray-50 border rounded-xl gap-2">
              {editingGroup === g ? (
                <>
                  <input
                    value={editingGroupVal}
                    onChange={e => setEditingGroupVal(e.target.value)}
                    className="flex-1 p-1.5 border rounded bg-white text-sm font-medium"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleRename(g)}
                    className="p-2 bg-green-600 text-white rounded-lg"
                  >
                    <Save size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGroup(null)}
                    className="p-2 bg-gray-200 text-gray-700 rounded-lg"
                  >
                    <X size={15} />
                  </button>
                </>
              ) : (
                <>
                  <span className="font-bold text-sm text-gray-800">{g}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroup(g);
                        setEditingGroupVal(g);
                      }}
                      className="p-2 text-gray-500 bg-white border rounded-lg"
                    >
                      <Edit2 size={15} />
                    </button>
                    {muscleGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Видалити групу «${g}»?`)) deleteGroup(g);
                        }}
                        className="p-2 text-red-500 bg-red-50 rounded-lg"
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

function MuscleGroupField({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const { muscleGroups, addGroup } = useMuscleGroups();
  const [adding, setAdding] = useState(false);
  const [customVal, setCustomVal] = useState('');
  const [managerOpen, setManagerOpen] = useState(false);

  const handleConfirm = () => {
    const trimmed = customVal.trim();
    if (trimmed) {
      addGroup(trimmed);
      onChange(trimmed);
    }
    setCustomVal('');
    setAdding(false);
  };

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1.5">
        <label className="text-[11px] font-bold text-gray-500 uppercase">{"Група м'язів"}</label>
        {!adding && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="text-xs font-bold text-blue-600 flex items-center gap-1 bg-blue-50 px-2 py-0.5 rounded"
            >
              <Plus size={13} /> Нова
            </button>
            <button
              type="button"
              onClick={() => setManagerOpen(true)}
              className="text-xs font-bold text-gray-600 flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded border border-gray-200"
            >
              <Edit2 size={12} /> Редагувати
            </button>
          </div>
        )}
      </div>
      {adding ? (
        <div className="flex gap-1.5">
          <input
            value={customVal}
            onChange={e => setCustomVal(e.target.value)}
            placeholder="Назва (напр. Прес, Литкові)..."
            className="flex-1 p-2.5 border border-blue-400 rounded-lg bg-white text-sm font-medium outline-none"
            autoFocus
          />
          <button
            type="button"
            onClick={handleConfirm}
            className="px-3.5 bg-blue-600 text-white rounded-lg font-bold text-xs"
          >
            ОК
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setCustomVal('');
            }}
            className="px-2.5 bg-gray-100 text-gray-600 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {muscleGroups.map(m => (
            <button
              key={m}
              type="button"
              onClick={() => onChange(m)}
              className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                value === m
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-gray-50 text-gray-700 border-gray-200 active:bg-gray-200'
              }`}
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

const generateId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const formatDuration = (secs: number) =>
  !secs || secs <= 0
    ? '--:--'
    : `${Math.floor(secs / 60)}:${Math.floor(secs % 60).toString().padStart(2, '0')}`;

const getLocalDateString = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getMondayOfWeek = (d: Date) => {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7));
  return r;
};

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
  {
    name: 'МИНОТАВР',
    muscle: 'Загальна',
    exercises: [
      'ГОБЛЕТ-присидання',
      'ПРОТЯЖКА до подборіддя',
      'МАХИ 2 руками',
      'ТЯГА В НАКЛОНІ до поясу',
      'СТАНОВА ТЯГА з гірею'
    ]
  },
  { name: 'НОГИ', muscle: 'Ноги', exercises: ['ПРИСІДАННЯ з ЕСПАНДЕРОМ'] },
  { name: 'ДРАБИНА з ГИРЕЮ', muscle: 'Груди', exercises: ['ВІДЖИМАННЯ'] },
  { name: 'ТРАСТЕР', muscle: 'Загальна', exercises: ['ТРАСТЕР з еспандером'] },
  { name: 'БРУСИ', muscle: 'Груди', exercises: ['ВІДЖИМАННЯ на брусах'] },
  {
    name: 'ДЕЛЬТИ',
    muscle: 'Плечі',
    exercises: [
      'ПРОТЯЖКА до подборіддя еспандер',
      'ЖИМ ЕСПАНДЕРА над головою',
      'РОЗВЕДЕННЯ ЕСПАНДЕРА В СТОРОНИ',
      'ПІДНЯТТЯ ЕСПАНДЕРА з ротацією',
      'РОЗВЕДЕННЯ ЕСПАНДЕРА однією рукою',
      'РОЗВЕДЕННЯ ЕСПАНДЕРА перед собою',
      'ТЯГА В НАКЛОНІ на задню дельту'
    ]
  },
  {
    name: 'СПИНА',
    muscle: 'Спина',
    exercises: [
      'ПІДТЯГУВАННЯ',
      'ПІДТЯГУВАННЯ З ЕСПАНДЕРОМ',
      'ТЯГА В НАКЛОНІ еспандера зворотнім хватом',
      'ШРАГИ З ЕСПАНДЕРОМ',
      'СТАНОВА ТЯГА з еспандером'
    ]
  }
];

// ==========================================
// 2. УНІВЕРСАЛЬНИЙ МОДАЛЬНИЙ ПОШУК / СТВОРЕННЯ ВПРАВИ
// ==========================================
function ExercisePickerModal({
  exercises,
  onSelect,
  onClose
}: {
  exercises: Exercise[];
  onSelect: (ex: Exercise) => void;
  onClose: () => void;
}) {
  const { muscleGroups } = useMuscleGroups();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState(muscleGroups[0] || 'Загальна');

  const filtered = exercises
    .filter(
      e =>
        (e.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.muscle || '').toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));

  const handleCreate = async () => {
    if (!newName.trim()) return;
    const created: Exercise = {
      id: generateId(),
      name: newName.trim(),
      category: 'Користувацькі',
      muscle: newMuscle
    };
    await db.exercises.add(created);
    onSelect(created);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end z-[120] pb-20">
      <div className="bg-white w-full rounded-t-2xl p-4 h-[80vh] flex flex-col">
        <div className="flex justify-between items-center mb-3 border-b pb-2 shrink-0">
          <h3 className="font-bold text-lg">{creating ? 'Нова вправа в довідник' : 'Оберіть вправу'}</h3>
          <button type="button" onClick={onClose} className="text-gray-400 bg-gray-100 rounded-full p-1">
            <X size={20} />
          </button>
        </div>
        {creating ? (
          <div className="space-y-3 pt-2 overflow-y-auto flex-1">
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Назва вправи..."
              className="w-full p-3 border rounded-lg bg-gray-50 font-medium"
              autoFocus
            />
            <MuscleGroupField value={newMuscle} onChange={setNewMuscle} />
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg font-bold"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={handleCreate}
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold"
              >
                Зберегти і додати
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3 shrink-0 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={18} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Пошук (назва або група)..."
                className="w-full p-2 pl-10 border rounded-lg bg-gray-50"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setNewName(search.trim());
                setCreating(true);
              }}
              className="w-full mb-3 py-2.5 bg-blue-50 text-blue-600 rounded-lg font-bold border border-dashed border-blue-300 flex items-center justify-center gap-2 shrink-0 text-sm"
            >
              <Plus size={18} /> {search.trim() ? `Створити «${search.trim()}»` : 'Створити нову вправу'}
            </button>
            <div className="space-y-2 overflow-y-auto flex-1 pb-4">
              {filtered.map(ex => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onSelect(ex)}
                  className="w-full text-left p-3 bg-gray-50 border rounded-lg font-medium active:bg-gray-200 flex justify-between items-center"
                >
                  <span className="pr-2">{ex.name}</span>
                  <span className="text-[10px] text-gray-400 uppercase font-bold shrink-0">
                    {ex.muscle || 'Загальна'}
                  </span>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="text-center text-gray-400 text-sm mt-4">Нічого не знайдено</div>
              )}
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
  const [mode, setMode] = useState<'TABATA' | 'FREE'>(
    safeGetStorage('active_workout_backup') ? 'FREE' : 'TABATA'
  );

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
  }, [location.pathname, location.state, navigate, savedWorkoutData]);

  const audioCtx = useRef<AudioContext | null>(null);
  const wakeLockRef = useRef<any>(null);
  const silentOscRef = useRef<any>(null);

  const initAudio = () => {
    try {
      if (!audioCtx.current) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx.current = new AudioCtx();
      }
      if (audioCtx.current.state === 'suspended') audioCtx.current.resume();
    } catch {}
  };

  const beep = (freq = 800, dur = 0.15) => {
    try {
      initAudio();
      if (!audioCtx.current) return;
      const osc = audioCtx.current.createOscillator();
      const gain = audioCtx.current.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, audioCtx.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.current.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.current.destination);
      osc.start();
      osc.stop(audioCtx.current.currentTime + dur);
    } catch {}
  };

  const startSilent = () => {
    try {
      initAudio();
      if (!audioCtx.current || silentOscRef.current) return;
      const osc = audioCtx.current.createOscillator();
      const gain = audioCtx.current.createGain();
      osc.frequency.value = 100;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(audioCtx.current.destination);
      osc.start();
      silentOscRef.current = osc;
    } catch {}
  };

  const stopSilent = () => {
    try {
      if (silentOscRef.current) {
        silentOscRef.current.stop();
        silentOscRef.current.disconnect();
        silentOscRef.current = null;
      }
    } catch {}
  };

  const reqWL = async () => {
    try {
      if ('wakeLock' in navigator && !wakeLockRef.current) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      }
    } catch {}
  };

  const relWL = () => {
    try {
      if (wakeLockRef.current) {
        wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {}
  };

  const [workTime, setWorkTime] = useState<number | ''>(() => Number(safeGetStorage('tabata_work')) || 20);
  const [restTime, setRestTime] = useState<number | ''>(() => Number(safeGetStorage('tabata_rest')) || 10);
  const [rounds, setRounds] = useState<number | ''>(() => Number(safeGetStorage('tabata_rounds')) || 8);

  useEffect(() => {
    if (workTime !== '') safeSetStorage('tabata_work', String(workTime));
  }, [workTime]);
  useEffect(() => {
    if (restTime !== '') safeSetStorage('tabata_rest', String(restTime));
  }, [restTime]);
  useEffect(() => {
    if (rounds !== '') safeSetStorage('tabata_rounds', String(rounds));
  }, [rounds]);

  const [isRunning, setIsRunning] = useState(false);
  const [phase, setPhase] = useState<'IDLE' | 'PREP' | 'WORK' | 'REST'>('IDLE');
  const [timeLeft, setTimeLeft] = useState<number>(Number(workTime) || 20);
  const [currentRound, setCurrentRound] = useState(1);
  const tabataEndTime = useRef<number>(0);
  const lastTabataBeep = useRef<number>(0);

  const [freeTime, setFreeTime] = useState(0);
  const [freePhase, setFreePhase] = useState<'Зупинено' | 'Розминка' | 'Основна' | 'Заминка'>('Зупинено');
  const [phaseTimes, setPhaseTimes] = useState({ warmup: 0, main: 0, cooldown: 0 });
  const lastFreeTick = useRef<number>(0);

  const [freeRestTime, setFreeRestTime] = useState<number | ''>(() => Number(safeGetStorage('free_rest_time')) || 60);
  useEffect(() => {
    if (freeRestTime !== '') safeSetStorage('free_rest_time', String(freeRestTime));
  }, [freeRestTime]);

  const [freeRestTimeLeft, setFreeRestTimeLeft] = useState<number>(60);
  const [isFreeResting, setIsFreeResting] = useState(false);
  const freeRestEndTime = useRef<number>(0);
  const lastFreeRestBeep = useRef<number>(0);

  const [showTimeEdit, setShowTimeEdit] = useState(false);
  const [editTimes, setEditTimes] = useState({ wm: 0, ws: 0, mm: 0, ms: 0, cm: 0, cs: 0 });
  const [workoutNote, setWorkoutNote] = useState('');
  const [showFinishAddEx, setShowFinishAddEx] = useState(false);

  const activeName =
    savedWorkoutData?.plan?.name || savedWorkoutData?.workout?.name || 'Вільне тренування';

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && (isRunning || freePhase !== 'Зупинено')) {
        reqWL();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [isRunning, freePhase]);

  useEffect(() => {
    if (!isRunning && phase === 'IDLE') setTimeLeft(Number(workTime) || 20);
  }, [workTime, isRunning, phase]);

  useEffect(() => {
    let t: number;
    const sw = Number(workTime) || 20;
    const sr = Number(restTime) || 10;
    const rnd = Number(rounds) || 8;
    if (isRunning) {
      t = window.setInterval(() => {
        const rem = Math.ceil((tabataEndTime.current - Date.now()) / 1000);
        if (rem <= 3 && rem > 0 && lastTabataBeep.current !== rem) {
          beep(800, 0.1);
          lastTabataBeep.current = rem;
        }
        if (rem <= 0) {
          lastTabataBeep.current = 0;
          if (phase === 'PREP') {
            setPhase('WORK');
            beep(1200, 0.5);
            tabataEndTime.current = Date.now() + sw * 1000;
          } else if (phase === 'WORK') {
            if (currentRound >= rnd) {
              setIsRunning(false);
              setPhase('IDLE');
              beep(400, 1);
              relWL();
              stopSilent();
            } else {
              setPhase('REST');
              beep(1200, 0.5);
              tabataEndTime.current = Date.now() + sr * 1000;
            }
          } else if (phase === 'REST') {
            setPhase('WORK');
            setCurrentRound(r => r + 1);
            beep(1200, 0.5);
            tabataEndTime.current = Date.now() + sw * 1000;
          }
        } else {
          setTimeLeft(rem);
        }
      }, 100);
    }
    return () => clearInterval(t);
  }, [isRunning, phase, currentRound, rounds, workTime, restTime]);

  const toggleTabata = () => {
    initAudio();
    if (!isRunning && phase === 'IDLE') {
      reqWL();
      startSilent();
      setPhase('PREP');
      setCurrentRound(1);
      tabataEndTime.current = Date.now() + 5000;
    } else if (!isRunning) {
      reqWL();
      startSilent();
      tabataEndTime.current = Date.now() + timeLeft * 1000;
    } else {
      relWL();
      stopSilent();
    }
    setIsRunning(!isRunning);
  };

  const resetTabata = () => {
    setPhase('IDLE');
    setIsRunning(false);
    relWL();
    stopSilent();
  };

  useEffect(() => {
    let t: number;
    if (freePhase !== 'Зупинено') {
      lastFreeTick.current = Date.now();
      t = window.setInterval(() => {
        const now = Date.now();
        const d = (now - lastFreeTick.current) / 1000;
        lastFreeTick.current = now;
        setFreeTime(p => p + d);
        setPhaseTimes(p =>
          freePhase === 'Розминка'
            ? { ...p, warmup: p.warmup + d }
            : freePhase === 'Основна'
            ? { ...p, main: p.main + d }
            : { ...p, cooldown: p.cooldown + d }
        );
      }, 1000);
    }
    return () => clearInterval(t);
  }, [freePhase]);

  useEffect(() => {
    let t: number;
    if (isFreeResting) {
      t = window.setInterval(() => {
        const rem = Math.ceil((freeRestEndTime.current - Date.now()) / 1000);
        if (rem <= 5 && rem > 0 && lastFreeRestBeep.current !== rem) {
          beep(800, 0.1);
          lastFreeRestBeep.current = rem;
        }
        if (rem <= 0) {
          beep(1200, 0.5);
          setIsFreeResting(false);
          lastFreeRestBeep.current = 0;
        } else {
          setFreeRestTimeLeft(rem);
        }
      }, 100);
    }
    return () => clearInterval(t);
  }, [isFreeResting]);

  const toggleFreeRest = () => {
    initAudio();
    if (!isFreeResting) {
      const s = Number(freeRestTime) || 60;
      setFreeRestTimeLeft(s);
      freeRestEndTime.current = Date.now() + s * 1000;
      setIsFreeResting(true);
    } else {
      setIsFreeResting(false);
    }
  };

  const startFreePhase = (np: 'Розминка' | 'Основна' | 'Заминка') => {
    initAudio();
    reqWL();
    startSilent();
    setFreePhase(np);
  };

  const initiateStopFreeWorkout = () => {
    initAudio();
    relWL();
    stopSilent();
    setIsFreeResting(false);
    setFreePhase('Зупинено');
    if (savedWorkoutData) {
      setEditTimes({
        wm: Math.floor(phaseTimes.warmup / 60),
        ws: Math.floor(phaseTimes.warmup % 60),
        mm: Math.floor(phaseTimes.main / 60),
        ms: Math.floor(phaseTimes.main % 60),
        cm: Math.floor(phaseTimes.cooldown / 60),
        cs: Math.floor(phaseTimes.cooldown % 60)
      });
      setShowTimeEdit(true);
    } else {
      setFreeTime(0);
      setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 });
    }
  };

  const clearActiveWorkout = () => {
    if (!window.confirm('Скасувати поточне тренування?')) return;
    localStorage.removeItem('active_workout_backup');
    setSavedWorkoutData(null);
    setFreeTime(0);
    setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 });
    setFreePhase('Зупинено');
    navigate('/');
  };

  const updateFinishItem = (idx: number, field: keyof WorkoutItem, val: string) => {
    const n = finishItems.map(i => ({ ...i }));
    n[idx] = { ...n[idx], [field]: val };
    setFinishItems(n);
  };

  const saveFinalFreeWorkout = async () => {
    const fw = editTimes.wm * 60 + editTimes.ws;
    const fm = editTimes.mm * 60 + editTimes.ms;
    const fc = editTimes.cm * 60 + editTimes.cs;
    const breakdown = `[Розминка: ${formatDuration(fw)} | Основна: ${formatDuration(fm)} | Заминка: ${formatDuration(fc)}]`;
    const allExs = await db.exercises.toArray();
    const snapItems = finishItems.map(it => {
      const ex = allExs.find(e => e.id === it.exerciseId);
      return { ...it, exNameSnapshot: ex?.name, exMuscleSnapshot: ex?.muscle };
    });
    const finalNote = workoutNote.trim()
      ? [workoutNote.trim(), breakdown].join(String.fromCharCode(10, 10))
      : breakdown;
    await db.history.add({
      id: generateId(),
      date: savedWorkoutData?.plan?.date || getLocalDateString(new Date()),
      workoutId: savedWorkoutData?.plan?.workoutId || savedWorkoutData?.workout?.id,
      workoutName: activeName,
      duration: fw + fm + fc,
      items: snapItems,
      note: finalNote
    });
    if (savedWorkoutData?.plan?.id) await db.scheduled.delete(savedWorkoutData.plan.id);
    localStorage.removeItem('active_workout_backup');
    setSavedWorkoutData(null);
    setFreeTime(0);
    setPhaseTimes({ warmup: 0, main: 0, cooldown: 0 });
    setWorkoutNote('');
    setShowTimeEdit(false);
    navigate('/');
  };

  return (
    <TimerContext.Provider
      value={{
        mode,
        setMode,
        savedWorkoutData,
        activeName,
        workTime,
        setWorkTime,
        restTime,
        setRestTime,
        rounds,
        setRounds,
        isRunning,
        phase,
        timeLeft,
        currentRound,
        toggleTabata,
        resetTabata,
        freeTime,
        freePhase,
        phaseTimes,
        freeRestTime,
        setFreeRestTime,
        freeRestTimeLeft,
        isFreeResting,
        toggleFreeRest,
        startFreePhase,
        initiateStopFreeWorkout,
        clearActiveWorkout,
        showTimeEdit,
        setShowTimeEdit,
        editTimes,
        setEditTimes,
        finishItems,
        setFinishItems,
        updateFinishItem,
        workoutNote,
        setWorkoutNote,
        saveFinalFreeWorkout,
        showFinishAddEx,
        setShowFinishAddEx
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

// ==========================================
// 4. КАЛЕНДАР (ТАБЛИЦЯ 7 ДНІВ + КАРТКА ДНЯ + ФАКТ/ПЛАН КБЖУ + МІСЯЦЬ)
// ==========================================
function CalendarView() {
  const navigate = useNavigate();
  const { nutritionEnabled, nutritionProfile } = useNutritionSettings();
  const nowObj = new Date();
  const todayStr = getLocalDateString(nowObj);
  const currentRealMonth = nowObj.getMonth();
  const currentRealYear = nowObj.getFullYear();

  const [view, setView] = useState<'matrix' | 'month'>('matrix');
  const [dayOffset, setDayOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [monthStartMonday, setMonthStartMonday] = useState<Date>(() =>
    getMondayOfWeek(new Date(currentRealYear, currentRealMonth, 1))
  );

  const scheduled = useLiveQuery(() => db.scheduled.toArray());
  const historyData = useLiveQuery(() => db.history.toArray());
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const selectedDayFoodLogs = useLiveQuery(
    () => (nutritionEnabled ? db.foodLogs.where('date').equals(selectedDate).toArray() : Promise.resolve([])),
    [nutritionEnabled, selectedDate]
  );

  const [planModalDate, setPlanModalDate] = useState<string | null>(null);
  const [dayDetailsDate, setDayDetailsDate] = useState<string | null>(null);
  const [activePlanAction, setActivePlanAction] = useState<Scheduled | null>(null);
  const [activeHistoryAction, setActiveHistoryAction] = useState<History | null>(null);
  const [planSetup, setPlanSetup] = useState<{
    date: string;
    baseWorkoutId: string;
    editName: string;
    editItems: WorkoutItem[];
    showAddEx: boolean;
  } | null>(null);
  const [planNote, setPlanNote] = useState('');

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!activePlanAction) setPlanNote('');
  }, [activePlanAction]);

  const visibleDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset + i - 5);
    return d;
  });
  const visibleDateStrings = visibleDays.map(getLocalDateString);

  const sixWeeks: Date[][] = Array.from({ length: 6 }).map((_, w) =>
    Array.from({ length: 7 }).map((__, d) => {
      const dt = new Date(monthStartMonday);
      dt.setDate(monthStartMonday.getDate() + w * 7 + d);
      return dt;
    })
  );
  const midDate = sixWeeks[2][3];
  const primaryMonth = midDate.getMonth();
  const primaryYear = midDate.getFullYear();

  const shiftMonthWeeks = (weeksDelta: number) =>
    setMonthStartMonday(prev => {
      const n = new Date(prev);
      n.setDate(n.getDate() + weeksDelta * 7);
      return n;
    });

  const onMatrixTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onMatrixTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const shift = Math.min(7, Math.max(1, Math.round(Math.abs(dx) / 55)));
      setDayOffset(p => p + (dx < 0 ? shift : -shift));
    }
  };

  const onMonthTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onMonthTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      const weeksShift = Math.min(4, Math.max(1, Math.round(Math.abs(dy) / 70)));
      shiftMonthWeeks(dy < 0 ? weeksShift : -weeksShift);
    }
  };

  const initiatePlanSetup = (date: string, w: Workout) => {
    setSelectedDate(date);
    setPlanSetup({
      date,
      baseWorkoutId: w.id,
      editName: w.name,
      editItems: (w.items || []).map(i => ({ ...i })),
      showAddEx: false
    });
  };

  const savePlanSetup = async () => {
    if (!planSetup) return;
    await db.scheduled.add({
      id: generateId(),
      date: planSetup.date,
      workoutId: planSetup.baseWorkoutId,
      name: planSetup.editName,
      items: planSetup.editItems,
      isCompleted: false
    });
    setPlanSetup(null);
  };

  const handleMarkDone = async (plan: Scheduled) => {
    const w = workouts?.find(x => x.id === plan.workoutId);
    const items = (plan.items || w?.items || []).map(it => {
      const ex = exercises?.find(e => e.id === it.exerciseId);
      return { ...it, exNameSnapshot: ex?.name, exMuscleSnapshot: ex?.muscle };
    });
    await db.history.add({
      id: generateId(),
      date: plan.date,
      workoutId: plan.workoutId,
      workoutName: plan.name || w?.name || 'Невідомо',
      duration: 0,
      items,
      note: planNote
    });
    await db.scheduled.delete(plan.id);
    setActivePlanAction(null);
  };

  const handleStart = (plan: Scheduled, workout?: Workout) => {
    const fallback: Workout = workout || {
      id: plan.workoutId,
      name: plan.name || 'Тренування',
      items: plan.items || [],
      note: ''
    };
    setActivePlanAction(null);
    navigate('/timer', { state: { plan, workout: fallback } });
  };

  const handleCellClickMatrix = (dStr: string, w: Workout, isPlanned: boolean, planObj?: Scheduled) => {
    setSelectedDate(dStr);
    if (isPlanned && planObj) setActivePlanAction(planObj);
    else initiatePlanSetup(dStr, w);
  };

  const sortedWorkouts = workouts
    ?.slice()
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));

  const activeWorkoutsInPeriod = sortedWorkouts?.filter(
    w =>
      historyData?.some(
        h => visibleDateStrings.includes(h.date) && (h.workoutId === w.id || h.workoutName === w.name)
      ) || scheduled?.some(s => visibleDateStrings.includes(s.date) && s.workoutId === w.id)
  );

  const selectedPlans = scheduled?.filter(s => s.date === selectedDate) || [];
  const selectedHists = historyData?.filter(h => h.date === selectedDate) || [];
  const isSelectedTrainingDay = selectedPlans.length > 0 || selectedHists.length > 0;

  const dayNorm = useMemo(
    () => calculateNutritionNorm(nutritionProfile, isSelectedTrainingDay),
    [nutritionProfile, isSelectedTrainingDay]
  );

  const dayEaten = useMemo(
    () =>
      (selectedDayFoodLogs || []).reduce(
        (acc, item) => ({
          kcal: acc.kcal + (Number(item.kcal) || 0),
          protein: acc.protein + (Number(item.protein) || 0),
          fat: acc.fat + (Number(item.fat) || 0),
          carbs: acc.carbs + (Number(item.carbs) || 0)
        }),
        { kcal: 0, protein: 0, fat: 0, carbs: 0 }
      ),
    [selectedDayFoodLogs]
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
          <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded">v4.3</span>
          <div className="flex bg-gray-200 rounded-lg p-0.5">
            <button
              type="button"
              className={`px-3 py-1 rounded-md text-xs font-bold ${view === 'matrix' ? 'bg-white shadow' : ''}`}
              onClick={() => setView('matrix')}
            >
              Таблиця
            </button>
            <button
              type="button"
              className={`px-3 py-1 rounded-md text-xs font-bold ${view === 'month' ? 'bg-white shadow' : ''}`}
              onClick={() => setView('month')}
            >
              Місяць
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const n = new Date();
            setDayOffset(0);
            setSelectedDate(getLocalDateString(n));
            setMonthStartMonday(getMondayOfWeek(new Date(n.getFullYear(), n.getMonth(), 1)));
          }}
          className="text-blue-600 font-bold text-xs bg-blue-50 px-3 py-1.5 rounded-lg"
        >
          Сьогодні
        </button>
      </div>

      {view === 'matrix' ? (
        <div className="space-y-2.5">
          <div
            onTouchStart={onMatrixTouchStart}
            onTouchEnd={onMatrixTouchEnd}
            className="bg-white rounded-xl shadow-sm border overflow-hidden select-none touch-pan-y"
          >
            <div className="flex justify-between items-center bg-gray-50 p-1.5 border-b">
              <button
                type="button"
                onClick={() => setDayOffset(p => p - 1)}
                className="p-1.5 text-gray-500 active:bg-gray-200 rounded"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Свайп вліво / вправо або стрілки
              </span>
              <button
                type="button"
                onClick={() => setDayOffset(p => p + 1)}
                className="p-1.5 text-gray-500 active:bg-gray-200 rounded"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="grid grid-cols-[100px_repeat(7,1fr)] border-b bg-gray-50/60">
              <div className="p-1.5 text-[10px] font-bold text-gray-400 flex items-center">ТРЕНУВАННЯ</div>
              {visibleDays.map(d => {
                const dStr = getLocalDateString(d);
                const isToday = dStr === todayStr;
                const isSelected = dStr === selectedDate;
                return (
                  <div
                    key={dStr}
                    onClick={() => setSelectedDate(dStr)}
                    className={`py-1.5 flex flex-col items-center justify-center border-l cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : isToday
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'text-gray-500'
                    }`}
                  >
                    <span className="text-[8px] uppercase">{d.toLocaleDateString('uk-UA', { weekday: 'short' })}</span>
                    <span className="text-[11px] font-bold">{d.getDate()}</span>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedDate(dStr);
                        setPlanModalDate(dStr);
                      }}
                      className={`mt-1 w-5 h-5 rounded-full flex items-center justify-center shadow-sm ${
                        isSelected ? 'bg-white text-blue-600' : 'bg-blue-100 text-blue-600'
                      }`}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                );
              })}
            </div>

            {activeWorkoutsInPeriod?.map(w => (
              <div key={w.id} className="grid grid-cols-[100px_repeat(7,1fr)] border-b last:border-0">
                <div className="p-1.5 flex flex-col justify-center bg-gray-50/30 border-r min-h-[64px]">
                  <div className="text-[9px] font-bold text-gray-400 uppercase leading-none mb-0.5">
                    {w.muscle || 'Загальна'}
                  </div>
                  <div className="text-[11px] font-bold text-gray-800 leading-tight break-words">{w.name}</div>
                </div>
                {visibleDays.map(d => {
                  const dStr = getLocalDateString(d);
                  const isToday = dStr === todayStr;
                  const isSelected = dStr === selectedDate;
                  const hist = historyData?.find(
                    h => h.date === dStr && (h.workoutId === w.id || h.workoutName === w.name)
                  );
                  const plan = scheduled?.find(s => s.date === dStr && s.workoutId === w.id);
                  const letter = (w.name || '?').trim().charAt(0).toUpperCase();
                  return (
                    <div
                      key={dStr}
                      onClick={() => {
                        if (hist) {
                          setSelectedDate(dStr);
                          setActiveHistoryAction(hist);
                        } else {
                          handleCellClickMatrix(dStr, w, !!plan, plan);
                        }
                      }}
                      className={`border-l flex items-center justify-center p-0.5 cursor-pointer h-16 transition-colors ${
                        isSelected ? 'bg-blue-50/70' : isToday ? 'bg-blue-50/20' : ''
                      }`}
                    >
                      {hist ? (
                        <div className="w-full h-full bg-green-500 text-white rounded flex flex-col items-center justify-center shadow-sm active:bg-green-600">
                          <span className="text-lg font-black leading-none">{letter}</span>
                          <span className="text-[9px] font-mono leading-none mt-1 opacity-95">
                            {formatDuration(hist.duration)}
                          </span>
                        </div>
                      ) : plan ? (
                        <div className="w-full h-full bg-blue-100 border border-blue-400 text-blue-700 rounded flex flex-col items-center justify-center">
                          <span className="text-lg font-black leading-none">{letter}</span>
                          <span className="text-[8px] font-bold uppercase leading-none mt-1">План</span>
                        </div>
                      ) : (
                        <div className="w-full h-full hover:bg-gray-100 rounded" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            {(!activeWorkoutsInPeriod || activeWorkoutsInPeriod.length === 0) && (
              <div className="p-6 text-center text-gray-400 text-xs">
                Натисніть <b>+</b> під датою, щоб запланувати перше тренування.
              </div>
            )}
          </div>

          {/* КАРТКА ОБРАНОГО ДНЯ ПІД ТАБЛИЦЕЮ */}
          <div className="bg-white rounded-xl shadow-sm border p-3 space-y-2.5">
            <div className="flex justify-between items-center">
              <div className="font-bold text-sm text-gray-800">{selectedDateFormatted}</div>
              <button
                type="button"
                onClick={() => setPlanModalDate(selectedDate)}
                className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1.5 rounded-lg flex items-center gap-1"
              >
                <Plus size={14} /> Додати
              </button>
            </div>

            {selectedPlans.length === 0 && selectedHists.length === 0 ? (
              <div className="text-xs text-gray-400 py-1">Немає запланованих чи виконаних тренувань</div>
            ) : (
              <div className="space-y-2">
                {selectedPlans.map(p => {
                  const w = workouts?.find(x => x.id === p.workoutId);
                  return (
                    <div
                      key={p.id}
                      onClick={() => setActivePlanAction(p)}
                      className="flex justify-between items-center p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl cursor-pointer active:bg-blue-100"
                    >
                      <div className="pr-2">
                        <div className="text-[10px] font-bold text-blue-600 uppercase">Заплановано</div>
                        <div className="text-xs font-bold text-gray-900">{p.name || w?.name}</div>
                      </div>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleStart(p, w);
                        }}
                        className="px-3.5 py-2 bg-green-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 shadow-sm"
                      >
                        <Play size={13} fill="currentColor" /> Старт
                      </button>
                    </div>
                  );
                })}
                {selectedHists.map(h => (
                  <div
                    key={h.id}
                    onClick={() => setActiveHistoryAction(h)}
                    className="flex justify-between items-center p-2.5 bg-green-50/70 border border-green-200 rounded-xl cursor-pointer active:bg-green-100"
                  >
                    <div>
                      <div className="text-[10px] font-bold text-green-700 uppercase">Виконано</div>
                      <div className="text-xs font-bold text-gray-900">{h.workoutName}</div>
                    </div>
                    <span className="font-mono text-xs font-bold text-green-700 bg-white px-2.5 py-1 rounded border border-green-200">
                      {formatDuration(h.duration)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {nutritionEnabled && (() => {
              const kcalPct = Math.min(
                100,
                Math.round((dayEaten.kcal / Math.max(1, dayNorm.targetKcal)) * 100)
              );
              const kcalDiff = dayNorm.targetKcal - Math.round(dayEaten.kcal);

              return (
                <div
                  onClick={() => navigate('/nutrition', { state: { date: selectedDate } })}
                  className="pt-2.5 border-t border-gray-100 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-900">
                        КБЖУ ({isSelectedTrainingDay ? 'день тренування' : 'відпочинок'})
                      </span>
                      <span className={`font-bold ${kcalDiff >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {kcalDiff >= 0 ? `Залишок: ${kcalDiff} ккал` : `Перебір: +${Math.abs(kcalDiff)} ккал`}
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-emerald-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${kcalDiff >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                        style={{ width: `${kcalPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
                      <div className="bg-white/90 rounded-lg py-1 px-1 border border-emerald-100">
                        <div className="text-gray-400 text-[9px] uppercase font-bold">Ккал</div>
                        <div className="font-mono font-bold text-gray-900">
                          {Math.round(dayEaten.kcal)}
                          <span className="text-gray-400 font-normal">/{dayNorm.targetKcal}</span>
                        </div>
                      </div>
                      <div className="bg-white/90 rounded-lg py-1 px-1 border border-emerald-100">
                        <div className="text-gray-400 text-[9px] uppercase font-bold">Білки</div>
                        <div className="font-mono font-bold text-gray-900">
                          {Math.round(dayEaten.protein)}
                          <span className="text-gray-400 font-normal">/{dayNorm.protein}г</span>
                        </div>
                      </div>
                      <div className="bg-white/90 rounded-lg py-1 px-1 border border-emerald-100">
                        <div className="text-gray-400 text-[9px] uppercase font-bold">Жири</div>
                        <div className="font-mono font-bold text-gray-900">
                          {Math.round(dayEaten.fat)}
                          <span className="text-gray-400 font-normal">/{dayNorm.fat}г</span>
                        </div>
                      </div>
                      <div className="bg-white/90 rounded-lg py-1 px-1 border border-emerald-100">
                        <div className="text-gray-400 text-[9px] uppercase font-bold">Вугл.</div>
                        <div className="font-mono font-bold text-gray-900">
                          {Math.round(dayEaten.carbs)}
                          <span className="text-gray-400 font-normal">/{dayNorm.carbs}г</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      ) : (
        <div
          onTouchStart={onMonthTouchStart}
          onTouchEnd={onMonthTouchEnd}
          className="bg-white p-3 rounded-xl shadow-sm border select-none touch-pan-x"
        >
          <div className="flex justify-between items-center mb-2.5 gap-1">
            <button
              type="button"
              onClick={() => shiftMonthWeeks(-1)}
              className="p-2 bg-gray-100 rounded-lg active:bg-gray-200"
            >
              <ChevronUp size={18} />
            </button>
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5">
                <select
                  value={primaryMonth}
                  onChange={e =>
                    setMonthStartMonday(getMondayOfWeek(new Date(primaryYear, Number(e.target.value), 1)))
                  }
                  className="bg-gray-100 font-bold text-sm px-2.5 py-1.5 rounded-lg outline-none capitalize"
                >
                  {Array.from({ length: 12 }).map((_, m) => (
                    <option key={m} value={m}>
                      {new Date(2024, m, 1).toLocaleDateString('uk-UA', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <select
                  value={primaryYear}
                  onChange={e =>
                    setMonthStartMonday(getMondayOfWeek(new Date(Number(e.target.value), primaryMonth, 1)))
                  }
                  className="bg-gray-100 font-bold text-sm px-2.5 py-1.5 rounded-lg outline-none"
                >
                  {Array.from({ length: 12 }).map((_, i) => {
                    const y = currentRealYear - 2 + i;
                    return (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    );
                  })}
                </select>
              </div>
              <span
                className={`mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide ${monthStatusBadge.cls}`}
              >
                {monthStatusBadge.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => shiftMonthWeeks(1)}
              className="p-2 bg-gray-100 rounded-lg active:bg-gray-200"
            >
              <ChevronDown size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-gray-500 mb-1.5">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {sixWeeks.flat().map(dt => {
              const dStr = getLocalDateString(dt);
              const isToday = dStr === todayStr;
              const m = dt.getMonth();
              const y = dt.getFullYear();
              const cellMonthIndex = y * 12 + m;
              const isCurrentRealMonth = m === currentRealMonth && y === currentRealYear;
              const isPrimaryViewMonth = m === primaryMonth && y === primaryYear;

              const dayPlans = scheduled?.filter(s => s.date === dStr) || [];
              const dayHists = historyData?.filter(h => h.date === dStr) || [];
              const hasAny = dayPlans.length > 0 || dayHists.length > 0;

              let cellBg = 'bg-white border-gray-300 text-gray-800';
              if (isCurrentRealMonth) {
                cellBg = 'bg-blue-50/75 border-blue-300 text-gray-900';
              } else if (!isPrimaryViewMonth) {
                cellBg =
                  cellMonthIndex < primaryMonthIndex
                    ? 'bg-slate-200/80 border-slate-300 text-slate-600'
                    : 'bg-sky-100/75 border-sky-200 text-sky-900';
              }

              return (
                <div
                  key={dStr}
                  onClick={() => {
                    setSelectedDate(dStr);
                    setDayDetailsDate(dStr);
                  }}
                  className={`min-h-[60px] border rounded-lg p-1 flex flex-col justify-between cursor-pointer transition-colors ${cellBg} ${
                    isToday ? 'ring-2 ring-blue-600 font-bold' : ''
                  }`}
                >
                  <div className="flex justify-between items-start leading-none">
                    <span className={`text-[11px] font-bold ${isToday ? 'text-blue-700' : ''}`}>
                      {dt.getDate() === 1 ? (
                        <span className="text-[9px] font-black uppercase bg-gray-800 text-white px-1 py-0.5 rounded">
                          1 {dt.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '')}
                        </span>
                      ) : (
                        dt.getDate()
                      )}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 mt-1 overflow-hidden">
                    {dayHists.map(h => (
                      <div
                        key={h.id}
                        className="bg-green-600 text-white rounded px-1 py-0.5 flex flex-col items-center leading-none shadow-xs"
                      >
                        <span className="text-[11px] font-black">
                          {(h.workoutName || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="text-[8px] font-mono mt-0.5">{formatDuration(h.duration)}</span>
                      </div>
                    ))}
                    {dayPlans.map(p => {
                      const w = workouts?.find(x => x.id === p.workoutId);
                      const wName = p.name || w?.name || '?';
                      return (
                        <div
                          key={p.id}
                          className="bg-white border border-blue-500 text-blue-800 rounded px-1 py-0.5 flex items-center justify-center leading-none"
                        >
                          <span className="text-[11px] font-black">{wName.trim().charAt(0).toUpperCase()}</span>
                        </div>
                      );
                    })}
                    {!hasAny && <div className="h-3" />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 flex flex-wrap justify-between items-center gap-2 text-[10px] text-gray-500 px-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-100 border border-blue-400 inline-block" /> Поточний
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 border border-slate-400 inline-block" /> Сусідній
              </span>
            </div>
            <span>Свайп вгору/вниз або стрілки</span>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ОБРАТИ ТРЕНУВАННЯ ДЛЯ ПЛАНУ */}
      {planModalDate && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[75vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h3 className="font-bold text-lg">План на {planModalDate}</h3>
              <button
                type="button"
                onClick={() => setPlanModalDate(null)}
                className="text-gray-400 bg-gray-100 rounded-full p-1"
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-2">
              {sortedWorkouts?.map(w => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    initiatePlanSetup(planModalDate, w);
                    setPlanModalDate(null);
                  }}
                  className="w-full text-left p-3 bg-gray-50 border rounded-lg font-medium active:bg-blue-50 flex justify-between items-center"
                >
                  <div>
                    <div className="text-[10px] font-bold text-gray-400 uppercase">{w.muscle || 'Загальна'}</div>
                    <div className="font-bold text-gray-800">{w.name}</div>
                  </div>
                  <Plus size={18} className="text-blue-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: НАЛАШТУВАННЯ КОНКРЕТНОГО ТРЕНУВАННЯ ПЕРЕД ПЛАНУВАННЯМ */}
      {planSetup && (
        <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-[110] p-2 pb-16 sm:pb-2">
          <div className="bg-white w-full max-w-md rounded-2xl p-4 max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex justify-between items-center mb-3 border-b pb-2 shrink-0">
              <div>
                <span className="text-[10px] font-bold text-blue-600 uppercase">
                  Налаштування на {planSetup.date}
                </span>
                <h3 className="font-bold text-lg text-gray-800">Корекція тренування</h3>
              </div>
              <button
                type="button"
                onClick={() => setPlanSetup(null)}
                className="text-gray-400 bg-gray-100 rounded-full p-1"
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 pr-1">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Назва на цей день</label>
                <input
                  value={planSetup.editName}
                  onChange={e => setPlanSetup({ ...planSetup, editName: e.target.value })}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 font-bold text-gray-800 mt-1"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-500 uppercase">Вправи ({planSetup.editItems.length})</span>
                  <button
                    type="button"
                    onClick={() => setPlanSetup({ ...planSetup, showAddEx: true })}
                    className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded flex items-center gap-1"
                  >
                    <Plus size={14} /> Додати вправу
                  </button>
                </div>

                {planSetup.editItems.map((it, idx) => {
                  const exName = exercises?.find(e => e.id === it.exerciseId)?.name || 'Невідома вправа';
                  return (
                    <div key={idx} className="bg-gray-50 p-2.5 rounded-lg border relative space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-bold text-xs text-blue-900">
                          {idx + 1}. {exName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (idx === 0) return;
                              const arr = [...planSetup.editItems];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              setPlanSetup({ ...planSetup, editItems: arr });
                            }}
                            disabled={idx === 0}
                            className="p-1 text-gray-400 disabled:opacity-30"
                          >
                            <ChevronUp size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (idx === planSetup.editItems.length - 1) return;
                              const arr = [...planSetup.editItems];
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              setPlanSetup({ ...planSetup, editItems: arr });
                            }}
                            disabled={idx === planSetup.editItems.length - 1}
                            className="p-1 text-gray-400 disabled:opacity-30"
                          >
                            <ChevronDown size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPlanSetup({
                                ...planSetup,
                                editItems: planSetup.editItems.filter((_, i) => i !== idx)
                              })
                            }
                            className="p-1 text-red-400"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          value={it.weight}
                          onChange={e => {
                            const arr = [...planSetup.editItems];
                            arr[idx] = { ...arr[idx], weight: e.target.value };
                            setPlanSetup({ ...planSetup, editItems: arr });
                          }}
                          placeholder="Вага"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                        <input
                          value={it.band}
                          onChange={e => {
                            const arr = [...planSetup.editItems];
                            arr[idx] = { ...arr[idx], band: e.target.value };
                            setPlanSetup({ ...planSetup, editItems: arr });
                          }}
                          placeholder="Еспандер"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                        <input
                          value={it.reps}
                          onChange={e => {
                            const arr = [...planSetup.editItems];
                            arr[idx] = { ...arr[idx], reps: e.target.value };
                            setPlanSetup({ ...planSetup, editItems: arr });
                          }}
                          placeholder="Повтори"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t mt-3 shrink-0 flex gap-2">
              <button
                type="button"
                onClick={() => setPlanSetup(null)}
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-bold text-sm"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={savePlanSetup}
                className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold text-sm shadow-md"
              >
                Запланувати
              </button>
            </div>

            {planSetup.showAddEx && (
              <ExercisePickerModal
                exercises={exercises || []}
                onSelect={ex => {
                  setPlanSetup({
                    ...planSetup,
                    editItems: [
                      ...planSetup.editItems,
                      { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }
                    ],
                    showAddEx: false
                  });
                }}
                onClose={() => setPlanSetup({ ...planSetup, showAddEx: false })}
              />
            )}
          </div>
        </div>
      )}

      {/* МОДАЛКА: ДІЇ З ЗАПЛАНОВАНИМ ТРЕНУВАННЯМ */}
      {activePlanAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[105]">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-bold text-blue-600 uppercase">{activePlanAction.date}</span>
              <button
                type="button"
                onClick={() => setActivePlanAction(null)}
                className="text-gray-400"
              >
                <X size={20} />
              </button>
            </div>
            <h3 className="font-bold text-xl mb-3">
              {activePlanAction.name || workouts?.find(w => w.id === activePlanAction.workoutId)?.name}
            </h3>

            {(activePlanAction.items || workouts?.find(w => w.id === activePlanAction.workoutId)?.items)?.length ? (
              <div className="bg-gray-50 p-3 rounded-lg mb-4 text-xs space-y-1.5 border">
                <div className="font-bold text-gray-500 uppercase text-[10px]">Склад тренування:</div>
                {(activePlanAction.items || workouts?.find(w => w.id === activePlanAction.workoutId)?.items)?.map(
                  (it, i) => (
                    <div key={i} className="flex justify-between">
                      <span>{exercises?.find(e => e.id === it.exerciseId)?.name || 'Видалена вправа'}</span>
                      <span className="text-gray-400 font-mono">
                        [{it.weight || '-'} | {it.reps || '-'}]
                      </span>
                    </div>
                  )
                )}
              </div>
            ) : null}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  handleStart(
                    activePlanAction,
                    workouts?.find(w => w.id === activePlanAction.workoutId)
                  )
                }
                className="w-full bg-green-600 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-md"
              >
                <Play size={18} fill="currentColor" /> Почати з таймером
              </button>
              <div className="pt-2 border-t mt-2">
                <textarea
                  value={planNote}
                  onChange={e => setPlanNote(e.target.value)}
                  placeholder="Примітка (якщо без таймера)..."
                  className="w-full p-2.5 border rounded-lg text-sm bg-gray-50 mb-2 min-h-[55px]"
                />
                <button
                  type="button"
                  onClick={() => handleMarkDone(activePlanAction)}
                  className="w-full bg-blue-50 text-blue-700 py-3 rounded-xl font-bold border border-blue-200 flex items-center justify-center gap-2 text-sm"
                >
                  <CheckCircle2 size={16} /> Виконано без таймера (--:--)
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Видалити заплановане тренування?')) {
                    db.scheduled.delete(activePlanAction.id);
                    setActivePlanAction(null);
                  }
                }}
                className="w-full text-red-500 py-2 font-medium text-xs mt-1"
              >
                Видалити план
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ПЕРЕГЛЯД / ВИДАЛЕННЯ ВИКОНАНОГО ТРЕНУВАННЯ */}
      {activeHistoryAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[105]">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-green-600 uppercase">
                Виконано • {activeHistoryAction.date}
              </span>
              <button
                type="button"
                onClick={() => setActiveHistoryAction(null)}
                className="text-gray-400"
              >
                <X size={20} />
              </button>
            </div>
            <h3 className="font-bold text-xl mb-1">{activeHistoryAction.workoutName}</h3>
            <div className="text-sm font-mono font-bold text-gray-500 mb-4">
              Час: {formatDuration(activeHistoryAction.duration)}
            </div>

            {activeHistoryAction.items && activeHistoryAction.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded-xl mb-4 text-xs space-y-1.5 border">
                <div className="font-bold text-gray-500 uppercase text-[10px]">Виконані вправи:</div>
                {activeHistoryAction.items.map((it, i) => (
                  <div key={i} className="flex justify-between border-b border-gray-100 pb-1 last:border-0">
                    <span>
                      {it.exNameSnapshot ||
                        exercises?.find(e => e.id === it.exerciseId)?.name ||
                        'Видалена'}
                    </span>
                    <span className="text-gray-500 font-mono">
                      [{it.weight || '-'} | {it.reps || '-'}]
                    </span>
                  </div>
                ))}
              </div>
            )}

            {activeHistoryAction.note && (
              <div className="bg-yellow-50/70 p-3 rounded-xl border border-yellow-200 text-xs text-gray-700 mb-4 whitespace-pre-wrap">
                <div className="font-bold text-yellow-800 uppercase text-[10px] mb-1">Примітка:</div>
                {activeHistoryAction.note}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Видалити запис з історії?')) {
                  db.history.delete(activeHistoryAction.id);
                  setActiveHistoryAction(null);
                }
              }}
              className="w-full bg-red-50 text-red-600 border border-red-200 py-3 rounded-xl font-bold text-sm"
            >
              Видалити з історії
            </button>
          </div>
        </div>
      )}

      {/* МОДАЛКА: ДЕТАЛІ ДНЯ У РЕЖИМІ МІСЯЦЬ */}
      {dayDetailsDate && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-[100] pb-20">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h3 className="font-bold text-lg">{dayDetailsDate}</h3>
              <button
                type="button"
                onClick={() => setDayDetailsDate(null)}
                className="text-gray-400 bg-gray-100 rounded-full p-1"
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3 mb-4">
              {historyData
                ?.filter(h => h.date === dayDetailsDate)
                .map(h => (
                  <div
                    key={h.id}
                    onClick={() => {
                      setDayDetailsDate(null);
                      setActiveHistoryAction(h);
                    }}
                    className="p-3 bg-green-50 border border-green-200 rounded-xl flex justify-between items-center cursor-pointer"
                  >
                    <div>
                      <div className="font-bold text-green-900">{h.workoutName}</div>
                      <div className="text-xs text-green-700 font-mono">
                        Час: {formatDuration(h.duration)}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-green-700 bg-white px-2 py-1 rounded border">
                      Деталі
                    </span>
                  </div>
                ))}
              {scheduled
                ?.filter(s => s.date === dayDetailsDate)
                .map(s => {
                  const w = workouts?.find(x => x.id === s.workoutId);
                  return (
                    <div
                      key={s.id}
                      onClick={() => {
                        setDayDetailsDate(null);
                        setActivePlanAction(s);
                      }}
                      className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex justify-between items-center cursor-pointer"
                    >
                      <div>
                        <div className="text-[10px] font-bold text-blue-600 uppercase">Заплановано</div>
                        <div className="font-bold text-blue-900">{s.name || w?.name}</div>
                      </div>
                      <span className="text-xs font-bold text-blue-700 bg-white px-2 py-1 rounded border">
                        Відкрити
                      </span>
                    </div>
                  );
                })}
            </div>
            <button
              type="button"
              onClick={() => {
                const d = dayDetailsDate;
                setDayDetailsDate(null);
                setPlanModalDate(d);
              }}
              className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Запланувати тренування
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 5. РЕДАКТОР ШАБЛОНІВ ТРЕНУВАНЬ
// ==========================================
function Workouts() {
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const { muscleGroups } = useMuscleGroups();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState('Загальна');
  const [items, setItems] = useState<WorkoutItem[]>([]);
  const [showAddEx, setShowAddEx] = useState(false);
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);

  const startEdit = (w: Workout | null) => {
    if (w) {
      setEditingId(w.id);
      setName(w.name);
      setMuscle(w.muscle || 'Загальна');
      setItems((w.items || []).map(i => ({ ...i })));
    } else {
      setEditingId('new');
      setName('');
      setMuscle(muscleGroups[0] || 'Загальна');
      setItems([]);
    }
  };

  const saveWorkout = async () => {
    if (!name.trim()) return;
    const data = { name: name.trim(), muscle, items, note: '' };
    if (editingId === 'new') await db.workouts.add({ id: generateId(), ...data });
    else if (editingId) await db.workouts.update(editingId, data);
    setEditingId(null);
  };

  const updateItem = (idx: number, field: keyof WorkoutItem, val: string) => {
    const n = items.map(i => ({ ...i }));
    n[idx] = { ...n[idx], [field]: val };
    setItems(n);
  };

  const moveUp = (idx: number) => {
    if (idx === 0) return;
    const n = [...items];
    [n[idx - 1], n[idx]] = [n[idx], n[idx - 1]];
    setItems(n);
  };

  const moveDown = (idx: number) => {
    if (idx === items.length - 1) return;
    const n = [...items];
    [n[idx + 1], n[idx]] = [n[idx], n[idx + 1]];
    setItems(n);
  };

  if (editingId) {
    return (
      <div className="p-4 pb-24">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Редактор шаблону</h2>
          <button type="button" onClick={() => setEditingId(null)} className="text-gray-400">
            <X size={24} />
          </button>
        </div>

        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Назва тренування..."
          className="w-full p-3 border rounded-lg font-bold mb-3 bg-white"
        />
        <MuscleGroupField value={muscle} onChange={setMuscle} />

        <div className="space-y-3 mb-4">
          {items.map((it, idx) => (
            <div key={idx} className="bg-white p-3 rounded-lg border shadow-sm relative">
              <div className="flex justify-between items-center mb-2 pr-20">
                <span className="font-bold text-sm text-blue-900">
                  {idx + 1}. {exercises?.find(e => e.id === it.exerciseId)?.name || 'Видалена'}
                </span>
              </div>
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveUp(idx)}
                  disabled={idx === 0}
                  className="p-1 text-gray-400 disabled:opacity-30"
                >
                  <ChevronUp size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => moveDown(idx)}
                  disabled={idx === items.length - 1}
                  className="p-1 text-gray-400 disabled:opacity-30"
                >
                  <ChevronDown size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  className="p-1 text-red-400"
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={it.weight}
                  onChange={e => updateItem(idx, 'weight', e.target.value)}
                  placeholder="Вага"
                  className="p-2 border rounded bg-gray-50 text-sm text-center"
                />
                <input
                  value={it.band}
                  onChange={e => updateItem(idx, 'band', e.target.value)}
                  placeholder="Еспандер"
                  className="p-2 border rounded bg-gray-50 text-sm text-center"
                />
                <input
                  value={it.reps}
                  onChange={e => updateItem(idx, 'reps', e.target.value)}
                  placeholder="Повтори"
                  className="p-2 border rounded bg-gray-50 text-sm text-center"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAddEx(true)}
          className="w-full py-3 bg-blue-50 text-blue-600 rounded-lg font-bold mb-6 border border-dashed border-blue-300"
        >
          + Додати вправу
        </button>
        <button
          type="button"
          onClick={saveWorkout}
          className="w-full py-3.5 bg-green-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg"
        >
          <Save size={20} /> Зберегти
        </button>

        {showAddEx && (
          <ExercisePickerModal
            exercises={exercises || []}
            onSelect={ex => {
              setItems([...items, { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }]);
              setShowAddEx(false);
            }}
            onClose={() => setShowAddEx(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-2xl font-bold">Шаблони тренувань</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setGroupsModalOpen(true)}
            className="bg-gray-100 text-gray-700 px-3 py-2 rounded-lg font-bold text-xs flex items-center gap-1 border border-gray-200"
          >
            <Tag size={15} /> Групи
          </button>
          <button
            type="button"
            onClick={() => startEdit(null)}
            className="bg-blue-600 text-white p-2 rounded-lg"
          >
            <Plus />
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {workouts
          ?.slice()
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'))
          .map(w => (
            <div key={w.id} className="bg-white p-4 rounded-xl shadow-sm border">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase">{w.muscle || 'Загальна'}</div>
                  <h3 className="font-bold text-lg text-blue-800">{w.name}</h3>
                </div>
                <div className="flex gap-3">
                  <button type="button" onClick={() => startEdit(w)} className="text-gray-400 p-1">
                    <Edit2 size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Видалити шаблон «${w.name}»?`)) db.workouts.delete(w.id);
                    }}
                    className="text-red-400 bg-red-50 p-1 rounded"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
              <div className="text-sm text-gray-600 space-y-1">
                {w.items?.map((it, i) => (
                  <div key={i} className="flex justify-between border-b border-gray-50 pb-1">
                    <span>{exercises?.find(e => e.id === it.exerciseId)?.name || 'Видалена'}</span>
                    <span className="text-xs text-gray-400 font-mono">
                      [{it.weight || '-'} | {it.reps || '-'}]
                    </span>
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
    if (ex) {
      setEditId(ex.id);
      setFormName(ex.name);
      setFormMuscle(ex.muscle || 'Загальна');
    } else {
      setEditId(null);
      setFormName('');
      setFormMuscle(
        selectedMuscleFilter !== 'Усі' ? selectedMuscleFilter : muscleGroups[0] || 'Загальна'
      );
    }
    setModalOpen(true);
  };

  const saveEx = async () => {
    if (!formName.trim()) return;
    if (editId) await db.exercises.update(editId, { name: formName.trim(), muscle: formMuscle });
    else
      await db.exercises.add({
        id: generateId(),
        name: formName.trim(),
        category: 'Користувацькі',
        muscle: formMuscle
      });
    setModalOpen(false);
  };

  const filtered = (exercises || [])
    .filter(ex => {
      const matchesFilter =
        selectedMuscleFilter === 'Усі' || (ex.muscle || 'Загальна') === selectedMuscleFilter;
      const matchesSearch =
        (ex.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (ex.muscle && ex.muscle.toLowerCase().includes(search.toLowerCase()));
      return matchesFilter && matchesSearch;
    })
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'));

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Довідник вправ</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setGroupsModalOpen(true)}
            className="bg-gray-100 text-gray-700 px-3 py-2 rounded-lg font-bold text-xs flex items-center gap-1 border border-gray-200"
          >
            <Tag size={15} /> Групи
          </button>
          <button
            type="button"
            onClick={() => openForm()}
            className="bg-blue-600 text-white p-2 rounded-lg"
          >
            <Plus />
          </button>
        </div>
      </div>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-3.5 text-gray-400" size={18} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Пошук вправи..."
          className="w-full p-3 pl-10 border rounded-xl bg-white shadow-sm"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
        {['Усі', ...muscleGroups].map(m => (
          <button
            key={m}
            type="button"
            onClick={() => setSelectedMuscleFilter(m)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${
              selectedMuscleFilter === m
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map(ex => (
          <div key={ex.id} className="bg-white p-3.5 rounded-xl border flex justify-between items-center shadow-sm">
            <div className="pr-2">
              <div className="font-bold text-gray-800">{ex.name}</div>
              <div className="text-xs font-medium text-blue-600 mt-0.5">{ex.muscle || 'Загальна'}</div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openForm(ex)}
                className="text-gray-400 p-2 bg-gray-50 rounded-lg"
              >
                <Edit2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Видалити вправу «${ex.name}»?`)) db.exercises.delete(ex.id);
                }}
                className="text-red-400 bg-red-50 p-2 rounded-lg"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center text-gray-400 text-sm py-8">Вправ за цим фільтром не знайдено</div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[105]">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">{editId ? 'Редагувати вправу' : 'Нова вправа'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-gray-400">
                <X size={20} />
              </button>
            </div>
            <input
              value={formName}
              onChange={e => setFormName(e.target.value)}
              placeholder="Назва вправи..."
              className="w-full p-3 border rounded-lg mb-4 bg-gray-50 font-medium"
              autoFocus
            />
            <MuscleGroupField value={formMuscle} onChange={setFormMuscle} />
            <button
              type="button"
              onClick={saveEx}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-md"
            >
              Зберегти
            </button>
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
function NumberControl({
  label,
  value,
  setValue
}: {
  label: string;
  value: number | '';
  setValue: (v: any) => void;
}) {
  return (
    <div className="flex items-center justify-between w-full py-2 border-b border-gray-100 last:border-0">
      <div className="text-sm text-gray-500 font-bold uppercase">{label}</div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setValue((v: any) => Math.max(1, (Number(v) || 1) - 1))}
          className="w-11 h-11 flex items-center justify-center bg-gray-100 rounded-xl text-2xl font-bold text-gray-600"
        >
          -
        </button>
        <input
          type="number"
          value={value}
          onChange={e => setValue(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))}
          className="w-14 text-center font-bold text-xl bg-transparent outline-none"
        />
        <button
          type="button"
          onClick={() => setValue((v: any) => (Number(v) || 0) + 1)}
          className="w-11 h-11 flex items-center justify-center bg-gray-100 rounded-xl text-2xl font-bold text-gray-600"
        >
          +
        </button>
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
          <button
            type="button"
            onClick={t.clearActiveWorkout}
            className="text-blue-500 bg-white rounded-full p-1"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex bg-gray-200 rounded-lg p-1 mb-4">
        <button
          type="button"
          className={`flex-1 py-2 font-bold rounded-md ${t.mode === 'TABATA' ? 'bg-white shadow' : 'text-gray-500'}`}
          onClick={() => t.setMode('TABATA')}
        >
          Табата
        </button>
        <button
          type="button"
          className={`flex-1 py-2 font-bold rounded-md ${t.mode === 'FREE' ? 'bg-white shadow' : 'text-gray-500'}`}
          onClick={() => t.setMode('FREE')}
        >
          Фактичний час
        </button>
      </div>

      {t.mode === 'TABATA' ? (
        <div
          className={`p-6 rounded-2xl flex flex-col items-center transition-colors shadow-sm border ${
            t.phase === 'PREP'
              ? 'bg-amber-400 text-black'
              : t.phase === 'WORK'
              ? 'bg-red-500 text-white'
              : t.phase === 'REST'
              ? 'bg-green-500 text-white'
              : 'bg-white'
          }`}
        >
          <div className="text-lg font-bold tracking-widest uppercase mb-1">
            {t.phase === 'IDLE'
              ? 'Готовність'
              : t.phase === 'PREP'
              ? 'ПІДГОТОВКА'
              : t.phase === 'WORK'
              ? 'РОБОТА'
              : 'ВІДПОЧИНОК'}
          </div>
          {t.phase !== 'IDLE' && (
            <div className="text-sm font-medium opacity-80 mb-2">
              Раунд {t.currentRound} / {t.rounds || 8}
            </div>
          )}
          <div className="text-7xl font-black font-mono my-4">{t.timeLeft}</div>

          {t.phase === 'IDLE' && (
            <div className="w-full bg-gray-50/70 rounded-xl p-3 border mb-6">
              <NumberControl label="Робота (с)" value={t.workTime} setValue={t.setWorkTime} />
              <NumberControl label="Відпочинок (с)" value={t.restTime} setValue={t.setRestTime} />
              <NumberControl label="Цикли" value={t.rounds} setValue={t.setRounds} />
            </div>
          )}

          <div className="flex gap-4 w-full">
            <button
              type="button"
              onClick={t.toggleTabata}
              className="flex-1 bg-black/80 text-white py-4 rounded-xl font-bold text-lg active:scale-95 transition-transform"
            >
              {t.isRunning ? 'Пауза' : 'Старт'}
            </button>
            {t.phase !== 'IDLE' && (
              <button
                type="button"
                onClick={t.resetTabata}
                className="px-6 bg-black/40 text-white py-4 rounded-xl font-bold active:scale-95 transition-transform"
              >
                Скинути
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <div className="bg-white p-5 rounded-2xl w-full flex flex-col items-center shadow-sm border mb-4">
            <div className="text-gray-400 font-bold uppercase text-xs mb-1">
              Загальний час ({t.freePhase})
            </div>
            <div className="text-5xl font-black font-mono text-gray-800 my-1">
              {formatDuration(t.freeTime)}
            </div>
            <div className="flex gap-3 text-[11px] font-mono text-gray-500 mt-1 bg-gray-50 px-3 py-1 rounded-full border">
              <span>Р: {formatDuration(t.phaseTimes.warmup)}</span>
              <span>О: {formatDuration(t.phaseTimes.main)}</span>
              <span>З: {formatDuration(t.phaseTimes.cooldown)}</span>
            </div>
          </div>

          <div
            className={`p-4 rounded-2xl w-full shadow-sm border mb-4 transition-colors ${
              t.isFreeResting
                ? t.freeRestTimeLeft <= 5
                  ? 'bg-red-600 text-white border-red-700'
                  : 'bg-orange-500 text-white border-orange-600'
                : 'bg-orange-50/70 border-orange-200'
            }`}
          >
            {t.isFreeResting ? (
              <div className="flex flex-col items-center py-2">
                <div className="text-xs font-bold uppercase tracking-wider opacity-90">Відпочинок</div>
                <div className="text-7xl font-black font-mono my-2 tracking-tight">
                  {t.freeRestTimeLeft}
                </div>
                <button
                  type="button"
                  onClick={t.toggleFreeRest}
                  className="mt-1 px-8 py-2.5 bg-black/30 rounded-xl font-bold text-sm active:scale-95"
                >
                  Стоп
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className="text-xs font-bold text-orange-800 uppercase">
                  Таймер відпочинку (сек)
                </div>
                <div className="flex items-center justify-center gap-3 w-full">
                  <button
                    type="button"
                    onClick={() => t.setFreeRestTime((v: any) => Math.max(5, (Number(v) || 60) - 5))}
                    className="w-12 h-12 bg-white border border-orange-200 rounded-xl font-bold text-2xl text-orange-800 active:bg-orange-100"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={t.freeRestTime}
                    onChange={e =>
                      t.setFreeRestTime(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))
                    }
                    className="w-24 text-center font-black font-mono text-4xl bg-white border border-orange-200 rounded-xl py-2 text-orange-950 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => t.setFreeRestTime((v: any) => (Number(v) || 0) + 5)}
                    className="w-12 h-12 bg-white border border-orange-200 rounded-xl font-bold text-2xl text-orange-800 active:bg-orange-100"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={t.toggleFreeRest}
                  className="w-full py-3.5 rounded-xl font-bold text-base bg-orange-500 text-white shadow-sm active:scale-95 transition-transform"
                >
                  Старт відпочинку
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => t.startFreePhase('Розминка')}
              className={`py-3.5 rounded-xl font-bold shadow-sm transition-colors ${
                t.freePhase === 'Розминка'
                  ? 'bg-yellow-400 text-black ring-2 ring-yellow-500 ring-offset-2'
                  : 'bg-white border text-gray-700'
              }`}
            >
              Розминка
            </button>
            <button
              type="button"
              onClick={() => t.startFreePhase('Основна')}
              className={`py-3.5 rounded-xl font-bold shadow-sm transition-colors ${
                t.freePhase === 'Основна'
                  ? 'bg-red-500 text-white ring-2 ring-red-500 ring-offset-2'
                  : 'bg-white border text-gray-700'
              }`}
            >
              Основна частина
            </button>
            <button
              type="button"
              onClick={() => t.startFreePhase('Заминка')}
              className={`py-3.5 rounded-xl font-bold shadow-sm transition-colors ${
                t.freePhase === 'Заминка'
                  ? 'bg-green-500 text-white ring-2 ring-green-500 ring-offset-2'
                  : 'bg-white border text-gray-700'
              }`}
            >
              Заминка
            </button>
            <button
              type="button"
              onClick={t.initiateStopFreeWorkout}
              className="bg-gray-800 text-white py-4 rounded-xl font-bold mt-2 shadow-lg"
            >
              {t.savedWorkoutData ? 'Завершити тренування' : 'Зупинити і скинути'}
            </button>
          </div>
        </div>
      )}

      {t.showTimeEdit && (
        <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center p-2 z-[115] pb-16 sm:pb-2">
          <div className="bg-white rounded-2xl p-4 w-full max-w-md shadow-2xl max-h-[85vh] flex flex-col">
            <h3 className="font-bold text-lg mb-3 text-center shrink-0">Підсумок тренування</h3>

            <div className="overflow-y-auto flex-1 space-y-3 pr-1">
              <div className="space-y-2 bg-gray-50 p-3 rounded-xl border">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Час етапів (хв : сек)</div>
                {[
                  { label: 'Розминка', mKey: 'wm', sKey: 'ws' },
                  { label: 'Основна', mKey: 'mm', sKey: 'ms' },
                  { label: 'Заминка', mKey: 'cm', sKey: 'cs' }
                ].map((row: any) => (
                  <div key={row.label} className="flex justify-between items-center">
                    <span className="font-bold text-xs text-gray-700">{row.label}:</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={t.editTimes[row.mKey]}
                        onChange={e =>
                          t.setEditTimes({ ...t.editTimes, [row.mKey]: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-12 p-1.5 border rounded bg-white text-center font-mono font-bold text-sm"
                      />
                      <span>:</span>
                      <input
                        type="number"
                        value={t.editTimes[row.sKey]}
                        onChange={e =>
                          t.setEditTimes({
                            ...t.editTimes,
                            [row.sKey]: Math.min(59, Math.max(0, Number(e.target.value)))
                          })
                        }
                        className="w-12 p-1.5 border rounded bg-white text-center font-mono font-bold text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-500 uppercase">
                    Виконані вправи ({t.finishItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => t.setShowFinishAddEx(true)}
                    className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded flex items-center gap-1"
                  >
                    <Plus size={14} /> Додати вправу
                  </button>
                </div>

                {t.finishItems.map((it: WorkoutItem, idx: number) => {
                  const exName =
                    exercises?.find(e => e.id === it.exerciseId)?.name ||
                    it.exNameSnapshot ||
                    'Видалена';
                  return (
                    <div key={idx} className="bg-gray-50 p-2.5 rounded-lg border space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-xs text-blue-900">
                          {idx + 1}. {exName}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            t.setFinishItems(t.finishItems.filter((_: any, i: number) => i !== idx))
                          }
                          className="text-red-400 p-1"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          value={it.weight}
                          onChange={e => t.updateFinishItem(idx, 'weight', e.target.value)}
                          placeholder="Вага"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                        <input
                          value={it.band}
                          onChange={e => t.updateFinishItem(idx, 'band', e.target.value)}
                          placeholder="Еспандер"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                        <input
                          value={it.reps}
                          onChange={e => t.updateFinishItem(idx, 'reps', e.target.value)}
                          placeholder="Повтори"
                          className="p-1.5 border rounded bg-white text-xs text-center"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <textarea
                value={t.workoutNote}
                onChange={e => t.setWorkoutNote(e.target.value)}
                placeholder="Примітка до тренування..."
                className="w-full p-2.5 border rounded-lg text-sm bg-gray-50 min-h-[60px]"
              />
            </div>

            <div className="flex gap-2 pt-3 border-t mt-3 shrink-0">
              <button
                type="button"
                onClick={() => t.setShowTimeEdit(false)}
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-bold text-sm"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={t.saveFinalFreeWorkout}
                className="flex-1 bg-green-600 text-white py-3 rounded-xl font-bold text-sm shadow-md"
              >
                Зберегти в історію
              </button>
            </div>

            {t.showFinishAddEx && (
              <ExercisePickerModal
                exercises={exercises || []}
                onSelect={ex => {
                  t.setFinishItems([
                    ...t.finishItems,
                    { exerciseId: ex.id, weight: '', band: '', reps: '', note: '' }
                  ]);
                  t.setShowFinishAddEx(false);
                }}
                onClose={() => t.setShowFinishAddEx(false)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 8. ХАРЧУВАННЯ (КБЖУ, КОПІЮВАННЯ РАЦІОНУ, ПРОФІЛЬ, ВЛАСНА БАЗА, ШТРИХ-КОД, РУЧНИЙ ВВІД)
// ==========================================
function NutritionView() {
  const location = useLocation();
  const nutritionSettings = useNutritionSettings();
  const { nutritionEnabled, nutritionProfile } = nutritionSettings;
  const todayStr = getLocalDateString(new Date());

  const [selectedDate, setSelectedDate] = useState<string>(
    () => (location.state as any)?.date || todayStr
  );
  const [subTab, setSubTab] = useState<'log' | 'custom' | 'profile'>('log');
  const [entryMode, setEntryMode] = useState<'custom' | 'barcode' | 'manual'>('custom');

  // Локальний чернетковий стан полів профілю для плавного редагування чисел і дробів
  const [ageInput, setAgeInput] = useState<string>(() => String(nutritionProfile.age));
  const [heightInput, setHeightInput] = useState<string>(() => String(nutritionProfile.height));
  const [weightInput, setWeightInput] = useState<string>(() => String(nutritionProfile.weight));
  const [proteinRateInput, setProteinRateInput] = useState<string>(() =>
    String(nutritionProfile.proteinPerKg)
  );
  const [bonusKcalInput, setBonusKcalInput] = useState<string>(() =>
    String(nutritionProfile.workoutBonusKcal)
  );

  useEffect(() => {
    setAgeInput(String(nutritionProfile.age));
    setHeightInput(String(nutritionProfile.height));
    setWeightInput(String(nutritionProfile.weight));
    setProteinRateInput(String(nutritionProfile.proteinPerKg));
    setBonusKcalInput(String(nutritionProfile.workoutBonusKcal));
  }, [
    nutritionProfile.age,
    nutritionProfile.height,
    nutritionProfile.weight,
    nutritionProfile.proteinPerKg,
    nutritionProfile.workoutBonusKcal
  ]);

  const scheduled = useLiveQuery(() => db.scheduled.toArray());
  const historyData = useLiveQuery(() => db.history.toArray());
  const customFoods = useLiveQuery(() => db.foods.toArray());
  const dayLogs = useLiveQuery(
    () => db.foodLogs.where('date').equals(selectedDate).toArray(),
    [selectedDate]
  );

  // Копіювання раціону з іншого дня
  const [showCopyPicker, setShowCopyPicker] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState('');

  const yesterdayDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return getLocalDateString(new Date(y, m - 1, d - 1));
  }, [selectedDate]);

  const yesterdayLogs = useLiveQuery(
    () => db.foodLogs.where('date').equals(yesterdayDate).toArray(),
    [yesterdayDate]
  );

  const allFoodLogs = useLiveQuery(() => db.foodLogs.toArray());

  const recentDatesWithLogs = useMemo(() => {
    if (!allFoodLogs) return [];
    const summary = new Map<string, { count: number; kcal: number }>();
    for (const entry of allFoodLogs) {
      if (entry.date === selectedDate) continue;
      const prev = summary.get(entry.date) || { count: 0, kcal: 0 };
      summary.set(entry.date, {
        count: prev.count + 1,
        kcal: prev.kcal + (Number(entry.kcal) || 0)
      });
    }
    return Array.from(summary.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 14);
  }, [allFoodLogs, selectedDate]);

  const copyRationFromDate = async (sourceDate: string) => {
    if (!sourceDate || sourceDate === selectedDate) return;
    const sourceItems = await db.foodLogs.where('date').equals(sourceDate).toArray();
    if (sourceItems.length === 0) {
      alert('За обрану дату немає записів харчування.');
      return;
    }
    if ((dayLogs?.length || 0) > 0) {
      const confirmed = window.confirm(
        `На ${selectedDate} вже є записи (${dayLogs!.length} поз.). Додати до них ${sourceItems.length} поз. з ${sourceDate}?`
      );
      if (!confirmed) return;
    }
    const clonedEntries = sourceItems.map(({ id, date, ...rest }) => ({
      ...rest,
      id: generateId(),
      date: selectedDate
    }));
    await db.foodLogs.bulkAdd(clonedEntries);
    setShowCopyPicker(false);
    setCopySourceDate('');
  };

  // Ручне внесення + опція збереження у власну базу
  const [manualName, setManualName] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [manualP, setManualP] = useState('');
  const [manualF, setManualF] = useState('');
  const [manualC, setManualC] = useState('');
  const [manualPortionGrams, setManualPortionGrams] = useState('');
  const [alsoSaveToCustom, setAlsoSaveToCustom] = useState(false);

  // Власна база: вибір і додавання в раціон
  const [foodSearch, setFoodSearch] = useState('');
  const [selectedFoodId, setSelectedFoodId] = useState<string>('');
  const [portionGrams, setPortionGrams] = useState('150');

  // Створення нового продукту у власній базі
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodBarcode, setNewFoodBarcode] = useState('');
  const [newFoodKcal, setNewFoodKcal] = useState('');
  const [newFoodP, setNewFoodP] = useState('');
  const [newFoodF, setNewFoodF] = useState('');
  const [newFoodC, setNewFoodC] = useState('');

  // Пошук за штрих-кодом або назвою (Open Food Facts)
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResults, setLookupResults] = useState<
    Array<{
      name: string;
      barcode?: string;
      kcal100: number;
      protein100: number;
      fat100: number;
      carbs100: number;
    }>
  >([]);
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
    () =>
      scheduled?.some(s => s.date === selectedDate) ||
      historyData?.some(h => h.date === selectedDate) ||
      false,
    [scheduled, historyData, selectedDate]
  );

  const norm = useMemo(
    () => calculateNutritionNorm(nutritionProfile, isTrainingDay),
    [nutritionProfile, isTrainingDay]
  );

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

  const saveManualItemToCustomDb = async () => {
    const kcal = Number(manualKcal);
    if (!kcal || kcal <= 0) {
      alert('Вкажіть калорійність перед збереженням у власну базу.');
      return false;
    }
    const title = manualName.trim() || 'Страва (ручний ввід)';
    const g = Number(manualPortionGrams);
    const factor = g > 0 ? 100 / g : 1;
    await db.foods.add({
      id: generateId(),
      name: title,
      kcal100: Math.round(kcal * factor),
      protein100: Number(((Number(manualP) || 0) * factor).toFixed(1)),
      fat100: Number(((Number(manualF) || 0) * factor).toFixed(1)),
      carbs100: Number(((Number(manualC) || 0) * factor).toFixed(1))
    });
    return true;
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(manualKcal);
    if (!kcal || kcal <= 0) return;
    const g = Number(manualPortionGrams);
    const title = manualName.trim() || 'Прийом їжі';

    await addLogEntry({
      name: g > 0 ? `${title} (${g} г)` : title,
      grams: g > 0 ? g : undefined,
      kcal: Math.round(kcal),
      protein: Number(manualP) || 0,
      fat: Number(manualF) || 0,
      carbs: Number(manualC) || 0,
      source: 'manual'
    });

    if (alsoSaveToCustom) {
      await saveManualItemToCustomDb();
    }

    setManualName('');
    setManualKcal('');
    setManualP('');
    setManualF('');
    setManualC('');
    setManualPortionGrams('');
  };

  const handleSaveManualOnlyToCustom = async () => {
    const saved = await saveManualItemToCustomDb();
    if (saved) {
      alert('Збережено у власну базу!');
      setManualName('');
      setManualKcal('');
      setManualP('');
      setManualF('');
      setManualC('');
      setManualPortionGrams('');
    }
  };

  const filteredCustomFoods = useMemo(
    () =>
      (customFoods || [])
        .filter(
          f =>
            f.name.toLowerCase().includes(foodSearch.toLowerCase()) ||
            (f.barcode && f.barcode.includes(foodSearch.trim()))
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'uk-UA')),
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
    setNewFoodName('');
    setNewFoodBarcode('');
    setNewFoodKcal('');
    setNewFoodP('');
    setNewFoodF('');
    setNewFoodC('');
  };

  const lookupByBarcode = async (codeOverride?: string) => {
    const code = (codeOverride ?? barcodeQuery).trim();
    if (!code) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupResults([]);

    const localMatch = customFoods?.find(f => f.barcode && f.barcode.trim() === code);
    if (localMatch) {
      setLookupResults([
        {
          name: localMatch.name,
          barcode: localMatch.barcode,
          kcal100: localMatch.kcal100,
          protein100: localMatch.protein100,
          fat100: localMatch.fat100,
          carbs100: localMatch.carbs100
        }
      ]);
      setLookupLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`
      );
      const json = await res.json();
      if (json.status === 1 && json.product) {
        const p = json.product;
        const nut = p.nutriments || {};
        const kcal100 = Math.round(
          Number(
            nut['energy-kcal_100g'] ??
              (nut['energy-kj_100g'] ? Number(nut['energy-kj_100g']) / 4.184 : 0)
          ) || 0
        );
        setLookupResults([
          {
            name: p.product_name_uk || p.product_name || `Товар ${code}`,
            barcode: code,
            kcal100,
            protein100: Number(Number(nut.proteins_100g || 0).toFixed(1)),
            fat100: Number(Number(nut.fat_100g || 0).toFixed(1)),
            carbs100: Number(Number(nut.carbohydrates_100g || 0).toFixed(1))
          }
        ]);
      } else {
        setLookupError(
          'Продукт за цим штрих-кодом не знайдено. Можна внести вручну або зберегти у власну базу.'
        );
      }
    } catch {
      setLookupError(
        "Немає з'єднання з базою штрих-кодів. Скористайтесь власною базою або ручним вводом."
      );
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
      const res = await fetch(
        `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          q
        )}&search_simple=1&action=process&json=1&page_size=8`
      );
      const json = await res.json();
      const products = Array.isArray(json.products) ? json.products : [];
      const mapped = products
        .map((p: any) => {
          const nut = p.nutriments || {};
          const kcal100 = Math.round(
            Number(
              nut['energy-kcal_100g'] ??
                (nut['energy-kj_100g'] ? Number(nut['energy-kj_100g']) / 4.184 : 0)
            ) || 0
          );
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
      setLookupError(
        'Камера/сканер штрих-кодів не підтримується у цьому браузері. Введіть цифри коду вручну.'
      );
      return;
    }
    try {
      setLookupError('');
      setScanningCamera(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new BarcodeDetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']
      });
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

  const saveResultToCustomDb = async (item: {
    name: string;
    barcode?: string;
    kcal100: number;
    protein100: number;
    fat100: number;
    carbs100: number;
  }) => {
    await db.foods.add({ id: generateId(), ...item });
    alert(`«${item.name}» збережено у власну базу.`);
  };

  const addResultToDayLog = async (item: {
    name: string;
    kcal100: number;
    protein100: number;
    fat100: number;
    carbs100: number;
  }) => {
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

  const activityOptions = [
    { val: 1.2, title: 'Сидячий (×1.2)' },
    { val: 1.375, title: 'Легка (×1.375)' },
    { val: 1.55, title: 'Помірна (×1.55)' },
    { val: 1.725, title: 'Висока (×1.725)' }
  ];

  return (
    <div className="p-4 pb-24 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Харчування</h2>
        <button
          type="button"
          onClick={() => nutritionSettings.toggleNutritionEnabled()}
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
          <div className="text-base font-bold text-gray-800">
            Розрахунок КБЖУ та норми калоражу вимкнено
          </div>
          <p className="text-xs text-gray-500">
            Усі дані профілю, власна база продуктів і записи раціону зберігаються. Увімкніть модуль, щоб бачити норму та вести облік.
          </p>
          <button
            type="button"
            onClick={() => nutritionSettings.toggleNutritionEnabled(true)}
            className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-sm"
          >
            Увімкнути розрахунок КБЖУ
          </button>
        </div>
      ) : (
        <>
          <div className="flex bg-gray-200 rounded-lg p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setSubTab('log')}
              className={`flex-1 py-2 rounded-md ${
                subTab === 'log' ? 'bg-white shadow text-gray-900' : 'text-gray-600'
              }`}
            >
              Раціон дня
            </button>
            <button
              type="button"
              onClick={() => setSubTab('custom')}
              className={`flex-1 py-2 rounded-md ${
                subTab === 'custom' ? 'bg-white shadow text-gray-900' : 'text-gray-600'
              }`}
            >
              Власна база ({customFoods?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('profile')}
              className={`flex-1 py-2 rounded-md ${
                subTab === 'profile' ? 'bg-white shadow text-gray-900' : 'text-gray-600'
              }`}
            >
              Профіль і норма
            </button>
          </div>

          {subTab === 'log' && (
            <div className="space-y-4">
              <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  className="p-2 bg-gray-100 rounded-lg"
                >
                  <ChevronLeft size={16} />
                </button>
                <div className="text-center">
                  <div className="text-sm font-bold text-gray-900">
                    {selectedDate === todayStr ? `Сьогодні (${selectedDate})` : selectedDate}
                  </div>
                  <div
                    className={`text-[10px] font-bold uppercase ${
                      isTrainingDay ? 'text-blue-600' : 'text-gray-500'
                    }`}
                  >
                    {isTrainingDay ? 'День тренування' : 'День відпочинку'} • Норма {norm.targetKcal} ккал
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  className="p-2 bg-gray-100 rounded-lg"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* ШВИДКЕ КОПІЮВАННЯ РАЦІОНУ */}
              <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!yesterdayLogs || yesterdayLogs.length === 0}
                    onClick={() => copyRationFromDate(yesterdayDate)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold border transition-colors ${
                      yesterdayLogs && yesterdayLogs.length > 0
                        ? 'bg-blue-50 text-blue-700 border-blue-200 active:scale-[0.99]'
                        : 'bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed'
                    }`}
                  >
                    {yesterdayLogs && yesterdayLogs.length > 0
                      ? `📋 З учора (${yesterdayLogs.length} поз. • ${Math.round(
                          yesterdayLogs.reduce((s, i) => s + (Number(i.kcal) || 0), 0)
                        )} ккал)`
                      : '📋 З учора (порожньо)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCopyPicker(prev => !prev)}
                    className="py-2 px-3 rounded-lg text-xs font-bold bg-gray-100 text-gray-700 border border-gray-200 active:scale-[0.99]"
                  >
                    {showCopyPicker ? 'Закрити' : 'Інший день…'}
                  </button>
                </div>

                {showCopyPicker && (
                  <div className="pt-2 border-t space-y-2">
                    <div className="text-[10px] font-bold uppercase text-gray-400">
                      Скопіювати раціон з іншого дня:
                    </div>
                    {recentDatesWithLogs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {recentDatesWithLogs.map(([dt, info]) => (
                          <button
                            key={dt}
                            type="button"
                            onClick={() => copyRationFromDate(dt)}
                            className="text-left px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-medium"
                          >
                            <span className="font-bold">{dt}</span> · {info.count} поз. ·{' '}
                            {Math.round(info.kcal)} ккал
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={copySourceDate}
                        onChange={e => setCopySourceDate(e.target.value)}
                        className="flex-1 border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      />
                      <button
                        type="button"
                        disabled={!copySourceDate}
                        onClick={() => copyRationFromDate(copySourceDate)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 disabled:bg-gray-300 text-white text-xs font-bold"
                      >
                        Скопіювати
                      </button>
                    </div>
                  </div>
                )}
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
                    className={`h-full transition-all ${
                      eatenTotals.kcal > norm.targetKcal ? 'bg-orange-500' : 'bg-blue-600'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((eatenTotals.kcal / Math.max(1, norm.targetKcal)) * 100)
                      )}%`
                    }}
                  />
                </div>
                <div className="text-[11px] text-gray-500 flex justify-between">
                  <span>
                    Залишок: <b>{norm.targetKcal - Math.round(eatenTotals.kcal)} ккал</b>
                  </span>
                  <span>
                    Відпочинок: {norm.restKcal} • Тренування: {norm.workoutKcal}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                  <div className="bg-blue-50/70 rounded-lg p-2 border border-blue-100">
                    <div className="text-[10px] font-bold text-blue-700 uppercase">Білки</div>
                    <div className="font-mono font-bold text-gray-900">
                      {eatenTotals.protein.toFixed(0)} / {norm.protein} г
                    </div>
                  </div>
                  <div className="bg-amber-50/70 rounded-lg p-2 border border-amber-100">
                    <div className="text-[10px] font-bold text-amber-700 uppercase">Жири</div>
                    <div className="font-mono font-bold text-gray-900">
                      {eatenTotals.fat.toFixed(0)} / {norm.fat} г
                    </div>
                  </div>
                  <div className="bg-emerald-50/70 rounded-lg p-2 border border-emerald-100">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Вуглеводи</div>
                    <div className="font-mono font-bold text-gray-900">
                      {eatenTotals.carbs.toFixed(0)} / {norm.carbs} г
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3">
                <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setEntryMode('custom')}
                    className={`py-2 rounded-lg ${
                      entryMode === 'custom' ? 'bg-white shadow text-blue-700' : 'text-gray-600'
                    }`}
                  >
                    Власна база
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('barcode')}
                    className={`py-2 rounded-lg ${
                      entryMode === 'barcode' ? 'bg-white shadow text-blue-700' : 'text-gray-600'
                    }`}
                  >
                    Штрих-код / Пошук
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('manual')}
                    className={`py-2 rounded-lg ${
                      entryMode === 'manual' ? 'bg-white shadow text-blue-700' : 'text-gray-600'
                    }`}
                  >
                    Ручний ввід
                  </button>
                </div>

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
                        Власна база порожня. Додайте продукти у вкладці <b>«Власна база»</b> або знайдіть за штрих-кодом.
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
                      <button
                        type="button"
                        onClick={() => lookupByBarcode()}
                        className="px-3 bg-blue-600 text-white rounded-lg font-bold text-xs flex items-center gap-1"
                      >
                        <Barcode size={15} /> Знайти
                      </button>
                      <button
                        type="button"
                        onClick={scanningCamera ? stopCameraScan : startCameraScan}
                        className="px-3 bg-gray-100 border text-gray-800 rounded-lg font-bold text-xs flex items-center gap-1"
                      >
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
                      <button
                        type="button"
                        onClick={lookupByName}
                        className="px-3.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg font-bold text-xs"
                      >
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
                    {lookupError && (
                      <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                        {lookupError}
                      </div>
                    )}

                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {lookupResults.map((res, idx) => (
                        <div key={idx} className="p-2.5 bg-gray-50 border rounded-xl space-y-2">
                          <div className="text-xs font-bold text-gray-900">{res.name}</div>
                          <div className="text-[11px] font-mono text-gray-600">
                            На 100 г: {res.kcal100} ккал • Б {res.protein100} / Ж {res.fat100} / В {res.carbs100}
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => addResultToDayLog(res)}
                              className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold"
                            >
                              У раціон
                            </button>
                            <button
                              type="button"
                              onClick={() => saveResultToCustomDb(res)}
                              className="px-3 py-2 bg-white border rounded-lg text-xs font-bold text-gray-700"
                            >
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
                    <input
                      value={manualName}
                      onChange={e => setManualName(e.target.value)}
                      placeholder="Назва (необов'язково, напр. Обід)"
                      className="w-full p-2.5 border rounded-lg bg-gray-50 text-sm"
                    />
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
                    <input
                      type="number"
                      step="any"
                      value={manualPortionGrams}
                      onChange={e => setManualPortionGrams(e.target.value)}
                      placeholder="Вага порції в г (необов'язково, для перерахунку на 100 г)"
                      className="w-full p-2.5 border rounded-lg bg-gray-50 text-xs font-mono"
                    />
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={alsoSaveToCustom}
                        onChange={e => setAlsoSaveToCustom(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span>Також зберегти у власну базу</span>
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm"
                      >
                        Записати в раціон
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveManualOnlyToCustom}
                        className="px-3.5 bg-gray-100 text-gray-800 border border-gray-300 py-2.5 rounded-lg font-bold text-xs"
                      >
                        У власну базу
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2">
                <div className="text-xs font-bold uppercase text-gray-500">Записи за {selectedDate}</div>
                {!dayLogs || dayLogs.length === 0 ? (
                  <div className="text-xs text-gray-400 py-3 text-center">Записів за цей день ще немає</div>
                ) : (
                  dayLogs.map(log => (
                    <div
                      key={log.id}
                      className="flex justify-between items-center p-2.5 bg-gray-50 rounded-xl border border-gray-100"
                    >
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
              <form
                onSubmit={handleCreateCustomFood}
                className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2.5"
              >
                <div className="text-xs font-bold uppercase text-gray-500">
                  Новий продукт / страва (на 100 г)
                </div>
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
                  <input
                    type="number"
                    step="any"
                    required
                    value={newFoodKcal}
                    onChange={e => setNewFoodKcal(e.target.value)}
                    placeholder="Ккал / 100г *"
                    className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                  />
                  <input
                    type="number"
                    step="any"
                    value={newFoodP}
                    onChange={e => setNewFoodP(e.target.value)}
                    placeholder="Білки / 100г"
                    className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                  />
                  <input
                    type="number"
                    step="any"
                    value={newFoodF}
                    onChange={e => setNewFoodF(e.target.value)}
                    placeholder="Жири / 100г"
                    className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                  />
                  <input
                    type="number"
                    step="any"
                    value={newFoodC}
                    onChange={e => setNewFoodC(e.target.value)}
                    placeholder="Вуглеводи / 100г"
                    className="p-2.5 border rounded-lg bg-gray-50 text-sm font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm"
                >
                  Зберегти у власну базу
                </button>
              </form>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2">
                <div className="text-xs font-bold uppercase text-gray-500">Збережені продукти</div>
                {!customFoods || customFoods.length === 0 ? (
                  <div className="text-xs text-gray-400 py-3 text-center">
                    Поки що немає збережених продуктів
                  </div>
                ) : (
                  customFoods
                    .slice()
                    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk-UA'))
                    .map(f => (
                      <div
                        key={f.id}
                        className="flex justify-between items-center p-2.5 bg-gray-50 rounded-xl border"
                      >
                        <div>
                          <div className="text-xs font-bold text-gray-900">
                            {f.name}{' '}
                            {f.barcode ? (
                              <span className="font-mono text-gray-400">#{f.barcode}</span>
                            ) : null}
                          </div>
                          <div className="text-[11px] font-mono text-gray-500">
                            {f.kcal100} ккал • Б {f.protein100} / Ж {f.fat100} / В {f.carbs100}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => db.foods.delete(f.id)}
                          className="p-2 text-red-500 bg-red-50 rounded-lg"
                        >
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
                  onClick={() =>
                    nutritionSettings.updateNutritionProfile({ ...nutritionProfile, sex: 'male' })
                  }
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    nutritionProfile.sex === 'male'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-gray-50 text-gray-700'
                  }`}
                >
                  Чоловік
                </button>
                <button
                  type="button"
                  onClick={() =>
                    nutritionSettings.updateNutritionProfile({ ...nutritionProfile, sex: 'female' })
                  }
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    nutritionProfile.sex === 'female'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-gray-50 text-gray-700'
                  }`}
                >
                  Жінка
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Вік</label>
                  <input
                    type="number"
                    value={ageInput}
                    onChange={e => {
                      const raw = e.target.value;
                      setAgeInput(raw);
                      const num = Number(raw);
                      if (raw !== '' && !Number.isNaN(num) && num > 0) {
                        nutritionSettings.updateNutritionProfile({ ...nutritionProfile, age: num });
                      }
                    }}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Зріст (см)
                  </label>
                  <input
                    type="number"
                    value={heightInput}
                    onChange={e => {
                      const raw = e.target.value;
                      setHeightInput(raw);
                      const num = Number(raw);
                      if (raw !== '' && !Number.isNaN(num) && num > 0) {
                        nutritionSettings.updateNutritionProfile({ ...nutritionProfile, height: num });
                      }
                    }}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Вага (кг)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={weightInput}
                    onChange={e => {
                      const raw = e.target.value;
                      setWeightInput(raw);
                      const num = Number(raw.replace(',', '.'));
                      if (raw !== '' && !Number.isNaN(num) && num > 0) {
                        nutritionSettings.updateNutritionProfile({ ...nutritionProfile, weight: num });
                      }
                    }}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1.5">
                  Побутова активність
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {activityOptions.map(opt => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() =>
                        nutritionSettings.updateNutritionProfile({
                          ...nutritionProfile,
                          activity: opt.val
                        })
                      }
                      className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                        Math.abs(Number(nutritionProfile.activity) - opt.val) < 0.001
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-gray-50 text-gray-700'
                      }`}
                    >
                      {opt.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                {(['cut', 'maintain', 'bulk'] as const).map(g => {
                  const labels = {
                    cut: 'Схуднення -15%',
                    maintain: 'Підтримка',
                    bulk: 'Набір +15%'
                  };
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        nutritionSettings.updateNutritionProfile({ ...nutritionProfile, goal: g })
                      }
                      className={`py-2 px-1.5 rounded-xl border text-[11px] ${
                        nutritionProfile.goal === g
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-gray-50 text-gray-700'
                      }`}
                    >
                      {labels[g]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Білок (г / кг ваги)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={proteinRateInput}
                    onChange={e => {
                      const raw = e.target.value;
                      setProteinRateInput(raw);
                      const num = Number(raw.replace(',', '.'));
                      if (raw !== '' && !Number.isNaN(num) && num > 0) {
                        nutritionSettings.updateNutritionProfile({
                          ...nutritionProfile,
                          proteinPerKg: num
                        });
                      }
                    }}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Бонус ккал у день трен.
                  </label>
                  <input
                    type="number"
                    step="10"
                    value={bonusKcalInput}
                    onChange={e => {
                      const raw = e.target.value;
                      setBonusKcalInput(raw);
                      const num = Number(raw);
                      if (raw !== '' && !Number.isNaN(num) && num >= 0) {
                        nutritionSettings.updateNutritionProfile({
                          ...nutritionProfile,
                          workoutBonusKcal: num
                        });
                      }
                    }}
                    className="w-full p-2 border rounded-lg bg-gray-50 font-mono"
                  />
                </div>
              </div>

              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
                <div className="font-bold text-blue-900">
                  Розраховані орієнтири (BMR: {norm.bmr} ккал):
                </div>
                <div className="font-mono text-gray-800">
                  День відпочинку: <b>{norm.restKcal} ккал</b>
                </div>
                <div className="font-mono text-gray-800">
                  День тренування: <b>{norm.workoutKcal} ккал</b>
                </div>
                <div className="font-mono text-gray-700">
                  Макроси: Б {norm.protein} г • Ж {norm.fat} г • В {norm.carbs} г
                </div>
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
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 bg-gray-100 rounded-full p-1.5"
          >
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
              ⚠️ Після встановлення відкривайте щоденник лише з іконки на головному екрані: пам&apos;ять Safari та пам&apos;ять іконки розділені.
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">2. Вправи, Шаблони та Групи м&apos;язів</div>
            <p>
              <b>Вправи:</b> довідник рухів із пошуком та фільтром. Натисніть <b>+</b>, щоб створити свою вправу, або <b>«Групи»</b>, щоб додавати, перейменовувати чи видаляти категорії.
            </p>
            <p className="mt-1">
              <b>Тренування:</b> конструктор програм. Можна додати одну вправу кілька разів (окремо під кожен підхід), вказати вагу, еспандер, повтори (<code>10-5-10</code>, <code>5x8</code>) і змінити порядок стрілками.
            </p>
          </div>

          <div>
            <div className="font-bold text-gray-900 mb-1">3. Календар («План»)</div>
            <p>
              <b>Таблиця (7 днів):</b> планування на тиждень, гортання дат свайпом вліво/вправо та картка обраного дня знизу зі швидким стартом і балансом КБЖУ (Факт / План).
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
              Модуль можна увімкнути або вимкнути перемикачем угорі вкладки. Розраховує норму для дня відпочинку та дня тренування, підтримує швидке копіювання раціону з учора або іншого дня, власну базу продуктів, пошук за штрих-кодом/назвою та ручне внесення.
            </p>
          </div>

          <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
            <div className="font-bold text-amber-900 mb-1">6. Резервне копіювання (Бекап)</div>
            <p className="mb-1.5">
              Усі дані зберігаються <b>тільки в пам&apos;яті вашого телефону</b> без серверів і реєстрації. Якщо очистити кеш браузера або видалити іконку — історія зітреться.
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

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-5 bg-blue-600 text-white py-3 rounded-xl font-bold shadow-sm"
        >
          Зрозуміло
        </button>
      </div>
    </div>
  );
}

function DataSync() {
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
    const header = [
      'Дата',
      'Тренування',
      "Група м'язів",
      'Загальний час',
      'Розминка',
      'Основна',
      'Заминка',
      'Вправа',
      'Вага',
      'Еспандер',
      'Повтори',
      'Примітка'
    ];
    const rows: string[] = [header.map(esc).join(',')];
    for (const h of filtered) {
      const w = workouts.find(x => x.id === h.workoutId || x.name === h.workoutName);
      const { warmup, main, cooldown, cleanNote } = parseBreakdown(h.note || '');
      const items =
        h.items && h.items.length > 0
          ? h.items
          : [{ exerciseId: '', weight: '', band: '', reps: '', note: '' }];
      for (const item of items) {
        const ex = exercises.find(e => e.id === item.exerciseId);
        rows.push(
          [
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
          ]
            .map(esc)
            .join(',')
        );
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
      nutritionEnabled: loadNutritionEnabled(),
      nutritionProfile: loadNutritionProfile()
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
        if (typeof data.nutritionEnabled === 'boolean') saveNutritionEnabled(data.nutritionEnabled);
        if (data.nutritionProfile && typeof data.nutritionProfile === 'object') {
          saveNutritionProfile(data.nutritionProfile);
        }

        await db.transaction(
          'rw',
          db.exercises,
          db.workouts,
          db.scheduled,
          db.history,
          db.foods,
          db.foodLogs,
          async () => {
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
          }
        );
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
          type="button"
          onClick={() => setShowGuide(true)}
          className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          📖 Інструкція
        </button>
      </div>

      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm">
          <h3 className="font-bold text-blue-800 mb-2">Аналіз тренувань (CSV)</h3>
          <select
            value={csvPeriod}
            onChange={e => setCsvPeriod(e.target.value as any)}
            className="w-full p-2.5 border rounded-lg mb-3 bg-gray-50 text-sm font-medium"
          >
            <option value="all">За весь час</option>
            <option value="30">За останні 30 днів</option>
            <option value="7">За останні 7 днів</option>
          </select>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={downloadCSV}
              className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <Download size={16} /> Завантажити CSV
            </button>
            <button
              type="button"
              onClick={copyCSV}
              className="flex-1 bg-blue-50 text-blue-700 py-3 rounded-lg font-bold text-sm border border-blue-200 flex items-center justify-center gap-1.5"
            >
              <Copy size={16} /> Скопіювати звіт
            </button>
          </div>
          {copyStatus && (
            <div className="text-xs text-green-600 font-bold mt-2 text-center">{copyStatus}</div>
          )}
        </div>

        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h3 className="font-bold mb-2">Експорт (Повний бекап JSON)</h3>
          <button
            type="button"
            onClick={exportData}
            className="w-full bg-gray-800 text-white py-3 rounded-lg font-bold"
          >
            Вивантажити бекап
          </button>
        </div>

        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h3 className="font-bold mb-2">Відновлення з файлу JSON</h3>
          <input type="file" accept=".json" onChange={importData} className="w-full text-sm" />
        </div>

        <div className="bg-red-50 p-4 rounded-xl border border-red-200 mt-6">
          <h3 className="font-bold text-red-700 mb-2">Небезпечна зона</h3>
          <button
            type="button"
            onClick={clearPhone}
            className="w-full bg-red-600 text-white py-3 rounded-lg font-bold"
          >
            Очистити телефон
          </button>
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
          await db.workouts.bulkAdd(
            initialWorkouts.map(w => ({
              id: generateId(),
              name: w.name,
              muscle: w.muscle,
              note: '',
              items: w.exercises
                .map(exName => ({
                  exerciseId: inserted.find(e => e.name === exName)?.id || '',
                  weight: '',
                  band: '',
                  reps: '',
                  note: ''
                }))
                .filter(it => it.exerciseId !== '')
            }))
          );
        }
      } catch (err) {
        console.error('Помилка ініціалізації БД:', err);
      }
    };
    initDb();
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter basename="/w_jornal">
        <NutritionProvider>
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
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <CalendarIcon size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">План</span>
                </NavLink>
                <NavLink
                  to="/workouts"
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <Activity size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">
                    Тренування
                  </span>
                </NavLink>
                <NavLink
                  to="/exercises"
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <Dumbbell size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Вправи</span>
                </NavLink>
                <NavLink
                  to="/timer"
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <TimerIcon size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Таймер</span>
                </NavLink>
                <NavLink
                  to="/nutrition"
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <Utensils size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">
                    Харчування
                  </span>
                </NavLink>
                <NavLink
                  to="/data"
                  className={({ isActive }) =>
                    `flex flex-col items-center w-1/6 ${isActive ? 'text-blue-600' : 'text-gray-500'}`
                  }
                >
                  <Settings size={20} />
                  <span className="text-[8px] mt-1 font-bold uppercase truncate max-w-full">Дані</span>
                </NavLink>
              </nav>
            </div>
          </TimerProvider>
        </NutritionProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
