import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import SidebarContent from "@/components/layout/SidebarContent";

export default function MobileNav({ open, onOpenChange, portal, nav }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-ink/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-[60] w-[268px] border-r border-white/[0.06] bg-ink shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left">
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Jump to a page in the {portal.name}.
          </DialogPrimitive.Description>
          <DialogPrimitive.Close className="absolute right-3 top-4 z-20 flex size-9 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/10 hover:text-white">
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Close navigation</span>
          </DialogPrimitive.Close>
          <SidebarContent portal={portal} nav={nav} onNavigate={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}