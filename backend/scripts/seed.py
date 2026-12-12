"""Idempotent database seed script for BioAssist AI.

Usage:
    python scripts/seed.py
    python scripts/seed.py --reset
"""
import argparse
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import sys

# Ensure `app` is importable when invoked as `python scripts/seed.py` from `backend/`.
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import delete, select, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models.chat import Conversation, Message  # noqa: E402
from app.models.knowledge import KnowledgeDocument  # noqa: E402
from app.models.onboarding import OnboardingStep, UserOnboarding  # noqa: E402
from app.models.product import Product  # noqa: E402
from app.models.ticket import Ticket, TicketUpdate  # noqa: E402
from app.models.user import User  # noqa: E402
from app.models.validation import ValidationDocument  # noqa: E402
from app.security import hash_password  # noqa: E402

SEED_USERS = [
    {
        "email": "admin@demo.com",
        "name": "Dr. Vikram Shah",
        "password": "demo1234",
        "role": "ADMIN",
        "company": "Biorad Medisys",
        "must_change_password": False,
    },
    {
        "email": "distributor@demo.com",
        "name": "Ananya Rao",
        "password": "demo1234",
        "role": "DISTRIBUTOR",
        "company": "Medisys West Diagnostics",
        "must_change_password": False,
    },
    {
        "email": "newdistributor@demo.com",
        "name": "New Distributor",
        "password": "temp1234",
        "role": "DISTRIBUTOR",
        "company": "Apex Diagnostics",
        "must_change_password": True,
    },
    {
        "email": "kaveri@demo.com",
        "name": "Rohan Deshmukh",
        "password": "demo1234",
        "role": "DISTRIBUTOR",
        "company": "Kaveri Health Labs",
        "must_change_password": False,
    },
    {
        "email": "norden@demo.com",
        "name": "Freja Lindholm",
        "password": "demo1234",
        "role": "DISTRIBUTOR",
        "company": "Norden Diagnostics AB",
        "must_change_password": False,
    },
    {
        "email": "sahyadri@demo.com",
        "name": "Meera Kulkarni",
        "password": "demo1234",
        "role": "DISTRIBUTOR",
        "company": "Sahyadri Medical Systems",
        "must_change_password": False,
    },
]

SEED_PRODUCTS = [
    {
        "sku": "BA-480",
        "name": "BA-480 Clinical Chemistry Analyzer",
        "category": "Clinical chemistry",
        "status": "active",
        "tests_per_hour": 480,
        "sample_capacity": 90,
        "launch_date": datetime(2024, 3, 15, tzinfo=timezone.utc),
        "description": (
            "The BA-480 is the workhorse of the chemistry line: 480 photometric tests per hour, "
            "90 sample positions and a 60-channel reagent deck."
        ),
        "specs": [
            {"label": "Throughput", "value": "480 tests / hour"},
            {"label": "Sample capacity", "value": "90 positions"},
            {"label": "Reagent channels", "value": "60, refrigerated"},
            {"label": "Footprint", "value": "1.8 x 0.9 m"},
        ],
        "is_fictional": True,
    },
    {
        "sku": "BH-90",
        "name": "BH-90 Hematology Workstation",
        "category": "Hematology",
        "status": "active",
        "tests_per_hour": 90,
        "sample_capacity": 50,
        "launch_date": datetime(2024, 7, 1, tzinfo=timezone.utc),
        "description": (
            "The BH-90 runs a 5-part differential with a 50-tube auto-loader and a "
            "90-sample-per-hour throughput."
        ),
        "specs": [
            {"label": "Throughput", "value": "90 samples / hour"},
            {"label": "Sample capacity", "value": "50 tubes, auto-loader"},
            {"label": "Parameters", "value": "26 reported, 5-part differential"},
            {"label": "Footprint", "value": "0.9 x 0.7 m"},
        ],
        "is_fictional": True,
    },
    {
        "sku": "NS-XR200",
        "name": "NovaScan XR-200",
        "category": "Imaging",
        "status": "active",
        "tests_per_hour": 120,
        "sample_capacity": 1,
        "launch_date": datetime(2023, 11, 10, tzinfo=timezone.utc),
        "description": (
            "The NovaScan XR-200 is a 32 kW digital radiography system built for satellite "
            "imaging centres and orthopaedic clinics."
        ),
        "specs": [
            {"label": "Detector", "value": "43 x 43 cm amorphous selenium"},
            {"label": "Throughput", "value": "Up to 120 exams / hour"},
            {"label": "Generator", "value": "32 kW high frequency"},
            {"label": "Footprint", "value": "2.4 x 2.0 m clear floor"},
        ],
        "is_fictional": True,
    },
    {
        "sku": "VQ-96",
        "name": "ViroQuant PCR-96",
        "category": "Molecular",
        "status": "active",
        "tests_per_hour": 96,
        "sample_capacity": 96,
        "launch_date": datetime(2025, 1, 20, tzinfo=timezone.utc),
        "description": (
            "The ViroQuant PCR-96 delivers multiplex 6-channel real-time thermal cycling with "
            "automated melt-curve verification in 45 minutes."
        ),
        "specs": [
            {"label": "Format", "value": "96-well Peltier block"},
            {"label": "Channels", "value": "6 optical detection channels"},
            {"label": "Run time", "value": "45 min standard assay"},
            {"label": "Footprint", "value": "0.5 x 0.6 m benchtop"},
        ],
        "is_fictional": True,
    },
]

