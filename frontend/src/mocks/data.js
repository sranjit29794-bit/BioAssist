// Synthetic demo data for the BioAssist AI prototype.
// Every product, ticket and document here is fictional.
import { loadMockState, registerMockReset, saveMockState } from "./storage";

const INITIAL_PRODUCTS = [
  {
    id: "prd_001",
    sku: "BA-480",
    name: "BA-480 Clinical Chemistry Analyzer",
    category: "Clinical chemistry",
    status: "active",
    summary: "High-throughput floor analyzer for mid-size hospital laboratories.",
    description:
      "The BA-480 is the workhorse of the chemistry line: 480 photometric tests per hour, 90 sample positions and a 60-channel reagent deck. It suits a 200-bed hospital running a full routine menu across two shifts.",
    specs: [
      { label: "Throughput", value: "480 tests / hour" },
      { label: "Sample capacity", value: "90 positions" },
      { label: "Reagent channels", value: "60, refrigerated" },
      { label: "Footprint", value: "1.8 × 0.9 m" },
      { label: "Weight", value: "320 kg" },
      { label: "Power", value: "220–240 V, 50 Hz" },
    ],
    manuals: [
      { id: "man_001", title: "BA-480 User Manual", version: "v4.1", pages: 186, updated_at: "2026-09-12" },
      { id: "man_002", title: "BA-480 Service Manual", version: "v2.7", pages: 112, updated_at: "2026-07-30" },
      { id: "man_003", title: "BA-480 Quick Start", version: "v1.3", pages: 24, updated_at: "2026-10-04" },
    ],
    tests_per_hour: 480,
    sample_capacity: 90,
    launch_date: "2024-03-18T00:00:00Z",
  },
  {
    id: "prd_002",
    sku: "BA-220",
    name: "BA-220 Benchtop Analyzer",
    category: "Clinical chemistry",
    status: "active",
    summary: "Compact benchtop unit for clinics and satellite labs.",
    description:
      "The BA-220 brings the same reagent menu as the BA-480 into a benchtop footprint. It is the right first instrument for a clinic or a satellite lab that cannot justify a floor-standing analyzer.",
    specs: [
      { label: "Throughput", value: "220 tests / hour" },
      { label: "Sample capacity", value: "60 positions" },
      { label: "Reagent channels", value: "40, refrigerated" },
      { label: "Footprint", value: "1.1 × 0.7 m" },
      { label: "Weight", value: "180 kg" },
      { label: "Power", value: "220–240 V, 50 Hz" },
    ],
    manuals: [
      { id: "man_004", title: "BA-220 User Manual", version: "v3.4", pages: 152, updated_at: "2026-08-18" },
      { id: "man_005", title: "BA-220 Calibration Guide", version: "v2.0", pages: 38, updated_at: "2026-06-22" },
    ],
    tests_per_hour: 220,
    sample_capacity: 60,
    launch_date: "2023-07-02T00:00:00Z",
  },
  {
    id: "prd_003",
    sku: "BH-90",
    name: "BH-90 Hematology Workstation",
    category: "Hematology",
    status: "active",
    summary: "5-part differential workstation with auto-loader.",
    description:
      "The BH-90 runs a 5-part differential with a 50-tube auto-loader and a 90-sample-per-hour throughput. It is the entry point into the hematology range for a distributor moving beyond chemistry.",
    specs: [
      { label: "Throughput", value: "90 samples / hour" },
      { label: "Sample capacity", value: "50 tubes, auto-loader" },
      { label: "Parameters", value: "26 reported, 5-part differential" },
      { label: "Footprint", value: "0.9 × 0.7 m" },
      { label: "Weight", value: "95 kg" },
      { label: "Power", value: "220–240 V, 50 Hz" },
    ],
    manuals: [
      { id: "man_006", title: "BH-90 Installation Manual", version: "v2.2", pages: 64, updated_at: "2026-05-14" },
      { id: "man_007", title: "BH-90 User Manual", version: "v3.0", pages: 134, updated_at: "2026-09-01" },
    ],
    tests_per_hour: 90,
    sample_capacity: 50,
    launch_date: "2025-01-12T00:00:00Z",
  },
  {
    id: "prd_004",
    sku: "IM-16",
    name: "ImmunoAssist IM-16",
    category: "Immunoassay",
    status: "active",
    summary: "Cartridge-based immunoassay reader for cardiac and thyroid panels.",
    description:
      "The IM-16 is a cartridge reader with no fluidics to prime. Cardiac and thyroid panels run in 18 minutes, which makes it a practical add-on for a clinic already running the BA-220.",
    specs: [
      { label: "Throughput", value: "120 tests / hour" },
      { label: "Sample capacity", value: "40 cartridges" },
      { label: "Assays", value: "Cardiac, thyroid, fertility" },
      { label: "Footprint", value: "0.7 × 0.6 m" },
      { label: "Weight", value: "48 kg" },
      { label: "Power", value: "100–240 V, 50/60 Hz" },
    ],
    manuals: [
      { id: "man_008", title: "IM-16 User Manual", version: "v1.9", pages: 118, updated_at: "2026-10-02" },
      { id: "man_009", title: "IM-16 Assay Menu", version: "v3.1", pages: 42, updated_at: "2026-11-06" },
    ],
    tests_per_hour: 120,
    sample_capacity: 40,
    launch_date: "2025-09-04T00:00:00Z",
  },
  {
    id: "prd_005",
    sku: "UC-620",
    name: "UrineChem UC-620",
    category: "Urinalysis",
    status: "active",
    summary: "Fully automated strip reader with microscopy add-on.",
    description:
      "The UC-620 reads 500 strips per hour and pairs with the optional UC-Micro module for a complete urinalysis workup. It replaces the retired UC-500.",
    specs: [
      { label: "Throughput", value: "500 strips / hour" },
      { label: "Sample capacity", value: "100 positions" },
      { label: "Parameters", value: "14 chemistry + microscopy" },
      { label: "Footprint", value: "0.8 × 0.6 m" },
      { label: "Weight", value: "62 kg" },
      { label: "Power", value: "220–240 V, 50 Hz" },
    ],
    manuals: [
      { id: "man_010", title: "UC-620 User Manual", version: "v2.5", pages: 96, updated_at: "2026-04-19" },
    ],
    tests_per_hour: 500,
    sample_capacity: 100,
    launch_date: "2024-11-20T00:00:00Z",
  },
  {
    id: "prd_006",
    sku: "NS-200",
    name: "NovaScan XR-200",
    category: "Imaging",
    status: "active",
    summary: "Compact digital radiography system for satellite imaging centres.",
    description:
      "The NovaScan XR-200 is a 32 kW digital radiography system built for satellite imaging centres and orthopaedic clinics. The flat-panel detector and standing workflow keep it inside a 3 × 2.4 m room.",
    specs: [
      { label: "Detector", value: "43 × 43 cm amorphous selenium" },
      { label: "Throughput", value: "Up to 120 exams / hour" },
      { label: "Generator", value: "32 kW high frequency" },
      { label: "Output", value: "DICOM 3.0, print + store" },
      { label: "Footprint", value: "2.4 × 2.0 m clear floor" },
      { label: "Weight", value: "210 kg" },
    ],
    manuals: [
      { id: "man_011", title: "NovaScan XR-200 Installation Manual", version: "v3.2", pages: 84, updated_at: "2026-08-27" },
      { id: "man_012", title: "NovaScan XR-200 User Manual", version: "v3.2", pages: 140, updated_at: "2026-08-27" },
      { id: "man_013", title: "NovaScan XR-200 Service Guide", version: "v2.4", pages: 96, updated_at: "2026-06-11" },
    ],
    tests_per_hour: 120,
    sample_capacity: 0,
    launch_date: "2025-06-09T00:00:00Z",
  },
  {
    id: "prd_007",
    sku: "HF-60",
    name: "HemoFlow HF-60",
    category: "Coagulation",
    status: "active",
    summary: "Benchtop coagulation analyzer for PT, APTT and fibrinogen.",
    description:
      "The HF-60 is a 60-tests-per-hour benchtop coagulation analyzer with optical clot detection. It is usually sold alongside the BH-90 to complete a small hematology bench.",
    specs: [
      { label: "Throughput", value: "60 tests / hour" },
      { label: "Sample capacity", value: "24 positions" },
      { label: "Assays", value: "PT, APTT, fibrinogen, D-dimer" },
      { label: "Footprint", value: "0.6 × 0.5 m" },
      { label: "Weight", value: "34 kg" },
      { label: "Power", value: "100–240 V, 50/60 Hz" },
    ],
    manuals: [
      { id: "man_014", title: "HemoFlow HF-60 User Manual", version: "v1.6", pages: 88, updated_at: "2026-03-08" },
    ],
    tests_per_hour: 60,
    sample_capacity: 24,
    launch_date: "2025-02-17T00:00:00Z",
  },
];

