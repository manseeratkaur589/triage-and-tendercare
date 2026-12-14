# Triage And Tendercare

Act as a Principal Full-Stack Architect, 3D WebGL Developer, and Healthcare UX Designer. Build a complete, production-grade, mobile-first Progressive Web App (PWA) called "MedVision OS" using Next.js 14+ (App Router), TypeScript, Tailwind CSS, Shadcn UI, Framer Motion, and React Three Fiber / Three.js.

### 1. DUAL-ROLE AUTHENTICATION & ONBOARDING PORTAL (DOCTOR VS. PATIENT)

Create a sleek, animated split-portal landing & login experience with instant 1-click "Demo Role Switcher" (plus standard email/ID login) so reviewers and professors can immediately test both portals without friction:

- **Patient Portal (`role: "patient"`):** Focused on self-triage, logging live vitals (heartbeat, fever/temperature, SpO2), capturing wound/skin photos via mobile camera, chatting with assigned doctors, viewing AI scan summaries in plain language, and ordering prescribed medicines or home medical devices online.

- **Doctor / Clinician Portal (`role: "doctor"`):** Focused on multi-patient triage queues, advanced AI computer vision workspaces (semantic segmentation, voice/text referring segmentation, Grad-CAM explainability heatmaps, multi-modal report verification), synthetic dataset generation, real-time patient chat, and issuing digital prescriptions + medical equipment orders.

- Persist role state cleanly via React Context + `localStorage` and display a persistent top-bar badge allowing instant switching between **Doctor View** and **Patient View** for live demonstrations.

### 2. VISUAL AESTHETIC, COLOR PALETTE & INTERACTIVE 3D ENGINE

- **Color System:** Support seamless Dark Mode (default) and Light Mode:

  - *Dark Clinical Canvas:* Deep Obsidian Navy (`#060B19`) background, Translucent Glassmorphic Cards (`#0F172A` with `backdrop-blur-xl` and `1px solid rgba(56, 189, 248, 0.15)` borders).

  - *Brand & Functional Accents:* Biometric Teal (`#14B8A6`) for healthy vitals and healing tissue; Electric Cyan (`#06B6D4`) for AI segmentation polygons and 3D wireframe highlights; Royal Indigo (`#6366F1`) for doctor clinical tools; Alert Coral (`#F43F5E`) for fever warnings, necrotic tissue, or diagnostic mismatches.

- **3D Interactive Anatomy & Triage Engine (React Three Fiber / Three.js):**

  - Build a rotating, interactive 3D human body/organ hologram on the main dashboard using Three.js with custom glowing Fresnel/wireframe shaders.

  - Clicking/tapping hotspots on the 3D model (e.g., *Thoracic/Lungs*, *Dermal/Limbs*, *Vascular/Blood*) smoothly zooms the camera with Framer Motion and opens the corresponding AI diagnostic module.

  - Ensure graceful WebGL fallback so it runs at 60fps on both mid-range smartphones and desktop browsers.

- **Micro-Animations (Framer Motion):**

  - Live animated SVG ECG heartbeat waveform synced to the patient's current BPM value.

  - Laser-scan sweep animation over uploaded medical images while AI segmentation masks and Grad-CAM heatmaps fade in.

  - Smooth mobile bottom-sheet drawers and spring-physics transitions between views.

### 3. GLOBAL MULTI-LANGUAGE (i18n) & CROSS-DEVICE PWA SUPPORT

- **Multi-Language Switcher:** Place a prominent language selector in the header supporting **English (EN), Traditional Chinese (繁體中文), Hindi (हिन्दी), and Spanish (ES)**. Store all UI labels, medical terms, and patient guidance in clean `/locales/*.json` dictionaries so switching languages updates the entire app instantaneously.

- **Universal Device Responsiveness & PWA:**

  - Adaptive layout: Collapsible clinical sidebar on desktop/tablet; thumb-friendly floating bottom navigation bar on mobile phones.

  - Include a complete `public/manifest.json`, service worker configuration, and mobile viewport meta tags so any user worldwide can install "MedVision OS" onto iOS, Android, Windows, or macOS home screens.

### 4. COMPLETE CLINICAL & AI MODULES (SHARED & ROLE-SPECIFIC VIEWS)

#### A. Global Live Vitals & Triage Telemetry Header (Visible in Both Portals)

- Interactive patient vitals bar displaying **Heart Rate (BPM)** with animated pulse graph, **Body Temperature (°C / °F toggle)** with automatic red fever alert badge above 38.0°C, and **Blood Oxygen (SpO2 %)**.

- **Patient View:** Allows manual entry or simulated wearable Bluetooth sync, automatically alerting their doctor if vitals cross critical thresholds.

- **Doctor View:** Streams the active patient's live vitals directly into the AI diagnostic models as clinical context.

#### B. Module 1: Dermatology & Chronic Wound Healing Studio

- *Combines: Chronic Wound Tracker + Psoriasis PASI Calculator + Skin Lesion Analyzer.*

