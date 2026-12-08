"use client";

import { Button } from "@/components/ui";

export function PrintButton() {
  return (
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => history.back()}>
        Back
      </Button>
      <Button onClick={() => window.print()}>Print</Button>
    </div>
  );
}
