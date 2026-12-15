import React, { useState } from 'react';
import Tesseract from 'tesseract.js';
import { MEDICINES_DB, MedicineItem } from '../data/medicines';
import {
  checkDuplicateIngredients,
  groupScheduleByTiming,
  speakMedicineInstruction,
} from '../lib/safetyChecker';

interface SampleStrip {
  medId: string;
  label: string;
  subtitle: string;
  badgeColor: string;
  stripColor: string;
}

const VISUAL_SAMPLES: SampleStrip[] = [
  {
    medId: 'dolo-650',
    label: 'Dolo 650mg Strip',
    subtitle: 'Paracetamol IP 650mg • Fever & Pain',
    badgeColor: 'bg-blue-600 text-white',
    stripColor: 'from-blue-50 to-sky-100 border-blue-200',
  },
  {
    medId: 'combiflam',
    label: 'Combiflam Strip',
    subtitle: 'Ibuprofen 400mg + Paracetamol 325mg',
    badgeColor: 'bg-rose-600 text-white',
    stripColor: 'from-rose-50 to-orange-100 border-rose-200',
  },
  {
    medId: 'pantocid-40',
    label: 'Pantocid 40 Strip',
    subtitle: 'Pantoprazole 40mg • Acidity & Gas',
    badgeColor: 'bg-amber-600 text-white',
    stripColor: 'from-amber-50 to-yellow-100 border-amber-200',
  },
  {
    medId: 'cheston-cold',
    label: 'Cheston Cold Strip',
    subtitle: 'Paracetamol + Cetirizine + Phenylephrine',
    badgeColor: 'bg-emerald-600 text-white',
    stripColor: 'from-emerald-50 to-teal-100 border-emerald-200',
  },
];

