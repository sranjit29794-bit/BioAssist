import { toast as sonner } from "sonner";

export const toast = {
  success: (title, description) => sonner.success(title, { description }),
  error: (title, description) => sonner.error(title, { description }),
  info: (title, description) => sonner.info(title, { description }),
  warning: (title, description) => sonner.warning(title, { description }),
  message: (title, description) => sonner(title, { description }),
  dismiss: sonner.dismiss,
};

export default toast;