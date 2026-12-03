import {
  BarChart3,
  BookOpen,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Ticket,
  Users,
} from "lucide-react";

export const PORTALS = {
  distributor: {
    id: "distributor",
    name: "Distributor Portal",
    short: "Distributor",
    home: "/app",
    tagline: "Product intelligence, onboarding and service",
  },
  admin: {
    id: "admin",
    name: "Admin Console",
    short: "Admin",
    home: "/admin",
    tagline: "Distributors, knowledge and service operations",
  },
};

export const DISTRIBUTOR_NAV = [
  { label: "Dashboard", to: "/app", icon: LayoutDashboard, exact: true },
  { label: "AI Assistant", to: "/app/chat", icon: MessageSquareText },
  { label: "Products", to: "/app/products", icon: Package },
  { label: "Onboarding", to: "/app/onboarding", icon: ClipboardList },
  { label: "Documents", to: "/app/documents", icon: FileText },
  { label: "Tickets", to: "/app/tickets", icon: Ticket },
];

export const ADMIN_NAV = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Distributors", to: "/admin/distributors", icon: Users },
  { label: "Products", to: "/admin/products", icon: Package },
  { label: "Knowledge Base", to: "/admin/knowledge", icon: BookOpen },
  { label: "Tickets", to: "/admin/tickets", icon: Ticket },
  { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
];