const INITIAL_TICKETS = [
  {
    id: "TKT-0006",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "NovaScan XR-200 detector error after transport",
    description:
      "After moving the system to the new site, the detector reports E-204 on the first exposure. The room was rewired during the move.",
    product_id: "prd_006",
    product_name: "NovaScan XR-200",
    category: "Hardware",
    priority: "high",
    status: "in_progress",
    created_at: "2026-11-30T06:20:00Z",
    updated_at: "2026-12-02T04:10:00Z",
    assigned_to: "Dr. Vikram Shah",
    timeline: [
      { status: "open", at: "2026-11-30T06:20:00Z", note: "Request received by Biorad support." },
      { status: "in_progress", at: "2026-11-30T09:05:00Z", note: "Assigned to Dr. Vikram Shah (field engineering)." },
    ],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "After moving the system to the new site, the detector reports E-204 on the first exposure. The room was rewired during the move.",
        at: "2026-11-30T06:20:00Z",
      },
      {
        id: "msg_2",
        author: "Dr. Vikram Shah",
        role: "support",
        body: "E-204 is a detector interlock, almost always the earth connection. Please confirm the room has a dedicated 16 A circuit with a separate earth before I dispatch an engineer.",
        at: "2026-11-30T09:12:00Z",
      },
      {
        id: "msg_3",
        author: "Ananya Rao",
        role: "distributor",
        body: "The electrician confirmed a dedicated circuit this morning. Earth resistance measured at 1.8 ohm.",
        at: "2026-12-02T04:10:00Z",
      },
    ],
  },
  {
    id: "TKT-0005",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "GST certificate rejected on upload",
    description: "The GST certificate was rejected during onboarding. The scan is legible to me.",
    product_id: null,
    product_name: "—",
    category: "Other",
    priority: "medium",
    status: "open",
    created_at: "2026-12-01T09:05:00Z",
    updated_at: "2026-12-01T09:05:00Z",
    assigned_to: null,
    timeline: [{ status: "open", at: "2026-12-01T09:05:00Z", note: "Request received by Biorad support." }],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "The GST certificate was rejected during onboarding. The scan is legible to me.",
        at: "2026-12-01T09:05:00Z",
      },
    ],
  },
  {
    id: "TKT-0004",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "BA-480 calibration drift across 12-hour run",
    description: "Calibration drifts 4% across a 12-hour run after a reagent lot change.",
    product_id: "prd_001",
    product_name: "BA-480",
    category: "Hardware",
    priority: "high",
    status: "resolved",
    created_at: "2026-11-26T11:40:00Z",
    updated_at: "2026-11-29T10:00:00Z",
    assigned_to: "Dr. Vikram Shah",
    timeline: [
      { status: "open", at: "2026-11-26T11:40:00Z", note: "Request received by Biorad support." },
      { status: "in_progress", at: "2026-11-27T08:15:00Z", note: "Assigned to Dr. Vikram Shah." },
      { status: "resolved", at: "2026-11-29T10:00:00Z", note: "Probe realigned; three calibration runs within tolerance." },
    ],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "Calibration drifts 4% across a 12-hour run after a reagent lot change.",
        at: "2026-11-26T11:40:00Z",
      },
      {
        id: "msg_2",
        author: "Dr. Vikram Shah",
        role: "support",
        body: "A 4% drift after a lot change points at the reagent probe rather than the lamp. Run the alignment jig from the service manual and share the calibration printout.",
        at: "2026-11-27T08:22:00Z",
      },
    ],
  },
  {
    id: "TKT-0003",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "BH-90 auto-loader jams at position 12",
    description: "The auto-loader jams intermittently when a full rack of 50 tubes is loaded.",
    product_id: "prd_003",
    product_name: "BH-90",
    category: "Hardware",
    priority: "medium",
    status: "resolved",
    created_at: "2026-11-18T05:15:00Z",
    updated_at: "2026-11-24T08:00:00Z",
    assigned_to: "Neha Kulkarni",
    timeline: [
      { status: "open", at: "2026-11-18T05:15:00Z", note: "Request received by Biorad support." },
      { status: "in_progress", at: "2026-11-18T10:30:00Z", note: "Assigned to Neha Kulkarni." },
      { status: "resolved", at: "2026-11-24T08:00:00Z", note: "Rack guide replaced under warranty." },
    ],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "The auto-loader jams intermittently when a full rack of 50 tubes is loaded.",
        at: "2026-11-18T05:15:00Z",
      },
      {
        id: "msg_2",
        author: "Neha Kulkarni",
        role: "support",
        body: "The rack guide is worn. I have dispatched a replacement guide kit; fitting instructions are in the BH-90 user manual, section 7.3.",
        at: "2026-11-19T07:40:00Z",
      },
      {
        id: "msg_3",
        author: "Neha Kulkarni",
        role: "support",
        body: "Guide replaced and a 200-tube run completed without a jam. Closing the request.",
        at: "2026-11-24T08:00:00Z",
      },
    ],
  },
  {
    id: "TKT-0002",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "Installation checklist for new Pune site",
    description: "Need the commissioning checklist before the first analyzer ships to the new site.",
    product_id: "prd_001",
    product_name: "BA-480",
    category: "Installation",
    priority: "low",
    status: "resolved",
    created_at: "2026-11-10T09:30:00Z",
    updated_at: "2026-11-12T12:00:00Z",
    assigned_to: "Neha Kulkarni",
    timeline: [
      { status: "open", at: "2026-11-10T09:30:00Z", note: "Request received by Biorad support." },
      { status: "in_progress", at: "2026-11-10T14:00:00Z", note: "Assigned to Neha Kulkarni." },
      { status: "resolved", at: "2026-11-12T12:00:00Z", note: "Checklist and site plan shared." },
    ],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "Need the commissioning checklist before the first analyzer ships to the new site.",
        at: "2026-11-10T09:30:00Z",
      },
      {
        id: "msg_2",
        author: "Neha Kulkarni",
        role: "support",
        body: "Attached the current checklist and the site plan template. The stability run needs 24 hours, so plan the engineer visit before go-live.",
        at: "2026-11-12T12:00:00Z",
      },
    ],
  },
  {
    id: "TKT-0001",
    distributor_id: "dstr_101",
    distributor_name: "Medisys West Diagnostics",
    subject: "Training slots for the chemistry range",
    description: "Two field engineers need product training before the Q1 installations.",
    product_id: "prd_002",
    product_name: "BA-220",
    category: "Other",
    priority: "low",
    status: "resolved",
    created_at: "2026-11-08T07:45:00Z",
    updated_at: "2026-11-09T11:20:00Z",
    assigned_to: "Neha Kulkarni",
    timeline: [
      { status: "open", at: "2026-11-08T07:45:00Z", note: "Request received by Biorad support." },
      { status: "in_progress", at: "2026-11-08T15:10:00Z", note: "Assigned to Neha Kulkarni." },
      { status: "resolved", at: "2026-11-09T11:20:00Z", note: "Training slots confirmed for 12 December." },
    ],
    thread: [
      {
        id: "msg_1",
        author: "Ananya Rao",
        role: "distributor",
        body: "Two field engineers need product training before the Q1 installations.",
        at: "2026-11-08T07:45:00Z",
      },
    ],
  },
];

