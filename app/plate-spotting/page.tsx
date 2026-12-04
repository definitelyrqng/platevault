import type { Metadata } from "next";
import SpottingGuide, { type GuideContent } from "@/app/components/SpottingGuide";

export const dynamic = "force-dynamic";

const content: GuideContent = {
  path: "/plate-spotting",
  eyebrow: "License plate spotting",
  title: "Plate spotting: how to spot and collect license plates",
  intro: "License plate spotting (platespotting) is the hobby of noticing, photographing and collecting vehicle number plates. PlateVault is a free place to share your spots and see what others have found.",
  sections: [
    { heading: "What plate spotters look for", body: "Rare district codes, special series and short numbers are the usual prizes: diplomatic plates, military and federal plates, oldtimer and electric plates, seasonal plates, export and short-term plates, or simply a district you have never seen before." },
    { heading: "How to start", body: "Photograph a vehicle with its plate clearly readable, create a free account, choose the country, type the plate and tag the make and model. The plate is drawn in that country's format, and your spot joins the country gallery and your own collection." },
    { heading: "Reading a plate", body: "Most European plates say something about where or how the vehicle is registered. The PlateVault plate decoder breaks a plate into its parts, such as the district, the series, season months or a diplomatic country code." },
    { heading: "Spot responsibly", body: "Photograph from public places, keep your distance, leave people out of the picture and never follow anyone. Rules on publishing photos differ between countries, so check yours, and read the PlateVault rules before uploading." },
  ],
  faq: [
    { q: "What is plate spotting?", a: "Plate spotting is the hobby of photographing and collecting vehicle license plates, often alongside car spotting." },
    { q: "Where can I upload license plate photos?", a: "PlateVault (platevault.app) is a free license plate spotting community where members upload plate photos, tag the car and browse by country, brand and model." },
    { q: "Is PlateVault free?", a: "Yes. Creating an account, uploading spots and browsing are free." },
  ],
  other: { href: "/car-spotting", label: "Car spotting on PlateVault" },
};

export const metadata: Metadata = {
  title: "License Plate Spotting (Platespotting) — How to Start",
  description: "What license plate spotting is, what to look for and how to start. Upload number plates, browse spots by country and decode any plate on PlateVault, free.",
  alternates: { canonical: content.path },
};

export default function Page() {
  return <SpottingGuide content={content} />;
}
