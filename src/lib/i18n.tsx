import React, { createContext, useContext, useEffect, useState } from 'react';
import type { McCategory, McProgramMode } from '../shared/types';

export type Language = 'it' | 'en';

const STORAGE_KEY = 'mc_bridge_lang';

const CATEGORY_EN: Record<McCategory, string> = {
  'Piatti principali': 'Main Dishes',
  'Zuppe & stufati': 'Soups & Stews',
  'Salse e condimenti': 'Sauces & Dressings',
  Contorni: 'Side Dishes',
  Insalate: 'Salads',
  Spuntini: 'Snacks',
  Antipasti: 'Appetizers',
  'One-Pot / All-in-One': 'One-Pot / All-in-One',
  Dolci: 'Desserts',
  'Cuocere al forno': 'Baking',
  Colazione: 'Breakfast',
  Cena: 'Dinner',
  Bevande: 'Drinks',
  'Marmellate & gelatina': 'Jams & Jellies',
  'Alimenti per bambini': 'Baby Food',
  Tagliaverdure: 'Vegetable Slicer',
  Vegano: 'Vegan',
  Vegetariano: 'Vegetarian',
  'Cucina italiana': 'Italian Cuisine',
  'Cucina tedesca': 'German Cuisine',
  'Cucina francese': 'French Cuisine',
  'Cucina spagnola': 'Spanish Cuisine',
  'Cucina polacca': 'Polish Cuisine',
};

const PROGRAM_EN: Record<McProgramMode, string> = {
  manual: 'Manual',
  rosolare: 'Searing',
  cottura_lenta: 'Slow Cooking',
  cuocere: 'Cooking / Boiling',
  impastare: 'Kneading',
  vapore: 'Steaming',
  frullare: 'Pureeing',
  turbo: 'Turbo',
  prep: 'Prep / Scale',
  external: 'Off-Device (Oven / Manual)',
};

const PROGRAM_IT: Record<McProgramMode, string> = {
  manual: 'Manuale',
  rosolare: 'Rosolare',
  cottura_lenta: 'Cottura lenta',
  cuocere: 'Cuocere / Bollire',
  impastare: 'Impastare',
  vapore: 'Cottura a vapore',
  frullare: 'Frullare / Passare',
  turbo: 'Turbo',
  prep: 'Preparazione / Bilancia',
  external: 'Fuori dal boccale (Forno / Manuale)',
};

export function formatCategoryLabel(category: McCategory, lang: Language): string {
  return lang === 'en' ? CATEGORY_EN[category] || category : category;
}

export function formatProgramLabel(program: McProgramMode, lang: Language): string {
  return lang === 'en' ? PROGRAM_EN[program] || program : PROGRAM_IT[program] || program;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  dateLocale: string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'it',
  setLang: () => {},
  dateLocale: 'it-IT',
});

function detectInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'it' || saved === 'en') return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return 'it';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        dateLocale: lang === 'en' ? 'en-US' : 'it-IT',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      role="group"
      aria-label={lang === 'en' ? 'Interface language' : 'Lingua interfaccia'}
      className={`inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('it')}
        aria-pressed={lang === 'it'}
        className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
          lang === 'it'
            ? 'bg-white text-slate-900 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        IT
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
          lang === 'en'
            ? 'bg-white text-slate-900 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
    </div>
  );
}
