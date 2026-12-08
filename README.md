# Prescripto — Complete MERN Online OPD & Doctor Appointment System

Prescripto is a complete hospital Outpatient Department (OPD) and doctor appointment management platform built with the MERN stack (MongoDB, Express.js, React 19, Node.js) and Tailwind CSS.

The system connects three independent portals powered by a unified shared backend:
1. **Patient Portal** (`Doc/client/`) — Modern healthcare website for discovering specialists, interactive slot booking, managing appointment history, and downloading digital PDF prescriptions.
2. **Doctor Portal** (`doctor-check/client/`) — Dedicated clinical suite for managing daily OPD queues, walk-in patient registration (no login required for walk-in patients), longitudinal patient EHR histories, structured clinical consultations (vitals + auto-BMI, complaints, categorized investigations with X-ray views, medicines with standard/custom units), OPD billing & partial payment tracking, delay management, and profile editing.
3. **Admin Portal** (`admin/`) — Administrative operations console for registering and managing doctors/patients, specialities, live queue auditing, OPD Reports module (with CSV/Excel/PDF exports and online vs walk-in segregation), and centralized Billing Management.

---

## 1. System Architecture & Network Ports

```
                          ┌──────────────────────────────────────┐
                          │         Shared Express Backend       │
                          │        (doctor-check/server/)        │
                          │   Host: 0.0.0.0  ·  Port: 5000       │
                          └──────────────────┬───────────────────┘
                                             │
               ┌─────────────────────────────┼─────────────────────────────┐
               ▼                             ▼                             ▼
┌─────────────────────────────┐┌─────────────────────────────┐┌─────────────────────────────┐
│    Patient Portal (5173)    ││     Doctor Portal (5174)    ││      Admin Portal (5175)    │
│        (Doc/client/)        ││   (doctor-check/client/)    ││           (admin/)          │
│  Base: / · Outfit & #5f6fff ││   Base: /doctor/ · Modern   ││    Base: /admin/ · Indigo   │
└─────────────────────────────┘└─────────────────────────────┘└─────────────────────────────┘
```

| Service | Directory | Port | Network Bind | Base Path | Primary Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Shared Backend** | `doctor-check/server/` | `5000` | `0.0.0.0` | `/api` | Express REST API, JWT auth, Multer upload, PDFKit generation |
| **Patient Frontend** | `Doc/client/` | `5173` | `0.0.0.0` | `/` | Specialist search, slot booking, profile, prescription downloads |
| **Doctor Frontend** | `doctor-check/client/` | `5174` | `0.0.0.0` | `/doctor/` | Daily consult queue, patient histories, Rx writer, photo upload |
| **Admin Frontend** | `admin/` | `5175` | `0.0.0.0` | `/admin/` | Doctor/patient CRUD, specialities, queue monitoring, analytics |
| **Database** | MongoDB | `27017` | `127.0.0.1` | `/opd` | Persistent database with compound uniqueness indexes |

---

## 2. Multi-Laptop Network Access (Same Wi-Fi / LAN)

### Understanding the Three Environments

1. **Localhost (`127.0.0.1`)**:
   - The loopback network interface. Only accessible from the exact same laptop running the process.
   - Another device typing `http://localhost:5173` looks for a server on *their own machine*, not yours.
2. **Local Area Network / Wi-Fi (`192.168.x.x` or `10.x.x.x`)**:
   - Every laptop connected to the same Wi-Fi router is assigned a local private IP address.
   - When servers listen on `0.0.0.0`, any device on that Wi-Fi can access the application by substituting `localhost` with the host laptop's private IP.
3. **Online Production Deployment**:
   - The application is deployed to cloud providers (e.g., Render, Railway, AWS, DigitalOcean) with public DNS domain names and HTTPS certificates.

### How to Access Prescripto From Another Laptop on the Same Wi-Fi

#### Step 1: Find the Host Laptop's Local IP Address
On the host laptop running the servers, open PowerShell or Terminal:
```powershell
ipconfig
```
Look for **IPv4 Address** under your active Wi-Fi adapter (e.g., `192.168.1.50`).

#### Step 2: Configure Environment Variables for LAN
In each portal directory, configure `VITE_API_URL` to point to the host laptop's IP:

**`Doc/client/.env`**:
```ini
VITE_API_URL=http://192.168.1.50:5000/api
```

**`doctor-check/client/.env`**:
```ini
VITE_API_URL=http://192.168.1.50:5000/api
```

**`admin/.env`**:
```ini
VITE_API_URL=http://192.168.1.50:5000/api
```

**`doctor-check/server/.env`**:
```ini
PORT=5000
HOST=0.0.0.0
MONGODB_URI=mongodb://127.0.0.1:27017/opd
JWT_SECRET=opd_super_secret_key_change_me_123456
ALLOWED_ORIGINS=*
```

#### Step 3: Open from Other Laptops
Open any browser on another laptop or mobile phone connected to the same Wi-Fi:
- **Patient Portal**: `http://192.168.1.50:5173/`
- **Doctor Portal**: `http://192.168.1.50:5174/doctor/`
- **Admin Portal**: `http://192.168.1.50:5175/admin/`