const INITIAL_DOCUMENTS = [
  {
    id: "doc_004",
    name: "GST certificate.pdf",
    doc_type: "GST Certificate",
    status: "complete",
    size_kb: 240,
    uploaded_at: "2026-11-20T10:12:00Z",
    fields: [
      { label: "GSTIN", value: "27AABCM1234F1Z5", found: true },
      { label: "Legal name", value: "Medisys West Diagnostics Pvt Ltd", found: true },
      { label: "Registered address", value: "Plot 14, Hinjawadi Phase 2, Pune 411057", found: true },
      { label: "PAN", value: "—", found: false },
    ],
  },
  {
    id: "doc_003",
    name: "Trade licence 2026.pdf",
    doc_type: "Trade License",
    status: "complete",
    size_kb: 318,
    uploaded_at: "2026-11-22T13:05:00Z",
    fields: [
      { label: "Licence number", value: "PMC/TL/2026/4482", found: true },
      { label: "Issuing authority", value: "Pune Municipal Corporation", found: true },
      { label: "Valid until", value: "31 March 2027", found: true },
      { label: "Premises address", value: "Plot 14, Hinjawadi Phase 2, Pune", found: true },
    ],
  },
  {
    id: "doc_002",
    name: "KYC form - directors.jpg",
    doc_type: "KYC Form",
    status: "incomplete",
    size_kb: 1820,
    uploaded_at: "2026-11-29T07:45:00Z",
    fields: [
      { label: "Applicant name", value: "Ananya Rao", found: true },
      { label: "PAN", value: "ABCPR1234K", found: true },
      { label: "Aadhaar", value: "—", found: false },
    ],
  },
  {
    id: "doc_001",
    name: "Distributor agreement.pdf",
    doc_type: "Agreement",
    status: "complete",
    size_kb: 512,
    uploaded_at: "2026-11-25T09:30:00Z",
    fields: [
      { label: "Agreement reference", value: "BM/DIST/2026/0091", found: true },
      { label: "Signed date", value: "18 November 2026", found: true },
      { label: "Stamp duty", value: "₹ 500 paid", found: true },
    ],
  },
];

