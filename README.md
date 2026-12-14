MedVision OS — AI Clinical Vision for Patients and Doctors

Live Demo: vercel.app
(Click Enter as demo patient or Enter as demo doctor on the home screen for instant 1-click access—no account required.)

Overview:

MedVision OS is a dual-portal clinical vision and telemedicine platform designed to bridge Computer-Aided Diagnosis (CAD) with patient care delivery. Patients track vitals and capture wound/skin images from home, while doctors review scans using AI-assisted segmentation, multi-modal report verification, and real-time consultation tools.

Key Features:

Patient Portal:

• Home Vitals & Triage Tracking: Log heart rate (BPM), body temperature (°C/°F), and blood oxygen (SpO₂) with automated threshold alerts.
• AI Wound & Skin Scanner: Photograph wounds or skin conditions and receive clear, plain-language AI summaries and healing progression tracking.
• Connected Care & Equipment Ordering: Chat directly with clinicians, receive digital prescriptions, and order home medical devices online.

Doctor Portal:

• Live Triage Queue: Monitor incoming patient vitals and prioritize high-risk cases in real time.
• AI Computer Vision & Referring Segmentation: Analyze wound tissue segmentation (necrotic vs. healing), Psoriasis PASI severity scores, and voice/text-guided radiology segmentation.
• Multi-Modal Report & Lab Verification: Cross-check medical imaging and live vitals against clinical notes to flag discrepancies, plus automated blood cell/microscopy analysis.
• Telemedicine & E-Prescriptions: Issue digital prescriptions and dispatch home monitoring equipment directly inside the patient chat.

Tech Stack:

• Frontend & UI: React, TypeScript, Tailwind CSS, TanStack Router, Framer Motion, Three.js / React Three Fiber
• Localization: Multi-language interface (EN, 繁體中文, हिन्दी, ES)
• AI Architecture Ready: Modular inference API layer built for PyTorch + FastAPI backends (U-Net/SegFormer, BiomedCLIP + SAM, YOLOv11, Whisper)
• Deployment: GitHub + Vercel

Local Setup:

bash
git clone https://github.com
cd triage-and-tendercare
npm install
npm run dev
Use code with caution.
Disclaimer: Demonstration prototype only. Not a certified medical device and not a substitute for professional clinical diagnosis.
