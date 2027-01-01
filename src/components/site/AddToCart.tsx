import { useState, type ReactNode } from "react";
import { Lock, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { isLocked, type Product } from "@/lib/products";
import { cn } from "@/lib/utils";

/** "Add" button that becomes a "− 1 + bin" control once the item is in the cart. */
export function AddToCart({ product, size = "sm" }: { product: Product; size?: "sm" | "lg" }) {
  const { items, add, setQty, remove } = useCart();
  const qty = items.find((i) => i.product.id === product.id)?.qty ?? 0;
  // The button that was pressed disappears when the control swaps, so keyboard
  // focus moves to the one that takes its place.
  const [touched, setTouched] = useState(false);
  const large = size === "lg";

  if (isLocked(product)) {
    return (
      <Button size={size} disabled className="w-full rounded-full gap-1">
        <Lock className="h-4 w-4" /> Available for festival
      </Button>
    );
  }

  if (qty === 0) {
    return (
      <Button
        size={size}
        autoFocus={touched}
        aria-label={`Add ${product.name} to cart`}
        className="w-full rounded-full gap-1"
        onClick={() => {
          setTouched(true);
          add(product);
          toast.success(`${product.name} added to cart`);
        }}
      >
        <Plus className="h-4 w-4" /> Add
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Quantity of ${product.name}`}
      className={cn(
        "flex w-full items-center justify-between rounded-full bg-primary text-primary-foreground",
        large ? "h-10 px-1" : "h-8 px-0.5",
      )}
    >
      <StepButton
        large={large}
        label="Decrease quantity"
        onClick={() => setQty(product.id, qty - 1)}
      >
        <Minus />
      </StepButton>
      <span aria-live="polite" className="min-w-5 text-center text-sm font-bold tabular-nums">
        {qty}
      </span>
      <StepButton
        large={large}
        autoFocus={touched}
        label="Increase quantity"
        onClick={() => setQty(product.id, qty + 1)}
      >
        <Plus />
      </StepButton>
      <StepButton
        large={large}
        label={`Remove ${product.name} from cart`}
        onClick={() => {
          setTouched(true);
          remove(product.id);
        }}
      >
        <Trash2 />
      </StepButton>
    </div>
  );
}

function StepButton({
  label,
  large,
  autoFocus,
  onClick,
  children,
}: {
  label: string;
  large: boolean;
  autoFocus?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      autoFocus={autoFocus}
      onClick={onClick}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 [&_svg]:h-3.5 [&_svg]:w-3.5",
        large ? "h-8 w-8" : "h-7 w-7",
      )}
    >
      {children}
    </button>
  );
}