SEED_ONBOARDING_STEPS = [
    {
        "order": 1,
        "title": "Company details",
        "description": "Registered name, billing address, GST certificate and trade licence.",
        "required_docs": ["GST Certificate", "Trade License"],
    },
    {
        "order": 2,
        "title": "KYC documents",
        "description": "Statutory KYC form and PAN verification under 10 MB.",
        "required_docs": ["KYC Form"],
    },
    {
        "order": 3,
        "title": "Agreement",
        "description": "Signed distributor agreement covering territory and service terms.",
        "required_docs": ["Agreement"],
    },
    {
        "order": 4,
        "title": "Training",
        "description": "Two product modules and an assessment score above 80%.",
        "required_docs": [],
    },
    {
        "order": 5,
        "title": "Approval",
        "description": "Final compliance review and territory confirmation (completes automatically).",
        "required_docs": [],
    },
]


def wipe_all_tables(db: Session) -> None:
    """Delete rows in foreign-key-safe order."""
    for model in (
        TicketUpdate,
        Ticket,
        ValidationDocument,
        UserOnboarding,
        OnboardingStep,
        Message,
        Conversation,
        KnowledgeDocument,
        Product,
        User,
    ):
        db.execute(delete(model))
    dialect = db.bind.dialect.name if db.bind is not None else ""
    if dialect == "postgresql":
        db.execute(text("ALTER SEQUENCE IF EXISTS ticket_no_seq RESTART WITH 1"))
    db.commit()


def ensure_seed_allowed() -> None:
    """Refuse demo seeding in production unless ALLOW_DEMO_SEED=1 is explicitly set."""
    if settings.ENV.strip().lower() == "production" and os.environ.get("ALLOW_DEMO_SEED", "").strip() != "1":
        raise RuntimeError(
            "Refusing to seed demo accounts when ENV=production unless ALLOW_DEMO_SEED=1."
        )


