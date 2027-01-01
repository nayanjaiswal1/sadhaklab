"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@nayanjaiswal1/kit/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@nayanjaiswal1/kit/ui/popover";
import { DesignIconGlyph } from "@/components/courses/design-icon-glyph";
import { DESIGN_COMPONENTS, type DesignComponent } from "@/lib/courses/design-components";

const GROUPS = [
  { heading: "Building blocks", items: DESIGN_COMPONENTS.filter((c) => !c.product) },
  { heading: "Products", items: DESIGN_COMPONENTS.filter((c) => c.product) },
];

interface DesignComponentSearchProps {
  disabled: boolean;
  onPick: (component: DesignComponent) => void;
}

export function DesignComponentSearch({ disabled, onPick }: DesignComponentSearchProps) {
  const [open, setOpen] = useState(false);

  const pick = (component: DesignComponent) => {
    setOpen(false);
    onPick(component);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button disabled={disabled} variant="outline">
          <Search aria-hidden className="me-2 h-4 w-4" />Components
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <Command>
          <CommandInput placeholder="Search, e.g. redis or queue" />
          <CommandList>
            <CommandEmpty>No component found.</CommandEmpty>
            {GROUPS.map(({ heading, items }) => (
              <CommandGroup heading={heading} key={heading}>
                {items.map((c) => (
                  <CommandItem key={c.name} keywords={[c.kind, ...(c.aliases ?? [])]} value={c.name} onSelect={() => pick(c)}>
                    <DesignIconGlyph name={c.icon} />
                    {c.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
