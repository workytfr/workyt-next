import { Metadata } from "next";
import MissionsAdminClient from "./MissionsAdminClient";

export const metadata: Metadata = {
    title: "Missions ponctuelles - Dashboard Workyt",
    robots: "noindex, nofollow",
};

export default function MissionsAdminPage() {
    return <MissionsAdminClient />;
}