- **Features:** Drag-and-drop or mobile camera capture with an on-screen **Reference Coin Calibration Ring** to compute real-world physical area ($\text{cm}^2$).

- **AI Visualization:** Interactive layer toggles for **Semantic Segmentation Masks** (color-coding necrotic tissue, slough, and healthy granulation tissue), **Grad-CAM Explainability Heatmap**, and a **Timeline Progression Chart** tracking wound shrinkage over weeks.

- **Psoriasis PASI Engine:** Automatically calculates Erythema (redness), Induration (thickness), Desquamation (scaling), and total PASI severity score.

#### C. Module 2: Voice & Text Referring Radiology Co-Pilot (Doctor Workspace)

- *Combines: Voice-Guided Surgical/Radiology Co-Pilot + Text-Guided Referring Image Segmentation.*

- **Features:** High-contrast DICOM/X-ray/CT viewer with zoom, pan, and contrast sliders.

- **Multimodal Prompting:** Includes a **Voice Command Microphone** (Web Speech API + Whisper backend hook) and text prompt box where doctors say or type natural phrases like *"Segment the lower-left pulmonary nodule"* or *"Highlight pleural effusion"*.

- **AI Visualization:** Renders crisp vector polygon segmentation masks, confidence scores, and bounding boxes over the target anatomical region.

#### D. Module 3: Multi-Modal Diagnostic Assistant & Report Verifier

- *Combines: Multi-Modal Diagnostic Assistant + Radiology Report Verifier.*

- **Features:** Split-screen clinical workstation pairing the uploaded medical scan + live patient vitals (fever/BPM) against a doctor's draft clinical text report.

- **AI Audit Engine:** Automatically generates a structured diagnostic summary and runs a **Cross-Modal Consistency Check**—displaying a high-priority Coral Alert Banner if contradictions exist (e.g., draft report states *"Lungs clear, afebrile"* while vision model detects fluid opacity and vitals show `39.1°C` fever).

#### E. Module 4: Clinical Lab Microscopy & Synthetic Data Sandbox (Doctor & Researcher Workspace)

- **Tab 1 — Smartphone Microscopy Analyzer:** Upload blood smear photos taken through a microscope eyepiece; displays **YOLOv11 object detection** bounding boxes and automated counts for Red Blood Cells (RBC), White Blood Cells (WBC), Platelets, and Malaria parasites with anemia/infection flags.

- **Tab 2 — Privacy-Preserving Synthetic Data Generator:** Controls to select pathology type, severity, and batch count to generate anonymized synthetic X-rays or skin lesion images paired with downloadable ground-truth segmentation masks (`.png` + `.json` COCO format) for research training.

#### F. Module 5: Telemedicine Chat, E-Prescription & Medical Equipment Store (Doctor <-> Patient Bridge)

- **Real-Time Consultation Chat:** Bidirectional messaging thread linking the Doctor and Patient portals. Supports text messages, voice notes, and **1-Click AI Report Cards** (allowing either party to attach an analyzed wound scan, vitals snapshot, or PASI score directly into the chat).

- **Doctor Action Drawer ("Prescribe & Dispatch"):** Inside the chat, doctors can click **"Issue Prescription / Equipment"** to add medications (with dosage & schedule) or home medical equipment (e.g., *Digital Pulse Oximeter, Smart Thermometer, Sterile Hydrocolloid Wound Dressing Kit, Blood Pressure Cuff*) directly to the patient's care plan.

- **Patient Care & Equipment Store:** Patients receive the prescription card inside their chat and dashboard with a **1-Click "Order Online & Track Delivery"** checkout flow, showing order status (*Confirmed -> Dispatched -> Out for Delivery*), dosage reminders, and an open catalog to browse essential home health devices.

### 5. CLEAN ARCHITECTURE, API HOOKS & GITHUB DEPLOYMENT READINESS

- Structure the project cleanly:

  - `/src/app` (App Router pages & PWA manifest)

  - `/src/components/3d` (Three.js anatomical hologram & shaders)

  - `/src/components/modules` (Modules 1–5 + Vitals Bar)

  - `/src/context` (AuthRoleContext, VitalsContext, LanguageContext)

  - `/src/locales` (`en.json`, `zh-TW.json`, `hi.json`, `es.json`)

  - `/src/lib/api.ts` (Typed async functions with realistic simulated latency & rich fallback mock outputs so the entire app works out-of-the-box on Vercel, while seamlessly switching to live PyTorch inference when `NEXT_PUBLIC_FASTAPI_URL` is provided).

- Include a comprehensive `README.md` documenting the system architecture, AI model pipelines (U-Net/SegFormer, BiomedCLIP+SAM, YOLOv11, Diffusion), local setup, and Vercel + Hugging Face deployment steps. Ensure strict TypeScript compliance with zero build errors.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ff4fa2dd-ad1e-530d-bf76-567162a69b37).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
