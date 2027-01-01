import { createFileRoute } from "@tanstack/react-router";
import { BannerManager } from "@/components/admin/BannerManager";
import { OrderAlertSettings } from "@/components/admin/OrderAlertSettings";

export const Route = createFileRoute("/admin/site")({ component: AdminSite });

function AdminSite() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-extrabold mb-6">Site settings</h1>
      <BannerManager />
      <OrderAlertSettings />
    </div>
  );
}
