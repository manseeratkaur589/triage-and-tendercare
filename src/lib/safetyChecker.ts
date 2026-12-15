import { MedicineItem } from '../data/medicines';

export interface DuplicateAlert {
  ingredient: string;
  conflictingBrands: string[];
  warningMessage: string;
}

export function checkDuplicateIngredients(selectedMedicines: MedicineItem[]): DuplicateAlert[] {
  const ingredientMap: Record<string, string[]> = {};

  selectedMedicines.forEach((med) => {
    med.genericIngredients.forEach((ingredient) => {
      const normalized = ingredient.trim();
      if (!ingredientMap[normalized]) {
        ingredientMap[normalized] = [];
      }
      if (!ingredientMap[normalized].includes(med.brandName)) {
        ingredientMap[normalized].push(med.brandName);
      }
    });
  });

  const alerts: DuplicateAlert[] = [];
  Object.entries(ingredientMap).forEach(([ingredient, brands]) => {
    if (brands.length > 1) {
      alerts.push({
        ingredient,
        conflictingBrands: brands,
        warningMessage: `Duplicate Active Ingredient Detected: ${brands.join(' & ')} both contain ${ingredient}. Taking both together may cause accidental overdose.`
      });
    }
  });

  return alerts;
}

export function groupScheduleByTiming(selectedMedicines: MedicineItem[]) {
  return {
    Morning: selectedMedicines.filter((m) => m.defaultTiming === 'Morning'),
    Afternoon: selectedMedicines.filter((m) => m.defaultTiming === 'Afternoon'),
    Night: selectedMedicines.filter((m) => m.defaultTiming === 'Night')
  };
}

export function speakMedicineInstruction(text: string, lang: 'en-IN' | 'hi-IN' | 'pa-IN' = 'en-IN') {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }
}
