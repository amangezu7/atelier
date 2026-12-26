"use client";
import { SWRConfig } from "swr";
import { ToastProvider } from "./ui/Toast";
import { ConfirmProvider } from "./ui/Confirm";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: false, shouldRetryOnError: false }}>
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </SWRConfig>
  );
}
