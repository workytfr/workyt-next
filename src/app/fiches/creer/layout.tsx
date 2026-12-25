import { Metadata } from "next";

export const metadata: Metadata = {
    title:
        { absolute: "Publier une fiche de révision | Workyt" },
    description:
        "Partage ta fiche de révision avec les autres élèves : dessin, PDF, photo ou fiche interactive.",
    openGraph: {
        title: "Publier une fiche de révision | Workyt",
        description:
            "Partage ta fiche de révision avec les autres élèves : dessin, PDF, photo ou fiche interactive.",
        images: [
            {
                url: "/workytfiche.png",
                width: 800,
                height: 600,
                alt: "Publier une fiche de révision",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        site: "@workyt_fr",
        title: "Publier une fiche de révision | Workyt",
        description:
            "Partage ta fiche de révision avec les autres élèves : dessin, PDF, photo ou fiche interactive.",
        images: ["https://workyt.fr/workytfiche.png"],
    },
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