export function MedicationAssistant() {
  const [selectedLang, setSelectedLang] = useState<'en' | 'hi' | 'pa'>('en');
  const [scannedMed, setScannedMed] = useState<MedicineItem | null>(MEDICINES_DB[0] ?? null);
  const [pillBox, setPillBox] = useState<MedicineItem[]>(() =>
    [MEDICINES_DB[0], MEDICINES_DB[3]].filter((item): item is MedicineItem => Boolean(item))
  );
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState<string>('');
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [activeSampleId, setActiveSampleId] = useState<string>('dolo-650');
  const [isScanning, setIsScanning] = useState(false);

  const langMap = {
    en: 'en-IN',
    hi: 'hi-IN',
    pa: 'pa-IN',
  } as const;

  const duplicateAlerts = checkDuplicateIngredients(pillBox);
  const schedule = groupScheduleByTiming(pillBox);
  const firstAlert = duplicateAlerts[0];

  const handleSelectSample = (sample: SampleStrip) => {
    const matched = MEDICINES_DB.find((m) => m.id === sample.medId) ?? null;
    setActiveSampleId(sample.medId);
    setUploadedPreview(null);
    setOcrRawText('');
    setOcrStatus('');
    setIsScanning(true);

    setTimeout(() => {
      setScannedMed(matched);
      setIsScanning(false);
      if (matched) {
        speakMedicineInstruction(matched.voiceSummary[selectedLang], langMap[selectedLang]);
      }
    }, 350);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setUploadedPreview(previewUrl);
    setActiveSampleId('');
    setIsScanning(true);
    setOcrRawText('');
    setOcrStatus('Running real-time OCR on medicine strip...');

    try {
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m: any) => {
          if (m.status === 'recognizing text') {
            setOcrStatus(`Reading strip text: ${Math.round(m.progress * 100)}%`);
          }
        },
      });

      const extractedText = result.data.text || '';
      const cleanedText = extractedText.replace(/\s+/g, ' ').trim();
      setOcrRawText(cleanedText.slice(0, 140) || 'No clear text detected');

      const searchCorpus = `${cleanedText} ${file.name}`.toLowerCase();

      const matched =
        MEDICINES_DB.find((m) => {
          const brandFirstWord = m.brandName.toLowerCase().split(' ')[0] ?? '';
          const brandMatch = brandFirstWord.length > 2 && searchCorpus.includes(brandFirstWord);
          const ingredientMatch = m.genericIngredients.some(
            (ing) => ing.length > 3 && searchCorpus.includes(ing.toLowerCase())
          );
          return brandMatch || ingredientMatch;
        }) ?? null;

      if (matched) {
        setScannedMed(matched);
        setOcrStatus(`OCR Match Found: ${matched.brandName}`);
        speakMedicineInstruction(matched.voiceSummary[selectedLang], langMap[selectedLang]);
      } else {
        setOcrStatus('Text scanned, but medicine not in 10-item database. Pick manually below.');
      }
    } catch {
      setOcrStatus('OCR failed on this image. Try a clearer photo or select a sample.');
    } finally {
      setIsScanning(false);
    }
  };

  const addToPillBox = (med: MedicineItem) => {
    if (!pillBox.some((item) => item.id === med.id)) {
      setPillBox([...pillBox, med]);
    }
  };

  const removeFromPillBox = (id: string) => {
    setPillBox(pillBox.filter((item) => item.id !== id));
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6 text-slate-900">
      {/* Header & Language Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-700 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Medication Adherence & Pill Safety Assistant
          </h1>
          <p className="text-sm text-slate-300">
            Scan real medicine strips with OCR, prevent duplicate overdoses, and listen in your language.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-300">Voice Language:</span>
          {(['en', 'hi', 'pa'] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => setSelectedLang(lang)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition ${
                selectedLang === lang
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी' : 'ਪੰਜਾਬੀ'}
            </button>
          ))}
        </div>
      </div>

      {/* Duplicate Ingredient Warning Banner */}
      {firstAlert && (
        <div className="bg-red-50 border-l-4 border-red-600 p-4 rounded-md space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-red-800 font-bold text-sm">
              ⚠️ Safety Alert: Duplicate Active Ingredient Detected!
            </h2>
            <button
              onClick={() => speakMedicineInstruction(firstAlert.warningMessage, 'en-IN')}
              className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 font-semibold"
            >
              🔊 Read Warning
            </button>
          </div>
          {duplicateAlerts.map((alert) => (
            <p key={alert.ingredient} className="text-xs text-red-700 font-medium">
              {alert.warningMessage}
            </p>
          ))}
        </div>
      )}

      {/* Visual Sample Strip Gallery */}
      <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base text-slate-900">
              Sample Medicine Strips (Click Any Sample to Demo Scan)
            </h2>
            <p className="text-xs text-slate-500">
              Pre-loaded blister strip samples with composition details for live presentation
            </p>
          </div>
          <span className="text-xs font-semibold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-200">
            Real OCR + 4 Samples
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {VISUAL_SAMPLES.map((sample) => {
            const isSelected = activeSampleId === sample.medId;
            return (
              <button
                key={sample.medId}
                onClick={() => handleSelectSample(sample)}
                className={`text-left rounded-xl p-3 border-2 transition bg-gradient-to-br ${sample.stripColor} ${
                  isSelected
                    ? 'ring-2 ring-blue-600 border-blue-600 shadow-md'
                    : 'hover:shadow-sm'
                }`}
              >
                <div className="bg-white/90 rounded-lg p-2.5 mb-2.5 border border-slate-200 shadow-inner">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${sample.badgeColor}`}>
                      Rx Strip
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">10 TABS</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 py-1">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-3 w-full rounded-full bg-slate-200 border border-slate-300 block"
                      />
                    ))}
                  </div>
                </div>

                <p className="font-bold text-sm text-slate-900">{sample.label}</p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{sample.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scanner + Detected Result */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-sm space-y-4">
          <h2 className="font-bold text-base text-slate-900">
            1. Live OCR Strip Scanner (Upload Photo)
          </h2>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:border-blue-500 transition bg-slate-50">
            <span className="text-sm font-semibold text-blue-600">
              Upload or Capture Medicine Strip Photo
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Tesseract OCR reads printed medicine name & ingredients
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          {uploadedPreview && (
            <div className="space-y-2">
              <img
                src={uploadedPreview}
                alt="Uploaded medicine strip"
                className="h-32 w-full object-contain rounded border bg-slate-50"
              />
              {ocrStatus && (
                <p className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded border border-blue-200">
                  {ocrStatus}
                </p>
              )}
              {ocrRawText && (
                <p className="text-[11px] font-mono text-slate-600 bg-slate-100 p-2 rounded border">
                  <strong>Extracted OCR Text:</strong> "{ocrRawText}"
                </p>
              )}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">
              All Household Medicines in Database:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MEDICINES_DB.map((med) => (
                <button
                  key={med.id}
                  onClick={() => {
                    setScannedMed(med);
                    setActiveSampleId(med.id);
                    speakMedicineInstruction(med.voiceSummary[selectedLang], langMap[selectedLang]);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-full border transition ${
                    scannedMed?.id === med.id
                      ? 'bg-blue-600 border-blue-600 text-white font-semibold'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                >
                  {med.brandName}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Detected Medicine Result Card */}
        <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-sm flex flex-col justify-between space-y-4">
          {isScanning ? (
            <div className="flex flex-col items-center justify-center h-full text-sm text-blue-600 font-semibold space-y-2">
              <span>{ocrStatus || 'Analyzing strip label & active ingredients...'}</span>
            </div>
          ) : scannedMed ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs uppercase tracking-wide text-blue-600 font-bold">
                      {scannedMed.category}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900">{scannedMed.brandName}</h3>
                  </div>
                  <button
                    onClick={() =>
                      speakMedicineInstruction(
                        scannedMed.voiceSummary[selectedLang],
                        langMap[selectedLang]
                      )
                    }
                    className="px-3 py-1.5 bg-green-600 text-white text-xs font-semibold rounded-lg hover:bg-green-700"
                  >
                    🔊 Listen ({selectedLang.toUpperCase()})
                  </button>
                </div>

                <div className="text-xs bg-slate-50 border border-slate-200 p-3 rounded-lg space-y-1.5 text-slate-800">
                  <p>
                    <strong className="text-slate-900">Active Ingredients:</strong>{' '}
                    {scannedMed.genericIngredients.join(' + ')}
                  </p>
                  <p>
                    <strong className="text-slate-900">Purpose:</strong> {scannedMed.simplePurpose}
                  </p>
                  <p>
                    <strong className="text-slate-900">How to Take:</strong>{' '}
                    {scannedMed.foodInstruction} ({scannedMed.defaultTiming})
                  </p>
                </div>

                {scannedMed.prescriptionRequired && (
                  <div className="text-xs bg-amber-50 border border-amber-300 text-amber-900 p-2.5 rounded">
                    <strong>Prescription Notice:</strong> Take only as prescribed by a doctor.
                    Complete the full course if this is an antibiotic.
                  </div>
                )}

                <p className="text-sm italic text-slate-800 bg-blue-50 border border-blue-100 p-3 rounded">
                  "{scannedMed.voiceSummary[selectedLang]}"
                </p>
              </div>

              <button
                onClick={() => addToPillBox(scannedMed)}
                className="w-full py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition"
              >
                + Add to My Daily Pill Box
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Daily Schedule Section */}
      <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-sm space-y-4">
        <h2 className="font-bold text-base text-slate-900">
          2. My Active Daily Pill Box & Routine
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['Morning', 'Afternoon', 'Night'] as const).map((slot) => (
            <div key={slot} className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
              <h3 className="font-bold text-sm text-slate-900 border-b border-slate-200 pb-1">
                {slot}
              </h3>
              {schedule[slot].length === 0 ? (
                <p className="text-xs text-slate-500">No medicines scheduled</p>
              ) : (
                schedule[slot].map((med) => (
                  <div
                    key={med.id}
                    className="flex items-center justify-between bg-white p-2.5 rounded border border-slate-200 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{med.brandName}</p>
                      <p className="text-slate-600">{med.foodInstruction}</p>
                    </div>
                    <button
                      onClick={() => removeFromPillBox(med.id)}
                      className="text-red-600 hover:text-red-800 font-bold px-1.5"
                      title="Remove"
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-400 text-center">
        Disclaimer: This tool is a medication organization and decision-support prototype. Always
        verify dosages and prescriptions with a licensed doctor or pharmacist.
      </p>
    </div>
  );
}