const INITIAL_ONBOARDING_STEPS = [
  {
    id: "step_company",
    label: "Company details",
    description:
      "Registered name, billing address and the bank account Biorad Medisys will settle commission into. These details appear on every invoice you raise.",
    status: "done",
    order: 1,
    required_docs: [
      { label: "Registered office address proof", done: true },
      { label: "Primary contact and escalation contact", done: true },
      { label: "Bank account and IFSC confirmation", done: true },
    ],
  },
  {
    id: "step_kyc",
    label: "KYC documents",
    description:
      "Statutory documents for compliance review. Scans must be under 10 MB and clearly legible — phone photos are the most common reason a file is returned.",
    status: "done",
    order: 2,
    required_docs: [
      { label: "GST certificate", done: true },
      { label: "PAN card of the entity", done: true },
      { label: "Government photo ID for each signing director", done: true },
    ],
  },
  {
    id: "step_agreement",
    label: "Agreement",
    description:
      "The distributor agreement sets territory, commission and the service obligations you carry on installed instruments.",
    status: "done",
    order: 3,
    required_docs: [
      { label: "Signed distributor agreement", done: true },
      { label: "Stamp duty receipt", done: true },
    ],
  },
  {
    id: "step_training",
    label: "Training",
    description:
      "Two product modules and a short assessment. Training is what lets your engineers complete first-line service without waiting for a Biorad visit.",
    status: "in_progress",
    order: 4,
    required_docs: [
      { label: "Module 1 — Chemistry and hematology basics", done: true },
      { label: "Module 2 — Imaging and service procedures", done: false },
      { label: "Assessment score above 80%", done: false },
    ],
  },
  {
    id: "step_approval",
    label: "Approval",
    description:
      "Final compliance review and territory confirmation. Once approved, your account can place orders and raise installation requests.",
    status: "not_started",
    order: 5,
    required_docs: [
      { label: "Compliance review cleared", done: false },
      { label: "Territory confirmation signed", done: false },
    ],
  },
];

