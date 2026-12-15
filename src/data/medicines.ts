export interface MedicineItem {
  id: string;
  brandName: string;
  genericIngredients: string[];
  category: 'Fever & Pain' | 'Acidity & Digestion' | 'Allergy & Cold' | 'Antibiotic' | 'Chronic & Supplements';
  simplePurpose: string;
  foodInstruction: 'Before Meal' | 'After Meal' | 'Anytime';
  defaultTiming: 'Morning' | 'Afternoon' | 'Night';
  prescriptionRequired: boolean;
  voiceSummary: {
    en: string;
    hi: string;
    pa: string;
  };
}

export const MEDICINES_DB: MedicineItem[] = [
  {
    id: 'dolo-650',
    brandName: 'Dolo 650',
    genericIngredients: ['Paracetamol'],
    category: 'Fever & Pain',
    simplePurpose: 'Reduces fever and relieves body ache or headache.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Morning',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Dolo 650 is for fever and body pain. Take one tablet after food.',
      hi: 'डोलो 650 बुखार और शरीर दर्द के लिए है। खाना खाने के बाद एक गोली लें।',
      pa: 'ਡੋਲੋ 650 ਬੁਖਾਰ ਅਤੇ ਸਰੀਰ ਦੇ ਦਰਦ ਲਈ ਹੈ। ਖਾਣਾ ਖਾਣ ਤੋਂ ਬਾਅਦ ਇੱਕ ਗੋਲੀ ਲਓ।'
    }
  },
  {
    id: 'calpol-650',
    brandName: 'Calpol 650',
    genericIngredients: ['Paracetamol'],
    category: 'Fever & Pain',
    simplePurpose: 'Reduces high fever and mild-to-moderate pain.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Afternoon',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Calpol 650 contains Paracetamol for fever. Take after meals.',
      hi: 'कैलपोल 650 बुखार की दवा है। इसे खाना खाने के बाद लें।',
      pa: 'ਕੈਲਪੋਲ 650 ਬੁਖਾਰ ਦੀ ਦਵਾਈ ਹੈ। ਇਸਨੂੰ ਖਾਣਾ ਖਾਣ ਤੋਂ ਬਾਅਦ ਲਓ।'
    }
  },
  {
    id: 'combiflam',
    brandName: 'Combiflam',
    genericIngredients: ['Ibuprofen', 'Paracetamol'],
    category: 'Fever & Pain',
    simplePurpose: 'Relieves strong body pain, toothache, and swelling.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Night',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Combiflam is for strong pain and swelling. Always take after food to protect your stomach.',
      hi: 'कॉम्बिफ्लेम तेज दर्द और सूजन के लिए है। इसे हमेशा खाना खाने के बाद लें।',
      pa: 'ਕੌਂਬੀਫਲੇਮ ਤੇਜ਼ ਦਰਦ ਅਤੇ ਸੋਜ ਲਈ ਹੈ। ਇਸਨੂੰ ਹਮੇਸ਼ਾ ਖਾਣਾ ਖਾਣ ਤੋਂ ਬਾਅਦ ਲਓ।'
    }
  },
  {
    id: 'pantocid-40',
    brandName: 'Pantocid 40',
    genericIngredients: ['Pantoprazole'],
    category: 'Acidity & Digestion',
    simplePurpose: 'Reduces stomach acid, heartburn, and gas.',
    foodInstruction: 'Before Meal',
    defaultTiming: 'Morning',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Pantocid 40 is for acidity and gas. Take one tablet empty stomach before breakfast.',
      hi: 'पैंटोसिड 40 एसिडिटी और गैस के लिए है। सुबह नाश्ते से पहले खाली पेट लें।',
      pa: 'ਪੈਂਟੋਸਿਡ 40 ਤੇਜ਼ਾਬ ਅਤੇ ਗੈਸ ਲਈ ਹੈ। ਸਵੇਰੇ ਨਾਸ਼ਤੇ ਤੋਂ ਪਹਿਲਾਂ ਖਾਲੀ ਪੇਟ ਲਓ।'
    }
  },
  {
    id: 'pan-d',
    brandName: 'Pan-D',
    genericIngredients: ['Pantoprazole', 'Domperidone'],
    category: 'Acidity & Digestion',
    simplePurpose: 'Treats acidity, acid reflux, and nausea.',
    foodInstruction: 'Before Meal',
    defaultTiming: 'Morning',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Pan-D treats acidity and nausea. Take before breakfast.',
      hi: 'पैन-डी एसिडिटी और उल्टी जैसा मन होने पर ली जाती है। नाश्ते से पहले लें।',
      pa: 'ਪੈਨ-ਡੀ ਤੇਜ਼ਾਬ ਅਤੇ ਜੀ ਕੱਚਾ ਹੋਣ ਲਈ ਹੈ। ਨਾਸ਼ਤੇ ਤੋਂ ਪਹਿਲਾਂ ਲਓ।'
    }
  },
  {
    id: 'cheston-cold',
    brandName: 'Cheston Cold',
    genericIngredients: ['Paracetamol', 'Cetirizine', 'Phenylephrine'],
    category: 'Allergy & Cold',
    simplePurpose: 'Relieves runny nose, sneezing, blocked nose, and mild fever.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Night',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Cheston Cold relieves cold, sneezing, and mild fever. Take after food; may cause slight drowsiness.',
      hi: 'चेस्टन कोल्ड जुकाम, छींक और हल्के बुखार के लिए है। खाना खाने के बाद लें।',
      pa: 'ਚੈਸਟਨ ਕੋਲਡ ਜ਼ੁਕਾਮ, ਛਿੱਕਾਂ ਅਤੇ ਹਲਕੇ ਬੁਖਾਰ ਲਈ ਹੈ। ਖਾਣਾ ਖਾਣ ਤੋਂ ਬਾਅਦ ਲਓ।'
    }
  },
  {
    id: 'cetirizine',
    brandName: 'Cetirizine (Okacet)',
    genericIngredients: ['Cetirizine'],
    category: 'Allergy & Cold',
    simplePurpose: 'Controls sneezing, runny nose, and skin itching.',
    foodInstruction: 'Anytime',
    defaultTiming: 'Night',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Cetirizine is for allergy and sneezing. Best taken at night as it can make you sleepy.',
      hi: 'सेटिरिज़िन एलर्जी और छींक के लिए है। इसे रात को लेना बेहतर है क्योंकि इससे नींद आ सकती है।',
      pa: 'ਸਿਟਰੀਜ਼ੀਨ ਐਲਰਜੀ ਅਤੇ ਛਿੱਕਾਂ ਲਈ ਹੈ। ਇਸਨੂੰ ਰਾਤ ਨੂੰ ਲੈਣਾ ਬਿਹਤਰ ਹੈ ਕਿਉਂਕਿ ਇਸ ਨਾਲ ਨੀਂਦ ਆ ਸਕਦੀ ਹੈ।'
    }
  },
  {
    id: 'azithral-500',
    brandName: 'Azithral 500',
    genericIngredients: ['Azithromycin'],
    category: 'Antibiotic',
    simplePurpose: 'Antibiotic for throat and respiratory bacterial infections.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Afternoon',
    prescriptionRequired: true,
    voiceSummary: {
      en: 'Azithral 500 is a prescription antibiotic. Complete the full course prescribed by your doctor.',
      hi: 'एज़िथ्रल 500 एक एंटीबायोटिक है। डॉक्टर द्वारा बताया गया पूरा कोर्स ज़रूर पूरा करें।',
      pa: 'ਅਜ਼ੀਥਰਲ 500 ਇੱਕ ਐਂਟੀਬਾਇਓਟਿਕ ਹੈ। ਡਾਕਟਰ ਵੱਲੋਂ ਦੱਸਿਆ ਪੂਰਾ ਕੋਰਸ ਜ਼ਰੂਰ ਪੂਰਾ ਕਰੋ।'
    }
  },
  {
    id: 'telma-40',
    brandName: 'Telma 40',
    genericIngredients: ['Telmisartan'],
    category: 'Chronic & Supplements',
    simplePurpose: 'Controls high blood pressure.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Morning',
    prescriptionRequired: true,
    voiceSummary: {
      en: 'Telma 40 controls blood pressure. Take daily at the same time in the morning.',
      hi: 'टेल्मा 40 ब्लड प्रेशर को कंट्रोल करती है। इसे रोज़ सुबह एक ही समय पर लें।',
      pa: 'ਟੈਲਮਾ 40 ਬਲੱਡ ਪ੍ਰੈਸ਼ਰ ਨੂੰ ਕੰਟਰੋਲ ਕਰਦੀ ਹੈ। ਇਸਨੂੰ ਰੋਜ਼ ਸਵੇਰੇ ਇੱਕੋ ਸਮੇਂ ਲਓ।'
    }
  },
  {
    id: 'becosules',
    brandName: 'Becosules',
    genericIngredients: ['Vitamin B-Complex', 'Vitamin C'],
    category: 'Chronic & Supplements',
    simplePurpose: 'Daily vitamin supplement for weakness and mouth ulcers.',
    foodInstruction: 'After Meal',
    defaultTiming: 'Morning',
    prescriptionRequired: false,
    voiceSummary: {
      en: 'Becosules is a daily multivitamin capsule. Take one after breakfast.',
      hi: 'बिकोसूल्स एक मल्टीविटामिन कैप्सूल है। रोज़ नाश्ते के बाद एक कैप्सूल लें।',
      pa: 'ਬੀਕੋਸੂਲਜ਼ ਇੱਕ ਮਲਟੀਵਿਟਾਮਿਨ ਕੈਪਸੂਲ ਹੈ। ਰੋਜ਼ ਨਾਸ਼ਤੇ ਤੋਂ ਬਾਅਦ ਇੱਕ ਕੈਪਸੂਲ ਲਓ।'
    }
  }
];
