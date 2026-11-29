"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/Form";

/** Chalk submit button that shows a spinner while its form's action runs. */
export function SubmitButton({ children, pendingText }: { children: React.ReactNode; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" pending={pending}>
      {pending ? pendingText : children}
    </Button>
  );
}
