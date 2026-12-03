// Grounded chat fixtures. Answers are only ever drawn from these approved documents.
import { loadMockState, registerMockReset, saveMockState } from "./storage";

const SOURCES = {
  ns_user: {
    id: "src_ns_user",
    doc_title: "NovaScan XR-200 User Manual",
    version: "v3.2",
    doc_type: "User manual",
    page: 48,
    snippet:
      "Throughput is rated at up to 120 examinations per hour in the standing workflow, or 90 per hour when the operator selects the paediatric exposure profile.",
  },
  ns_install: {
    id: "src_ns_install",
    doc_title: "NovaScan XR-200 Installation Manual",
    version: "v3.2",
    doc_type: "Installation manual",
    page: 12,
    snippet:
      "The XR-200 requires a dedicated 16 A circuit with a separate earth and a minimum clear floor area of 2.4 m × 2.0 m. Detector warm-up completes in 90 seconds before the first exposure.",
  },
  ba480_user: {
    id: "src_ba480_user",
    doc_title: "BA-480 User Manual",
    version: "v4.1",
    doc_type: "User manual",
    page: 42,
    snippet:
      "Calibrate every 14 days and after every reagent lot change. A drift above 3% across a 12-hour run should be investigated before the next patient batch.",
  },
  ba480_service: {
    id: "src_ba480_service",
    doc_title: "BA-480 Service Manual",
    version: "v2.7",
    doc_type: "Service manual",
    page: 61,
    snippet:
      "Probe misalignment shows as a repeatable drift after reagent replacement. Use alignment jig BA-JIG-14 and verify with three consecutive calibrator runs.",
  },
  reagent: {
    id: "src_reagent",
    doc_title: "Reagent Handling and Storage",
    version: "v2.3",
    doc_type: "Technical note",
    page: 9,
    snippet:
      "Store reagents at 2–8 °C. Equilibrate to room temperature for 30 minutes before loading and never top up a partially used bottle mid-run.",
  },
  onboarding: {
    id: "src_onboarding",
    doc_title: "Distributor Onboarding Guide",
    version: "v2.1",
    doc_type: "Process guide",
    page: 8,
    snippet:
      "KYC requires the GST certificate, PAN card and a government photo ID for each signing director. All files must be under 10 MB and clearly legible.",
  },
  install: {
    id: "src_install",
    doc_title: "Distributor Installation Handbook",
    version: "v1.8",
    doc_type: "Process guide",
    page: 6,
    snippet:
      "The installation checklist covers power, floor space, network drop and a 24-hour stability run before handover. Book the field engineer five working days before go-live.",
  },
  bh90_user: {
    id: "src_bh90_user",
    doc_title: "BH-90 User Manual",
    version: "v3.0",
    doc_type: "User manual",
    page: 77,
    snippet:
      "The 5-part differential reports 26 parameters. Rack guides should be inspected every 5,000 tubes; a worn guide shows as intermittent jams at the loading position.",
  },
  bh90_install: {
    id: "src_bh90_install",
    doc_title: "BH-90 Installation Manual",
    version: "v2.2",
    doc_type: "Installation manual",
    page: 18,
    snippet:
      "Allow 0.9 × 0.7 m of bench space plus 20 cm rear clearance for the reagent bay. The auto-loader is calibrated at the factory and needs no field adjustment.",
  },
  training: {
    id: "src_training",
    doc_title: "Distributor Training Handbook",
    version: "v1.4",
    doc_type: "Process guide",
    page: 4,
    snippet:
      "Training is delivered as two modules: chemistry and hematology basics, then imaging and service procedures. An assessment score above 80% completes the step.",
  },
  warranty: {
    id: "src_warranty",
    doc_title: "Distributor Terms and Warranty",
    version: "v3.0",
    doc_type: "Commercial terms",
    page: 22,
    snippet:
      "Standard warranty is 24 months on the instrument and 12 months on the detector, counted from the commissioning date recorded at handover.",
  },
  handbook: {
    id: "src_handbook",
    doc_title: "Distributor Product Handbook",
    version: "v2.1",
    doc_type: "Reference",
    page: 8,
    snippet:
      "The Biorad Medisys range is organised into five families: chemistry, hematology, immunoassay, urinalysis and imaging. Each family shares reagents and consumables.",
  },
};