const INITIAL_DISTRIBUTORS = [
  { id: "dstr_101", name: "Ananya Rao", email: "ananya.rao@medisyswest.in", company: "Medisys West Diagnostics", city: "Pune", status: "active", onboarding_percent: 60, open_tickets: 2, joined_at: "2026-08-14T00:00:00Z" },
  { id: "dstr_102", name: "Rahul Menon", email: "rahul@northlinelabs.in", company: "Northline Labs", city: "Delhi", status: "active", onboarding_percent: 45, open_tickets: 1, joined_at: "2026-09-02T00:00:00Z" },
  { id: "dstr_103", name: "Sneha Iyer", email: "sneha.iyer@carepoint.in", company: "CarePoint Diagnostics", city: "Chennai", status: "active", onboarding_percent: 90, open_tickets: 3, joined_at: "2026-06-21T00:00:00Z" },
  { id: "dstr_104", name: "Amit Bose", email: "amit.bose@sunrisepath.in", company: "Sunrise Path Labs", city: "Kolkata", status: "inactive", onboarding_percent: 100, open_tickets: 0, joined_at: "2026-03-08T00:00:00Z" },
  { id: "dstr_105", name: "Priya Nair", email: "priya@coastaldiag.in", company: "Coastal Diagnostics", city: "Kochi", status: "active", onboarding_percent: 75, open_tickets: 1, joined_at: "2026-10-11T00:00:00Z" },
  { id: "dstr_106", name: "Karan Malhotra", email: "karan@apexlab.in", company: "Apex Lab Solutions", city: "Gurugram", status: "active", onboarding_percent: 30, open_tickets: 0, joined_at: "2026-11-19T00:00:00Z" },
  { id: "dstr_107", name: "Meera Joshi", email: "meera@deccanhealth.in", company: "Deccan Health Systems", city: "Hyderabad", status: "active", onboarding_percent: 85, open_tickets: 2, joined_at: "2026-07-05T00:00:00Z" },
  { id: "dstr_108", name: "Farhan Qureshi", email: "farhan@meridianbio.in", company: "Meridian Biomed", city: "Ahmedabad", status: "active", onboarding_percent: 55, open_tickets: 1, joined_at: "2026-09-27T00:00:00Z" },
  { id: "dstr_109", name: "Ritu Sharma", email: "ritu@nucleusdx.in", company: "Nucleus Diagnostics", city: "Jaipur", status: "inactive", onboarding_percent: 20, open_tickets: 0, joined_at: "2026-10-30T00:00:00Z" },
  { id: "dstr_110", name: "Vivek Patil", email: "vivek@sahyadrilab.in", company: "Sahyadri Lab Supplies", city: "Nashik", status: "active", onboarding_percent: 70, open_tickets: 0, joined_at: "2026-05-16T00:00:00Z" },
  { id: "dstr_111", name: "Tara Krishnan", email: "tara@bluecrossmed.in", company: "BlueCross Medical", city: "Bengaluru", status: "active", onboarding_percent: 95, open_tickets: 1, joined_at: "2026-04-02T00:00:00Z" },
  { id: "dstr_112", name: "Sandeep Ghosh", email: "sandeep@easterncare.in", company: "Eastern Care Devices", city: "Guwahati", status: "inactive", onboarding_percent: 40, open_tickets: 0, joined_at: "2026-11-06T00:00:00Z" },
];