*(Note: Ensure Windows Defender Firewall allows incoming connections on ports 5000, 5173, 5174, 5175 if prompted).*

---

## 3. Database Cleanup & Backup

The system includes a manual cleanup script that backs up all existing records before performing safe record removals:

### Create a Timestamped Database Backup (No Deletion)
```powershell
cd "doctor-check\server"
node scripts/cleanDatabase.js --backup-only
```
Backups are saved as formatted JSON in `doctor-check/server/backups/opd-backup-<timestamp>.json`.

### Execute Safe Database Cleanup
```powershell
cd "doctor-check\server"
node scripts/cleanDatabase.js --confirm
```

**Safety Guarantees**:
- Removes test doctors, patients, and test appointments.
- **Strictly preserves the Super Admin account** (`admin@opd.local`).
- **Strictly preserves all 9 hospital medical specialities**.
- Does not drop collections or delete schemas.
- Does not run automatically at startup.

---

## 4. Multer Doctor Profile Picture Upload

Multer file uploads are handled through a dedicated middleware (`doctor-check/server/middleware/upload.js`):

- **Supported Formats**: JPG, JPEG, PNG, WEBP.
- **Maximum File Size**: 5 MB.
- **Unique Filename Generation**: `doc-<basename>-<timestamp>-<random>.<ext>` to avoid collisions.
- **Storage Directory**: `doctor-check/server/uploads/doctors/`.
- **Static File Serving**: Express serves static assets at `http://<host>:5000/uploads/...`.
- **Fallback**: Clean SVG medical avatar if a doctor has not uploaded a photo or if the file is unavailable.
- **Doctor Self-Update**: Doctors can update their photo directly in **Doctor Suite → Profile & Photo**.
- **Admin Doctor Upload**: Administrators can upload or replace photos for any doctor in **Admin Portal → Doctors**.

---

## 5. PDFKit Digital Prescription & Billing Receipt Generation

The system includes medical-grade PDF generators for both clinical consultations and financial billing:

### A. Clinical Prescription PDF
- **Endpoint**: `GET /api/appointments/:id/prescription/pdf`
- **Branding & Header**: Hospital name, toll-free hotline, email, date, and unique `RX-<id>` identifier.
- **Physician & Patient Boxes**: Full credentials, registration ID, patient demographics, age, and contact.
- **Clinical Summary**: Symptoms, complaints, diagnosis, and physician examination findings.
- **Rx Medications Table**: Medicine name, strength, unit (Tablet, Capsule, Syrup, Sachet, etc.), dosage, frequency, duration, food timing, and special instructions.
- **Investigations & Diagnostics**: Recommended lab tests and imaging (X-Ray, CBC, MRI, CT, Ultrasound, ECG).
- **Advice & Follow-Up**: Doctor's advice notes, follow-up date badge, and digital signature stamp.

### B. Official Payment Receipt / GST-Style Bill PDF
- **Endpoint**: `GET /api/appointments/:id/receipt/pdf`
- **Header**: Hospital registration details, address, toll-free helpline, and demo GSTIN (07AAAAA0000A1Z5).
- **Billing Table**: Outpatient consultation fee with SAC code 999312, digital records archival.
- **Tax Breakdown**: Configurable GST rate calculation (healthcare exempt 0% by default, or CGST/SGST when applicable).
- **Unique Payment ID**: Stored format `PAY-OPD-YYYYMMDD-XXXX` (only shown on the official invoice PDF).
- **Invoice Number & Amount in Words**: `INV-YYYYMMDD-XXXX` and automated English words (e.g. "Five Hundred Rupees Only").

---

## 6. Flexible OPD Timings & Delay Management

Doctors have granular control over their daily clinic intake in **Doctor Suite → Timings & Queue**:
- **Manual OPD Hours**: Configurable start time, closing time, slot duration (10, 15, 20, 30, 45, 60m), and max patients per day.
- **Recess / Break Window**: Automatic slot calculation excludes lunch or rest intervals (e.g., 11:30 AM to 12:00 PM).
- **Weekly Schedule**: Toggle active days of the week (Monday through Sunday).
- **Live Delay Management**: Add extra consultation time (+10m, +15m, +20m, +30m, +45m) with custom reasons. All waiting patient dashboards update immediately with adjusted estimated slots.
- **Temporary Pause**: Pause new patient admissions during emergencies without losing queue order.

---

## 7. Admin OPD Reports Module & Multi-Format Exports

A comprehensive operational reporting suite accessible via **Admin Portal → OPD Reports**:
- **Date Filters**: Dynamic presets for Today, Tomorrow, Yesterday, This Week, This Month, Previous Month, Single Date, Month/Year, and Custom Date Range.
- **Department & Doctor Scope**: Audit individual doctors or the full clinic-wide OPD.
- **KPI Metrics**: Total visits, completed consultations, active queue, cancellations, rejections, unique patients (new vs returning), and revenue breakdown by payment mode (Cash, Card, Online, UPI).
- **Multi-Format Downloads**:
  - **PDF Report**: Executive PDF with hospital header, KPI cards, and doctor performance tables.
  - **Excel Spreadsheet (.xlsx)**: Multi-worksheet workbook (OPD Summary, Appointments Records, Doctor Performance).
  - **CSV**: Comma-separated values log for spreadsheet analysis.

