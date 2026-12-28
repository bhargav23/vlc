import { useCategoryLinks } from "@/lib/catalog";

/** Pages a banner can open when a customer taps it. */
export function useBannerLinks() {
  const { data: categories = [] } = useCategoryLinks();
  const options = [
    { value: "/shop", label: "Full menu" },
    ...categories.map((c) => ({ value: `/shop#${c.slug}`, label: `Menu: ${c.title}` })),
    { value: "/subscriptions", label: "Subscriptions" },
    { value: "/contact", label: "Contact" },
  ];
  const labelFor = (link: string) => options.find((o) => o.value === link)?.label ?? link;
  return { options, labelFor };
}