const INITIAL_MANUALS = [
  { id: "man_201", title: "BA-480 User Manual", product_id: "prd_001", product_sku: "BA-480", version: "v4.1", file_name: "BA-480_User_Manual_v4.1.pdf", size_kb: 8420, pages: 186, chunks: 412, status: "indexed", uploaded_at: "2026-09-12T06:40:00Z", indexed_at: "2026-09-12T06:52:00Z" },
  { id: "man_202", title: "BA-480 Service Manual", product_id: "prd_001", product_sku: "BA-480", version: "v2.7", file_name: "BA-480_Service_Manual_v2.7.pdf", size_kb: 6140, pages: 112, chunks: 268, status: "indexed", uploaded_at: "2026-07-30T09:15:00Z", indexed_at: "2026-07-30T09:26:00Z" },
  { id: "man_203", title: "BA-220 User Manual", product_id: "prd_002", product_sku: "BA-220", version: "v3.4", file_name: "BA-220_User_Manual_v3.4.pdf", size_kb: 7210, pages: 152, chunks: 352, status: "indexed", uploaded_at: "2026-08-18T07:20:00Z", indexed_at: "2026-08-18T07:33:00Z" },
  { id: "man_204", title: "BA-220 Calibration Guide", product_id: "prd_002", product_sku: "BA-220", version: "v2.0", file_name: "BA-220_Calibration_Guide_v2.0.pdf", size_kb: 1980, pages: 38, chunks: 96, status: "indexed", uploaded_at: "2026-06-22T11:05:00Z", indexed_at: "2026-06-22T11:12:00Z" },
  { id: "man_205", title: "BH-90 User Manual", product_id: "prd_003", product_sku: "BH-90", version: "v3.0", file_name: "BH-90_User_Manual_v3.0.pdf", size_kb: 6480, pages: 134, chunks: 318, status: "indexed", uploaded_at: "2026-09-01T05:50:00Z", indexed_at: "2026-09-01T06:02:00Z" },
  { id: "man_206", title: "BH-90 Service Manual", product_id: "prd_003", product_sku: "BH-90", version: "v2.2", file_name: "BH-90_Service_Manual_v2.2.pdf", size_kb: 4210, pages: 64, chunks: 184, status: "indexed", uploaded_at: "2026-05-14T10:30:00Z", indexed_at: "2026-05-14T10:39:00Z" },
  { id: "man_207", title: "IM-16 Assay Menu", product_id: "prd_004", product_sku: "IM-16", version: "v3.1", file_name: "IM-16_Assay_Menu_v3.1.pdf", size_kb: 2210, pages: 42, chunks: 0, status: "processing", uploaded_at: "2026-12-02T04:10:00Z", indexed_at: null },
  { id: "man_208", title: "UC-620 User Manual", product_id: "prd_005", product_sku: "UC-620", version: "v2.5", file_name: "UC-620_User_Manual_v2.5.pdf", size_kb: 3980, pages: 96, chunks: 204, status: "indexed", uploaded_at: "2026-04-19T08:25:00Z", indexed_at: "2026-04-19T08:36:00Z" },
  { id: "man_209", title: "NovaScan XR-200 User Manual", product_id: "prd_006", product_sku: "NS-200", version: "v3.2", file_name: "NovaScan_XR-200_User_Manual_v3.2.pdf", size_kb: 5760, pages: 140, chunks: 296, status: "indexed", uploaded_at: "2026-08-27T12:15:00Z", indexed_at: "2026-08-27T12:27:00Z" },
  { id: "man_210", title: "HemoFlow HF-60 User Manual", product_id: "prd_007", product_sku: "HF-60", version: "v1.6", file_name: "HemoFlow_HF-60_User_Manual_v1.6.pdf", size_kb: 3120, pages: 88, chunks: 188, status: "indexed", uploaded_at: "2026-03-08T06:05:00Z", indexed_at: "2026-03-08T06:15:00Z" },
  { id: "man_211", title: "HF-60 Quick Start", product_id: "prd_007", product_sku: "HF-60", version: "v1.1", file_name: "HF-60_Quick_Start_v1.1.pdf", size_kb: 940, pages: 12, chunks: 0, status: "failed", error: "Encrypted PDF — text could not be extracted.", uploaded_at: "2026-12-01T09:20:00Z", indexed_at: null },
];