const KNOWLEDGE = [
  {
    match: /novascan|xr-?200|imaging|radiography/i,
    answer:
      "The NovaScan XR-200 is rated at up to 120 examinations per hour in the standing workflow, and 90 per hour on the paediatric exposure profile. Site preparation matters as much as throughput: it needs a dedicated 16 A circuit with a separate earth and about 2.4 × 2.0 m of clear floor. Detector warm-up takes 90 seconds before the first exposure.",
    sources: [SOURCES.ns_user, SOURCES.ns_install],
  },
  {
    match: /calibrat|drift|reagent probe|ba-?480/i,
    answer:
      "Calibrate the BA-480 every 14 days, and again after any reagent lot change. A drift above 3% across a 12-hour run is normally the reagent probe rather than the lamp: run alignment jig BA-JIG-14 and confirm with three consecutive calibrator runs before the next patient batch.",
    sources: [SOURCES.ba480_user, SOURCES.ba480_service],
  },
  {
    match: /reagent|storage|2-8|fridge/i,
    answer:
      "Reagents are stored at 2–8 °C and equilibrated to room temperature for 30 minutes before loading. Never top up a partially used bottle mid-run: the dead volume changes the probe uptake and shows up as a drifting result rather than an error.",
    sources: [SOURCES.reagent, SOURCES.ba480_user],
  },
  {
    match: /kyc|onboard|document|gst|pan/i,
    answer:
      "Three documents are required for KYC: the GST certificate, the PAN card of the entity, and a government photo ID for each signing director. Every file must be under 10 MB and clearly legible — scanned phone photos are the most common reason a file is returned for re-upload.",
    sources: [SOURCES.onboarding],
  },
  {
    match: /bh-?90|hematolog|differential|auto-?loader/i,
    answer:
      "The BH-90 reports a 5-part differential across 26 parameters at 90 samples per hour. Give it 0.9 × 0.7 m of bench plus 20 cm rear clearance for the reagent bay, and inspect the rack guides every 5,000 tubes — a worn guide shows as intermittent jams at the loading position.",
    sources: [SOURCES.bh90_user, SOURCES.bh90_install],
  },
  {
    match: /install|site|commission|checklist|setup/i,
    answer:
      "The installation checklist covers power, floor space, the network drop and a 24-hour stability run before handover. Book the Biorad field engineer at least five working days before the planned go-live, and send the site plan with the request so the engineer arrives with the right rack.",
    sources: [SOURCES.install, SOURCES.ns_install],
  },
  {
    match: /training|module|assessment|certif/i,
    answer:
      "Training runs as two modules: chemistry and hematology basics, then imaging and service procedures. Each closes with a short assessment, and a score above 80% completes the training step of onboarding. Your engineers keep first-line service rights once both modules are signed off.",
    sources: [SOURCES.training],
  },
  {
    match: /warranty|guarantee|coverage/i,
    answer:
      "Standard warranty is 24 months on the instrument and 12 months on the detector, counted from the commissioning date recorded at handover. Consumables and reagent are excluded, and the warranty is void if first-line service is carried out without the completed training modules.",
    sources: [SOURCES.warranty],
  },
];

const FALLBACK = {
  answer:
    "The approved documentation covers the range family by family rather than model by model. For a first quote, the Distributor Product Handbook explains how chemistry, hematology, immunoassay, urinalysis and imaging fit together, and which instrument is the usual entry point for a lab of each size. If you tell me the lab size and the tests it runs, I can narrow it to a specific instrument.",
  sources: [SOURCES.handbook],
};

const ABSTAINED_ANSWER =
  "I couldn't find this in the approved documentation. Rather than guess, I can pass this to the Biorad support team.";

export function mockAnswer(question = "") {
  const text = String(question);
  if (/unknown|warranty on mars/i.test(text)) {
    return {
      answer: ABSTAINED_ANSWER,
      abstained: true,
      suggest_ticket: true,
      sources: [],
    };
  }

  const entry = KNOWLEDGE.find((item) => item.match.test(text)) || FALLBACK;
  return {
    answer: entry.answer,
    abstained: false,
    suggest_ticket: false,
    sources: entry.sources.map((source) => ({ ...source })),
  };
}

const INITIAL_CONVERSATIONS = [
  {
    id: "cnv_001",
    title: "NovaScan XR-200 throughput",
    preview: "Rated at up to 120 examinations per hour…",
    updated_at: "2026-12-02T09:12:00Z",
    message_count: 2,
  },
  {
    id: "cnv_002",
    title: "BA-480 calibration drift",
    preview: "Calibrate every 14 days, and again after…",
    updated_at: "2026-12-01T15:40:00Z",
    message_count: 2,
  },
  {
    id: "cnv_003",
    title: "KYC document checklist",
    preview: "Three documents are required for KYC…",
    updated_at: "2026-11-29T11:05:00Z",
    message_count: 2,
  },
];

function seededAnswer(id, question, at) {
  const result = mockAnswer(question);
  return {
    id,
    role: "assistant",
    content: result.answer,
    abstained: result.abstained,
    suggest_ticket: result.suggest_ticket,
    sources: result.sources,
    created_at: at,
  };
}

const INITIAL_MESSAGES = {
  cnv_001: [
    {
      id: "m_1001",
      role: "user",
      content: "What throughput does the NovaScan XR-200 handle, and what does the site need?",
      created_at: "2026-12-02T09:10:00Z",
    },
    seededAnswer("m_1002", "novascan xr-200 throughput", "2026-12-02T09:12:00Z"),
  ],
  cnv_002: [
    {
      id: "m_1003",
      role: "user",
      content: "How often should I calibrate the BA-480, and what causes drift after a reagent change?",
      created_at: "2026-12-01T15:38:00Z",
    },
    seededAnswer("m_1004", "calibration drift ba-480", "2026-12-01T15:40:00Z"),
  ],
  cnv_003: [
    {
      id: "m_1005",
      role: "user",
      content: "Which documents do I need for KYC onboarding?",
      created_at: "2026-11-29T11:03:00Z",
    },
    seededAnswer("m_1006", "kyc documents", "2026-11-29T11:05:00Z"),
  ],
};

export const mockConversations = loadMockState("conversations", INITIAL_CONVERSATIONS);
export const mockMessages = loadMockState("messages", INITIAL_MESSAGES);

export function persistMockChat() {
  saveMockState("conversations", mockConversations);
  saveMockState("messages", mockMessages);
}

registerMockReset(() => {
  mockConversations.splice(0, mockConversations.length, ...JSON.parse(JSON.stringify(INITIAL_CONVERSATIONS)));
  Object.keys(mockMessages).forEach((key) => delete mockMessages[key]);
  Object.assign(mockMessages, JSON.parse(JSON.stringify(INITIAL_MESSAGES)));
});