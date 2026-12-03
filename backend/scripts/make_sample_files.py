"""Generate small fictional manual PDFs and sample compliance PDFs into backend/sample_data/.

Usage:
    python scripts/make_sample_files.py
"""
from pathlib import Path
import sys

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas

BACKEND_ROOT = Path(__file__).resolve().parent.parent
SAMPLE_DIR = BACKEND_ROOT / "sample_data"
MANUALS_DIR = SAMPLE_DIR / "manuals"
DOCS_DIR = SAMPLE_DIR / "documents"


def _write_pdf(output_path: Path, title: str, pages: list[list[str]]) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pdf = canvas.Canvas(str(output_path), pagesize=LETTER)
    width, height = LETTER

    for page_no, lines in enumerate(pages, start=1):
        pdf.setFont("Helvetica-Bold", 13)
        pdf.drawString(54, height - 54, f"{title}  |  Page {page_no}")
        pdf.setFont("Helvetica", 10)
        y = height - 88
        for line in lines:
            pdf.drawString(54, y, line)
            y -= 16
        pdf.setFont("Helvetica-Oblique", 8)
        pdf.drawString(54, 36, "FICTIONAL - SYNTHETIC DATA (BioAssist Demo Corpus)")
        pdf.showPage()
    pdf.save()


MANUAL_DEFS = [
    (
        "BA-480_User_Manual_v4.1.pdf",
        "BA-480 Clinical Chemistry Analyzer User Manual (v4.1)",
        [
            [
                "1. System Overview & Throughput",
                "The BA-480 Clinical Chemistry Analyzer delivers 480 photometric tests per hour",
                "(up to 640 tests/hour with optional ISE). It houses a 90-position continuous",
                "sample tray and 60 refrigerated reagent channels (2-8 degrees C).",
            ],
            [
                "2. Installation & Utilities",
                "Footprint: 1.8 x 0.9 m; weight: 320 kg.",
                "Electrical requirement: 220-240 V AC, 50 Hz dedicated 16 A UPS circuit.",
                "Ensure floor drain clearance before commissioning.",
            ],
            [
                "3. Calibration & Drift Checks",
                "Calibrate the BA-480 every 14 days and immediately after every reagent lot change.",
                "Investigate drift > 3% across a 12-hour run using alignment jig BA-JIG-14",
                "and verify across three consecutive calibrator runs within 1.5% CV.",
            ],
            [
                "4. Maintenance & Safety Notes",
                "Replace wash-station diaphragm kits every 50,000 cycles and flush with 1% hypochlorite.",
                "Store reagents strictly at 2-8 C; equilibrate 30 minutes prior to loading.",
            ],
        ],
    ),
    (
        "BH-90_User_Manual_v3.0.pdf",
        "BH-90 Hematology Workstation User Manual (v3.0)",
        [
            [
                "1. Hematology Performance",
                "The BH-90 runs a 5-part white blood cell differential reporting 26 parameters",
                "at 90 samples/hour using a 50-tube continuous auto-loader.",
            ],
            [
                "2. Benchtop Installation",
                "Allow 0.9 x 0.7 m bench space plus 20 cm rear clearance for reagent ventilation.",
                "Pre-installation checklist: power check, LIS HL7 setup v3.4.2, 24-hour stability.",
            ],
            [
                "3. Auto-Loader Maintenance & Error Codes",
                "Inspect auto-loader PTFE rack guides every 5,000 tubes; replace worn position 12",
                "guides with spare kit BH-RG-04. Error H-108 indicates clot catcher obstruction",
                "or whole blood volume below 150 uL.",
            ],
        ],
    ),
    (
        "NovaScan_XR-200_Manual_v3.2.pdf",
        "NovaScan XR-200 Digital Radiography Manual (v3.2)",
        [
            [
                "1. Imaging Architecture & Throughput",
                "NovaScan XR-200 pairs a 43 x 43 cm amorphous selenium flat-panel detector with",
                "a 32 kW generator. Standing chest throughput reaches 120 exams/hour (90 paediatric).",
            ],
            [
                "2. Site Preparation & Warm-Up",
                "Requires a dedicated 16 A single-phase circuit, isolated protective earth < 2.0 ohms,",
                "and minimum 2.4 x 2.0 m clear floor. Detector thermal warm-up finishes in 90 s.",
            ],
            [
                "3. Error Codes & Radiation Safety",
                "Error E-204 triggers when detector earth continuity exceeds threshold or tether",
                "connector latches unevenly after transport. Standard detector warranty: 12 months.",
            ],
        ],
    ),
    (
        "ViroQuant_PCR-96_Manual_v1.4.pdf",
        "ViroQuant PCR-96 Thermal Cycler Manual (v1.4)",
        [
            [
                "1. Optical & Thermal Specifications",
                "Supports 96-well skirted PCR plates across 6 fluorescence channels (FAM, VIC,",
                "HEX, ROX, Cy5, Cy5.5) with a 45-minute 40-cycle multiplex run time.",
            ],
            [
                "2. Installation & Block Calibration",
                "Compact benchtop footprint 0.5 x 0.6 m; Peltier ramp rate 5.5 C/s;",
                "heated lid maintained at 105 C to eliminate condensation.",
            ],
            [
                "3. Baseline Troubleshooting & Safety",
                "For early-cycle FAM channel noise (cycles 1-8), spin plates at 1,500 rpm",
                "for 60 s to clear microbubbles and keep passive ROX normalization enabled.",
            ],
        ],
    ),
]

DOCUMENT_DEFS = [
    (
        "gst_certificate_complete.pdf",
        "Sample GST Certificate (Complete)",
        [
            [
                "Document Type: GST Certificate",
                "Company Name: Medisys West Diagnostics Pvt Ltd",
                "GSTIN: 27AABCM1234F1Z5",
                "Registration Date: 2024-04-12",
                "Address: Plot 14, Hinjawadi Phase 2, Pune 411057",
            ]
        ],
    ),
    (
        "trade_license_incomplete.pdf",
        "Sample Trade License (Incomplete Scan)",
        [
            [
                "Document Type: Trade License",
                "Company Name: Medisys West Diagnostics Pvt Ltd",
                "License Number: PMC/TL/2026/4482",
                "(Issue Date and Valid Until fields smudged / unreadable)",
            ]
        ],
    ),
    (
        "kyc_form_incomplete.pdf",
        "Sample KYC Form (Incomplete)",
        [
            [
                "Document Type: KYC Form",
                "Company Name: Medisys West Diagnostics Pvt Ltd",
                "PAN Number: AABCM1234F",
                "(Authorized Signatory and Registered Address missing)",
            ]
        ],
    ),
    (
        "distributor_agreement_complete.pdf",
        "Sample Distributor Agreement (Complete)",
        [
            [
                "Document Type: Agreement",
                "Company Name: Medisys West Diagnostics Pvt Ltd",
                "Agreement Date: 2026-11-18",
                "Signatory Name: Ananya Rao",
                "Signature: Signed electronically on 2026-11-18",
            ]
        ],
    ),
]


def main() -> int:
    for filename, title, pages in MANUAL_DEFS:
        _write_pdf(MANUALS_DIR / filename, title, pages)
    for filename, title, pages in DOCUMENT_DEFS:
        _write_pdf(DOCS_DIR / filename, title, pages)
    print(f"Generated {len(MANUAL_DEFS)} manuals and {len(DOCUMENT_DEFS)} documents in {SAMPLE_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