export const mockProducts = loadMockState("products", INITIAL_PRODUCTS);
export const mockTickets = loadMockState("tickets", INITIAL_TICKETS);
export const mockDocuments = loadMockState("documents", INITIAL_DOCUMENTS);
export const mockOnboardingSteps = loadMockState("onboarding", INITIAL_ONBOARDING_STEPS);
export const mockDistributors = loadMockState("distributors", INITIAL_DISTRIBUTORS);
export const mockManuals = loadMockState("manuals", INITIAL_MANUALS);

export const persistMockData = {
  products: () => saveMockState("products", mockProducts),
  tickets: () => saveMockState("tickets", mockTickets),
  documents: () => saveMockState("documents", mockDocuments),
  onboarding: () => saveMockState("onboarding", mockOnboardingSteps),
  distributors: () => saveMockState("distributors", mockDistributors),
  manuals: () => saveMockState("manuals", mockManuals),
};

function replaceArray(target, seed) {
  target.splice(0, target.length, ...JSON.parse(JSON.stringify(seed)));
}

registerMockReset(() => {
  replaceArray(mockProducts, INITIAL_PRODUCTS);
  replaceArray(mockTickets, INITIAL_TICKETS);
  replaceArray(mockDocuments, INITIAL_DOCUMENTS);
  replaceArray(mockOnboardingSteps, INITIAL_ONBOARDING_STEPS);
  replaceArray(mockDistributors, INITIAL_DISTRIBUTORS);
  replaceArray(mockManuals, INITIAL_MANUALS);
});

export const mockTeam = ["Dr. Vikram Shah", "Neha Kulkarni", "Ravi Deshpande", "Priya Menon"];

export const mockChatAnswer = {
  id: "msg_9001",
  role: "assistant",
  content:
    "The BA-480 is the usual fit for a 200-bed hospital: 480 tests per hour, 90-sample capacity and a validated cardiac panel. If floor space is tight, the BA-220 covers the same menu at lower throughput.",
  sources: [
    { id: "src_ba480_user", doc_title: "BA-480 User Manual", version: "v4.1", doc_type: "User manual", page: 42, snippet: "The BA-480 is rated at 480 photometric tests per hour with a 90-position sample deck." },
    { id: "src_catalogue", doc_title: "Product catalogue 2026", version: "v1.0", doc_type: "Catalogue", page: 7, snippet: "For laboratories below 150 beds the BA-220 covers the same routine chemistry menu." },
  ],
  created_at: "2026-12-02T09:00:00Z",
};

