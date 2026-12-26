import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";



interface AccessDeniedProps {
  title?: string;
  description?: string;
}

/** Calm, with the reason in plain words. */
export function AccessDenied({
  title = "Access Denied",
  description = "You don't have permission to access this feature.",
}: AccessDeniedProps) {
  return (
    <Card as="div" flush>
      <EmptyState size="page" mood="lost" title={title}>
        {description}
      </EmptyState>
    </Card>
  );
}
