"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Enlace a Mi cuenta (contraseña y Google/Microsoft), junto a los datos del usuario. */
export function EnlaceCuenta() {
  const actual = usePathname() === "/cuenta";
  return (
    <Button
      asChild
      variant={actual ? "secondary" : "ghost"}
      size="sm"
      className="w-full justify-start text-muted-foreground"
    >
      <Link href="/cuenta" aria-current={actual ? "page" : undefined}>
        <UserRound className="size-4" aria-hidden="true" />
        Mi cuenta
      </Link>
    </Button>
  );
}
