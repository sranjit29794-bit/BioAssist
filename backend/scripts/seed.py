"""Idempotent database seed script for BioAssist AI.

Usage:
    python scripts/seed.py
    python scripts/seed.py --reset
"""
import argparse
from datetime import datetime, timezone
from pathlib import Path
import sys

# Ensure `app` is importable when invoked as `python scripts/seed.py` from `backend/`.
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import delete, select  # noqa: E402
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
]

SEED_PRODUCTS = [
    {
        "name": "BA-480 Clinical Chemistry Analyzer",
        "category": "Clinical chemistry",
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
        "name": "BH-90 Hematology Workstation",
        "category": "Hematology",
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
        "name": "NovaScan XR-200",
        "category": "Imaging",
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
]

SEED_ONBOARDING_STEPS = [
    {
        "order": 1,
        "title": "Company details",
        "description": "Registered name, billing address and settlement bank account.",
        "required_docs": [
            "Registered office address proof",
            "Primary contact and escalation contact",
            "Bank account and IFSC confirmation",
        ],
    },
    {
        "order": 2,
        "title": "KYC documents",
        "description": "Statutory documents for compliance review under 10 MB.",
        "required_docs": [
            "GST certificate",
            "PAN card of the entity",
            "Government photo ID for each signing director",
        ],
    },
    {
        "order": 3,
        "title": "Agreement",
        "description": "Signed distributor agreement covering territory and service terms.",
        "required_docs": ["Signed distributor agreement", "Stamp duty receipt"],
    },
    {
        "order": 4,
        "title": "Training",
        "description": "Two product modules and an assessment score above 80%.",
        "required_docs": [
            "Module 1 - Chemistry and hematology basics",
            "Module 2 - Imaging and service procedures",
            "Assessment score above 80%",
        ],
    },
    {
        "order": 5,
        "title": "Approval",
        "description": "Final compliance review and territory confirmation.",
        "required_docs": ["Compliance review cleared", "Territory confirmation signed"],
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
    db.commit()


def seed_database(db: Session) -> dict[str, int]:
    """Idempotently populate baseline users, products, onboarding steps, and tickets."""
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
        products_by_name[item["name"]] = product

    steps_by_order: dict[int, OnboardingStep] = {}
    for item in SEED_ONBOARDING_STEPS:
        step = db.scalar(select(OnboardingStep).where(OnboardingStep.order == item["order"]))
        if not step:
            step = OnboardingStep(**item)
            db.add(step)
            db.flush()
        steps_by_order[item["order"]] = step

    dist = users_by_email["distributor@demo.com"]
    new_dist = users_by_email["newdistributor@demo.com"]
    admin = users_by_email["admin@demo.com"]

    for order, step in steps_by_order.items():
        if not db.get(UserOnboarding, (dist.id, step.id)):
            status_val = "done" if order <= 3 else ("in_progress" if order == 4 else "not_started")
            db.add(
                UserOnboarding(
                    user_id=dist.id,
                    step_id=step.id,
                    status=status_val,
                    completed_at=now if status_val == "done" else None,
                )
            )
        if not db.get(UserOnboarding, (new_dist.id, step.id)):
            db.add(UserOnboarding(user_id=new_dist.id, step_id=step.id, status="not_started"))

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
            "assigned_to": admin.name,
            "reply": "E-204 is a detector interlock, almost always the earth connection.",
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
            "reply": None,
        },
        {
            "ticket_no": "TKT-0003",
            "user_id": dist.id,
            "product_id": products_by_name["BA-480 Clinical Chemistry Analyzer"].id,
            "category": "Hardware",
            "priority": "high",
            "status": "resolved",
            "subject": "BA-480 calibration drift across 12-hour run",
            "description": "Calibration drifts 4% across a 12-hour run after a reagent lot change.",
            "assigned_to": admin.name,
            "reply": "Probe realigned; three calibration runs within tolerance.",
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
            )
            db.add(ticket)
            db.flush()
            db.add(
                TicketUpdate(
                    ticket_id=ticket.id,
                    author_id=dist.id,
                    message=item["description"],
                    new_status="open",
                )
            )
            if item["reply"]:
                db.add(
                    TicketUpdate(
                        ticket_id=ticket.id,
                        author_id=admin.id,
                        message=item["reply"],
                        new_status=item["status"],
                    )
                )

    db.commit()
    return {
        "users": len(users_by_email),
        "products": len(products_by_name),
        "onboarding_steps": len(steps_by_order),
        "tickets": len(seed_tickets),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed BioAssist PostgreSQL database.")
    parser.add_argument("--reset", action="store_true", help="Wipe all tables before seeding.")
    args = parser.parse_args()

    if args.reset and settings.ENV.strip().lower() == "production":
        raise SystemExit("Refusing --reset when ENV=production.")

    with SessionLocal() as db:
        if args.reset:
            wipe_all_tables(db)
        counts = seed_database(db)
    print(f"Seed complete: {counts}")


if __name__ == "__main__":
    main()