export const mockQuestionsPerDay = (() => {
  const questions = [31, 28, 34, 32, 26, 24, 27, 30, 35, 33, 29, 30, 34, 37, 31, 28, 30, 34, 38, 41, 35, 32, 36, 39, 43, 38, 34, 37, 42, 46];
  const abstained = [4, 3, 4, 4, 3, 2, 3, 4, 4, 3, 3, 3, 4, 4, 3, 3, 3, 4, 4, 5, 4, 3, 4, 4, 5, 4, 3, 4, 4, 5];
  const end = Date.UTC(2026, 11, 2);
  return questions.map((value, index) => ({
    date: new Date(end - (questions.length - 1 - index) * 86400000).toISOString().slice(0, 10),
    questions: value,
    abstained: abstained[index],
  }));
})();

export const mockTicketsByCategory = [
  { category: "Hardware", count: 38 },
  { category: "Software", count: 24 },
  { category: "Installation", count: 19 },
  { category: "Delivery", count: 11 },
  { category: "Other", count: 16 },
];

export const mockTopProducts = [
  { sku: "BA-480", name: "BA-480 Clinical Chemistry Analyzer", questions: 412 },
  { sku: "BA-220", name: "BA-220 Benchtop Analyzer", questions: 288 },
  { sku: "BH-90", name: "BH-90 Hematology Workstation", questions: 194 },
  { sku: "NS-200", name: "NovaScan XR-200", questions: 121 },
  { sku: "IM-16", name: "ImmunoAssist IM-16", questions: 96 },
];

export const mockUnanswered = [
  { id: "uq_1", question: "What is the shelf life of the BA-480 reagent pack after opening?", count: 14, product_sku: "BA-480" },
  { id: "uq_2", question: "How do I export BH-90 QC data to a USB drive?", count: 9, product_sku: "BH-90" },
  { id: "uq_3", question: "Does the IM-16 support neonatal sample volumes?", count: 7, product_sku: "IM-16" },
  { id: "uq_4", question: "What UPS rating does the NovaScan XR-200 need?", count: 6, product_sku: "NS-200" },
  { id: "uq_5", question: "Can the UC-620 run without the microscopy module?", count: 4, product_sku: "UC-620" },
];

export const mockResolution = {
  avg_hours: 6.8,
  target_hours: 24,
  change: -12,
  by_priority: [
    { priority: "high", hours: 3.2 },
    { priority: "medium", hours: 7.4 },
    { priority: "low", hours: 14.1 },
  ],
};

export const mockSystemHealth = [
  { name: "API", status: "operational", detail: "84 ms p95" },
  { name: "Database", status: "operational", detail: "12 ms p95" },
  { name: "Vector index", status: "operational", detail: "1.2 M chunks" },
  { name: "AI model", status: "operational", detail: "99.98% uptime" },
];

export const mockDocumentFields = {
  "GST Certificate": [
    { label: "GSTIN", value: "27AABCM1234F1Z5", found: true },
    { label: "Legal name", value: "Medisys West Diagnostics Pvt Ltd", found: true },
    { label: "Registered address", value: "Plot 14, Hinjawadi Phase 2, Pune 411057", found: true },
    { label: "PAN", value: "—", found: false },
  ],
  "Trade License": [
    { label: "Licence number", value: "PMC/TL/2026/4482", found: true },
    { label: "Issuing authority", value: "Pune Municipal Corporation", found: true },
    { label: "Valid until", value: "31 March 2027", found: true },
    { label: "Premises address", value: "Plot 14, Hinjawadi Phase 2, Pune", found: true },
  ],
  "KYC Form": [
    { label: "Applicant name", value: "Ananya Rao", found: true },
    { label: "PAN", value: "ABCPR1234K", found: true },
    { label: "Aadhaar", value: "—", found: false },
  ],
  Agreement: [
    { label: "Agreement reference", value: "BM/DIST/2026/0091", found: true },
    { label: "Signed date", value: "18 November 2026", found: true },
    { label: "Stamp duty", value: "₹ 500 paid", found: true },
  ],
};