---

## 8. Safe Account Deactivation & Audit Preservation

When an administrator deletes a doctor or patient:
- **Soft Deactivation**: Accounts are marked `isDeleted: true; isBlocked: true;` rather than hard deleted.
- **Historical Integrity**: Completed appointments, prescriptions, payment IDs, and financial metrics remain preserved in MongoDB for legal hospital audits.
- **Future Cancellation**: Only future open/pending appointments are cleanly cancelled.
- **Security Safeguards**: The Super Admin account (`admin@opd.local`) and currently logged-in administrators cannot be deleted or deactivated (HTTP 403 Forbidden).

---

## 9. Installation & Running Locally

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### Step 1: Install Dependencies
```powershell
# 1. Backend
cd "doctor-check\server"
npm install

# 2. Patient Portal
cd "..\..\Doc\client"
npm install

# 3. Doctor Portal
cd "..\..\doctor-check\client"
npm install

# 4. Admin Portal
cd "..\..\admin"
npm install
```

### Step 2: Ensure Super Admin Account Exists
```powershell
cd "doctor-check\server"
node scripts/createAdmin.js --name "System Administrator" --email "admin@opd.local" --password "Admin@123456"
```

### Step 3: Start the Backend Server
```powershell
cd "doctor-check\server"
npm start
# Server listens on http://0.0.0.0:5000
```

### Step 4: Start the Frontend Portals (In Separate Terminals)
```powershell
# Terminal 1: Patient Portal (Port 5173)
cd "Doc\client"
npm run dev

# Terminal 2: Doctor Portal (Port 5174)
cd "doctor-check\client"
npm run dev

# Terminal 3: Admin Portal (Port 5175)
cd "admin"
npm run dev
```

---

## 10. Automated Testing Suites

Run either of the automated integration test suites:

### A. Walk-in OPD, Patient History & Clinical Billing Suite (70 Comprehensive Tests)
```powershell
cd "doctor-check\server"
node test_walkin_history_billing.js
```

**Features Tested**:
1. Walk-in Patient registration without online login requirements and auto-generated `patientId` (`PAT-YYYYMMDD-XXXX`).
2. Existing patient search by mobile number or Patient ID to avoid duplicate accounts.
3. Walk-in OPD visit generation (`VIS-YYYYMMDD-XXXX`) linked to doctor.
4. Comprehensive clinical consultation form with Section A (Vitals + auto-calculated BMI), Section B (Clinical Assessment), Section C (Prescription medicines with units), Section D (Categorized diagnostic tests with X-Ray view specifications), and Section E (Diagnosis & Advice).
5. Multi-item OPD billing with itemized services (Consultation, X-Ray, CBC, custom), subtotal/discount/tax computation, and balance collection tracking.
6. Unique Payment ID (`PAY-OPD-YYYYMMDD-XXXX`) and Invoice Number (`INV-YYYYMMDD-XXXX`).
7. Longitudinal Patient Medical History timeline persisting across multiple visits.
8. Prescription and itemized billing receipt PDF generation.
9. Admin Billing Management dashboard (`/billing`), KPI cards, invoice search/filtering, and detail modal.
10. Integrated OPD Financial Reports reflecting Walk-in vs Online visit segregation and consultation vs diagnostic service revenue breakdown.

### B. Advanced Features Verification Suite (12 Comprehensive Tests)
```powershell
cd "doctor-check\server"
node test_advanced_features_opd.js
```

**Features Tested**:
1. Super Admin authentication.
2. Doctor creation and authentication.
3. Manual OPD timings configuration, interval computation, and break exclusions.
4. Appointment delay adjustment (+20 mins) and patient queue updates.
5. Patient registration and slot reservation.
6. Advanced prescription module with standard/custom units and diagnostic tests (X-Ray, ECG, Lipid Panel).
7. Prescription PDF streaming and valid `%PDF-` verification.
8. Unique Payment ID generation (`PAY-OPD-YYYYMMDD-XXXX`) and invoice numbering.
9. Official Billing Receipt / GST-style PDF with embedded Payment ID and SAC codes.
10. OPD Reports generation (Today, Tomorrow, Monthly, Custom Range, Individual Doctor).
11. OPD Report downloads in CSV, Excel (.xlsx), and executive PDF.
12. Safe soft deactivation preserving historical clinical and financial records, with Super Admin protection.

### C. Full Monorepo Regression E2E Suite (11 Tests)
```powershell
cd "doctor-check\server"
node test_e2e_full_opd.js
```

---

## 11. Default Credentials

| Portal | URL | Default Email | Default Password |
| :--- | :--- | :--- | :--- |
| **Admin Portal** | `http://localhost:5175/admin/login` | `admin@opd.local` | `Admin@123456` |
| **Doctor Portal** | `http://localhost:5174/doctor/login` | Created via Admin | Set during creation |
| **Patient Portal** | `http://localhost:5173/login` | Self-registered via `/register` | Set during registration |
