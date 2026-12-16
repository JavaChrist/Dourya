import Image from "next/image";
import logo from "../../../public/brand/logo.png";
import logoFull from "../../../public/brand/logo-full.png";
import logoShop from "../../../public/brand/logo-shop.png";

/**
 * `short` and `full`: original DOURYA logos (white), always on a pink background.
 * `shop`: pink "Dourya Shop" lettering, for white backgrounds (header).
 */
export function Logo({
  variant = "short",
  className = "",
  priority = false,
}: {
  variant?: "short" | "full" | "shop";
  className?: string;
  priority?: boolean;
}) {
  const src = variant === "full" ? logoFull : variant === "shop" ? logoShop : logo;
  return (
    <Image
      src={src}
      alt={variant === "shop" ? "Dourya Shop" : "DOURYA"}
      priority={priority}
      className={`h-auto ${className}`}
      sizes={variant === "shop" ? "(max-width: 640px) 240px, 400px" : "(max-width: 640px) 160px, 240px"}
    />
  );
}