def seed_database(db: Session) -> dict[str, int]:
    """Idempotently populate baseline users, products, onboarding steps, and tickets."""
    ensure_seed_allowed()
    now = datetime.now(timezone.utc)
    users_by_email: dict[str, User] = {}

    for item in SEED_USERS:
        email = item["email"].lower()
        user = db.scalar(select(User).where(User.email == email))
        if not user:
            user = User(
                name=item["name"],
                email=email,
                password_hash=hash_password(item["password"]),
                role=item["role"],
                company=item["company"],
                is_active=True,
                must_change_password=item["must_change_password"],
            )
            db.add(user)
            db.flush()
        users_by_email[email] = user

    products_by_name: dict[str, Product] = {}
    for item in SEED_PRODUCTS:
        product = db.scalar(select(Product).where(Product.name == item["name"]))
        if not product:
            product = Product(**item)
            db.add(product)
            db.flush()
        else:
            if not product.sku:
                product.sku = item["sku"]
                product.status = item["status"]
                product.tests_per_hour = item["tests_per_hour"]
                product.sample_capacity = item["sample_capacity"]
                product.launch_date = item["launch_date"]
        products_by_name[item["name"]] = product

    steps_by_order: dict[int, OnboardingStep] = {}
    for item in SEED_ONBOARDING_STEPS:
        step = db.scalar(select(OnboardingStep).where(OnboardingStep.order == item["order"]))
        if not step:
            step = OnboardingStep(**item)
            db.add(step)
            db.flush()
        elif step.required_docs != item["required_docs"]:
            step.required_docs = list(item["required_docs"])
            db.add(step)
            db.flush()
        steps_by_order[item["order"]] = step

    dist = users_by_email["distributor@demo.com"]
    new_dist = users_by_email["newdistributor@demo.com"]
    kaveri = users_by_email["kaveri@demo.com"]
    norden = users_by_email["norden@demo.com"]
    sahyadri = users_by_email["sahyadri@demo.com"]
    admin = users_by_email["admin@demo.com"]

    onboarding_profiles = {
        dist.id: 2,      # 2 of 5 steps done -> 40%
        new_dist.id: 0,  # 0%
        kaveri.id: 5,    # 100%
        norden.id: 3,    # 60%
        sahyadri.id: 1,  # 20%
    }
    for uid, done_limit in onboarding_profiles.items():
        for order, step in steps_by_order.items():
            if not db.get(UserOnboarding, (uid, step.id)):
                if order <= done_limit:
                    status_val = "done"
                elif order == done_limit + 1:
                    status_val = "in_progress"
                else:
                    status_val = "not_started"
                db.add(
                    UserOnboarding(
                        user_id=uid,
                        step_id=step.id,
                        status=status_val,
                        completed_at=now if status_val == "done" else None,
                    )
                )

    seed_tickets = [
        {
            "ticket_no": "TKT-0001",
            "user_id": dist.id,
            "product_id": products_by_name["NovaScan XR-200"].id,
            "category": "Hardware",
            "priority": "high",
            "status": "in_progress",
            "subject": "NovaScan XR-200 detector error after transport",
            "description": "After moving the system to the new site, the detector reports E-204 on first exposure.",
            "assigned_to": "Nadia Vance",
            "created_at": now - timedelta(days=2, hours=5),
            "resolved_at": None,
            "reply": "E-204 is a detector interlock, almost always the earth connection. Please verify grounding resistance.",
        },
        {
            "ticket_no": "TKT-0002",
            "user_id": dist.id,
            "product_id": None,
            "category": "Other",
            "priority": "medium",
            "status": "open",
            "subject": "GST certificate rejected on upload",
            "description": "The GST certificate was rejected during onboarding. The scan is legible to me.",
            "assigned_to": None,
            "created_at": now - timedelta(days=1, hours=3),
            "resolved_at": None,
            "reply": None,
        },
        {
            "ticket_no": "TKT-0003",
            "user_id": dist.id,
            "product_id": products_by_name["BA-480 Clinical Chemistry Analyzer"].id,
            "category": "Calibration",
            "priority": "high",
            "status": "resolved",
            "subject": "BA-480 calibration drift across 12-hour run",
            "description": "Calibration drifts 4% across a 12-hour run after a reagent lot change.",
            "assigned_to": admin.name,
            "created_at": now - timedelta(days=6, hours=14),
            "resolved_at": now - timedelta(days=6, hours=2),
            "reply": "Probe realigned and fresh photometer blank recorded; three calibration runs within tolerance.",
        },
        {
            "ticket_no": "TKT-0004",
            "user_id": kaveri.id,
            "product_id": products_by_name["BH-90 Hematology Workstation"].id,
            "category": "Software",
            "priority": "low",
            "status": "resolved",
            "subject": "LIS HL7 export drops differential flags",
            "description": "Custom ASTM/HL7 bridge truncates suspect flags for manual slide review.",
            "assigned_to": "Marcus Chen",
            "created_at": now - timedelta(days=5, hours=20),
            "resolved_at": now - timedelta(days=5, hours=4),
            "reply": "Updated HL7 mapping table in firmware 3.4.2; flags now forward cleanly.",
        },
        {
            "ticket_no": "TKT-0005",
            "user_id": norden.id,
            "product_id": products_by_name["ViroQuant PCR-96"].id,
            "category": "Reagents",
            "priority": "medium",
            "status": "in_progress",
            "subject": "PCR-96 FAM channel baseline noise on new master mix",
            "description": "Low-level baseline drift observed on cycles 1-8 with Lot VQ-882.",
            "assigned_to": "Dr. Kaito Takahashi",
            "created_at": now - timedelta(days=3, hours=8),
            "resolved_at": None,
            "reply": "Reviewing optical gain logs for Lot VQ-882; please keep ROX normalization enabled.",
        },
        {
            "ticket_no": "TKT-0006",
            "user_id": sahyadri.id,
            "product_id": products_by_name["BA-480 Clinical Chemistry Analyzer"].id,
            "category": "Hardware",
            "priority": "medium",
            "status": "open",
            "subject": "Cuvette wash station vacuum pump chatter",
            "description": "Intermittent rattling sound during post-run rinse cycle on station 2.",
            "assigned_to": None,
            "created_at": now - timedelta(hours=14),
            "resolved_at": None,
            "reply": None,
        },
        {
            "ticket_no": "TKT-0007",
            "user_id": kaveri.id,
            "product_id": products_by_name["BH-90 Hematology Workstation"].id,
            "category": "Training",
            "priority": "low",
            "status": "resolved",
            "subject": "Requesting extra operator seats for module 2 assessment",
            "description": "Two field service engineers joined this month and need access to the imaging module.",
            "assigned_to": "Elena Lindqvist",
            "created_at": now - timedelta(days=4, hours=10),
            "resolved_at": now - timedelta(days=4, hours=3),
            "reply": "Provisioned two additional training seats under Kaveri Health Labs.",
        },
    ]

    for item in seed_tickets:
        if not db.scalar(select(Ticket).where(Ticket.ticket_no == item["ticket_no"])):
            ticket = Ticket(
                ticket_no=item["ticket_no"],
                user_id=item["user_id"],
                product_id=item["product_id"],
                category=item["category"],
                priority=item["priority"],
                status=item["status"],
                subject=item["subject"],
                description=item["description"],
                assigned_to=item["assigned_to"],
                attachments=[],
                created_at=item["created_at"],
                updated_at=item["resolved_at"] or item["created_at"],
                resolved_at=item["resolved_at"],
            )
            db.add(ticket)
            db.flush()
            db.add(
                TicketUpdate(
                    ticket_id=ticket.id,
                    author_id=item["user_id"],
                    message="Ticket submitted",
                    new_status="open",
                    created_at=item["created_at"],
                )
            )
            if item["reply"]:
                reply_time = item["resolved_at"] or (item["created_at"] + timedelta(hours=2))
                db.add(
                    TicketUpdate(
                        ticket_id=ticket.id,
                        author_id=admin.id,
                        message=item["reply"],
                        new_status=item["status"],
                        created_at=reply_time,
                    )
                )

    seed_conversations = [
        {
            "title": "BA-480 calibration frequency",
            "created_at": now - timedelta(days=1, hours=2),
            "messages": [
                {
                    "role": "user",
                    "content": "How often should I calibrate the BA-480 after a reagent change?",
                    "sources": [],
                    "abstained": False,
                    "created_at": now - timedelta(days=1, hours=2),
                },
                {
                    "role": "assistant",
                    "content": (
                        "Calibrate the BA-480 Clinical Chemistry Analyzer every 14 days and "
                        "immediately after every reagent lot change. Any drift above 3% across a "
                        "12-hour run should be checked with a water blank before releasing results."
                    ),
                    "sources": [
                        {
                            "id": "src_1",
                            "document": "BA-480 Clinical Chemistry Analyzer User Manual",
                            "doc_title": "BA-480 Clinical Chemistry Analyzer User Manual",
                            "version": "v4.1",
                            "doc_type": "Approved manual",
                            "page": 42,
                            "snippet": "Calibrate the BA-480 Clinical Chemistry Analyzer every 14 days and immediately after every reagent lot change.",
                        }
                    ],
                    "abstained": False,
                    "created_at": now - timedelta(days=1, hours=2) + timedelta(seconds=3),
                },
            ],
        },
        {
            "title": "BA-480 lunar shipping policy",
            "created_at": now - timedelta(hours=10),
            "messages": [
                {
                    "role": "user",
                    "content": "What is the BA-480 cold-chain warranty for lunar orbital stations?",
                    "sources": [],
                    "abstained": False,
                    "created_at": now - timedelta(hours=10),
                },
                {
                    "role": "assistant",
                    "content": (
                        "I couldn't find this in the approved documentation. "
                        "Rather than guess, I can pass this to the Biorad support team."
                    ),
                    "sources": [],
                    "abstained": True,
                    "created_at": now - timedelta(hours=10) + timedelta(seconds=2),
                },
            ],
        },
    ]

    for conv_item in seed_conversations:
        existing_conv = db.scalar(
            select(Conversation).where(
                Conversation.user_id == dist.id,
                Conversation.title == conv_item["title"],
            )
        )
        if not existing_conv:
            conv = Conversation(
                user_id=dist.id,
                title=conv_item["title"],
                created_at=conv_item["created_at"],
            )
            db.add(conv)
            db.flush()
            for msg_item in conv_item["messages"]:
                db.add(
                    Message(
                        conversation_id=conv.id,
                        role=msg_item["role"],
                        content=msg_item["content"],
                        sources=msg_item["sources"],
                        abstained=msg_item["abstained"],
                        created_at=msg_item["created_at"],
                    )
                )

    seed_manuals = [
        {
            "product_id": products_by_name["BA-480 Clinical Chemistry Analyzer"].id,
            "title": "BA-480 User Manual",
            "version": "v4.1",
            "file_path": "manuals/seeded_ba480/BA-480_User_Manual_v4.1.pdf",
            "status": "indexed",
            "chunk_count": 412,
            "uploaded_at": now - timedelta(days=12),
        },
        {
            "product_id": products_by_name["BH-90 Hematology Workstation"].id,
            "title": "BH-90 User Manual",
            "version": "v3.0",
            "file_path": "manuals/seeded_bh90/BH-90_User_Manual_v3.0.pdf",
            "status": "indexed",
            "chunk_count": 318,
            "uploaded_at": now - timedelta(days=9),
        },
    ]

    for m_item in seed_manuals:
        existing_manual = db.scalar(
            select(KnowledgeDocument).where(
                KnowledgeDocument.product_id == m_item["product_id"],
                KnowledgeDocument.title == m_item["title"],
                KnowledgeDocument.version == m_item["version"],
            )
        )
        if not existing_manual:
            db.add(
                KnowledgeDocument(
                    product_id=m_item["product_id"],
                    title=m_item["title"],
                    version=m_item["version"],
                    file_path=m_item["file_path"],
                    status=m_item["status"],
                    chunk_count=m_item["chunk_count"],
                    uploaded_by=admin.id,
                    uploaded_at=m_item["uploaded_at"],
                )
            )

    seed_documents = [
        {
            "doc_type": "GST Certificate",
            "file_name": "GST_certificate.pdf",
            "file_path": f"documents/{dist.id}/seeded_gst/GST_certificate.pdf",
            "extracted": {
                "company_name": "Medisys West Diagnostics Pvt Ltd",
                "gstin": "27AABCM1234F1Z5",
                "registration_date": "2024-04-12",
                "address": "Plot 14, Hinjawadi Phase 2, Pune 411057",
            },
            "missing_fields": [],
            "status": "complete",
            "created_at": now - timedelta(days=8),
        },
        {
            "doc_type": "Trade License",
            "file_name": "Trade_licence_2026.pdf",
            "file_path": f"documents/{dist.id}/seeded_trade/Trade_licence_2026.pdf",
            "extracted": {
                "company_name": "Medisys West Diagnostics Pvt Ltd",
                "license_number": "PMC/TL/2026/4482",
                "issue_date": "2026-01-15",
                "valid_until": "2027-03-31",
            },
            "missing_fields": [],
            "status": "complete",
            "created_at": now - timedelta(days=6),
        },
        {
            "doc_type": "KYC Form",
            "file_name": "KYC_form_directors.jpg",
            "file_path": f"documents/{dist.id}/seeded_kyc/KYC_form_directors.jpg",
            "extracted": {
                "company_name": "Medisys West Diagnostics Pvt Ltd",
                "pan_number": "AABCM1234F",
                "authorized_signatory": None,
                "address": None,
            },
            "missing_fields": ["authorized_signatory", "address"],
            "status": "incomplete",
            "created_at": now - timedelta(days=2),
        },
    ]

    for d_item in seed_documents:
        existing_doc = db.scalar(
            select(ValidationDocument).where(
                ValidationDocument.user_id == dist.id,
                ValidationDocument.file_name == d_item["file_name"],
            )
        )
        if not existing_doc:
            db.add(
                ValidationDocument(
                    user_id=dist.id,
                    doc_type=d_item["doc_type"],
                    file_name=d_item["file_name"],
                    file_path=d_item["file_path"],
                    extracted=d_item["extracted"],
                    missing_fields=d_item["missing_fields"],
                    status=d_item["status"],
                    created_at=d_item["created_at"],
                )
            )

    db.flush()
    from app.services import onboarding_service

    onboarding_service.sync_onboarding(db, dist.id)
    onboarding_service.sync_onboarding(db, new_dist.id)

    dialect = db.bind.dialect.name if db.bind is not None else ""
    if dialect == "postgresql":
        db.execute(
            text(
                "SELECT setval('ticket_no_seq', GREATEST("
                "COALESCE((SELECT MAX(CAST(SUBSTRING(ticket_no FROM 5) AS INTEGER)) FROM tickets WHERE ticket_no ~ '^TKT-[0-9]+$'), 0), 1"
                "), true)"
            )
        )

    db.commit()
    return {
        "users": len(users_by_email),
        "products": len(products_by_name),
        "onboarding_steps": len(steps_by_order),
        "tickets": len(seed_tickets),
        "conversations": len(seed_conversations),
        "manuals": len(seed_manuals),
        "documents": len(seed_documents),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed BioAssist PostgreSQL database.")
    parser.add_argument("--reset", action="store_true", help="Wipe all tables before seeding.")
    args = parser.parse_args()

    if args.reset and settings.ENV.strip().lower() == "production":
        raise SystemExit("Refusing --reset when ENV=production.")

    try:
        ensure_seed_allowed()
    except RuntimeError as exc:
        raise SystemExit(str(exc)) from exc

    with SessionLocal() as db:
        if args.reset:
            wipe_all_tables(db)
        counts = seed_database(db)
    print(f"Seed complete: {counts}")


if __name__ == "__main__":
    main()
