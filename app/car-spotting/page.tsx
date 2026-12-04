import type { Metadata } from "next";
import SpottingGuide, { type GuideContent } from "@/app/components/SpottingGuide";

export const dynamic = "force-dynamic";

const content: GuideContent = {
  path: "/car-spotting",
  eyebrow: "Car spotting",
  title: "Car spotting: photograph cars and keep a searchable collection",
  intro: "Car spotting (carspotting) is the hobby of finding and photographing interesting vehicles in everyday traffic. On PlateVault every spot keeps the car and its number plate together, so your collection can be searched by make, model and country.",
  sections: [
    { heading: "What counts as a good spot", body: "Anything you were glad to see: a rare sports car, a clean classic, an unusual company vehicle or an ordinary car wearing a remarkable plate." },
    { heading: "Tag the car properly", body: "Add the make, model and generation when you upload. Tagged spots show up in the vehicle catalog, where you can see how often each model has been spotted. A plate photographed more than once counts as one vehicle in the statistics." },
    { heading: "Follow other spotters", body: "Follow members, like and comment on spots, climb the leaderboard and take on the weekly challenges." },
    { heading: "Be considerate", body: "Shoot from public places, do not touch other people's vehicles or block the road, and keep drivers and passers-by out of your photos." },
  ],
  faq: [
    { q: "What is car spotting?", a: "Car spotting is the hobby of finding and photographing interesting cars, often noting the model and license plate." },
    { q: "Is there a free car spotting website?", a: "PlateVault (platevault.app) is free for car spotting and license plate spotting in Europe, with a make, model and generation catalog." },
    { q: "Do I need a special camera?", a: "No. A phone photo is fine as long as the car and its plate are clear." },
  ],
  other: { href: "/plate-spotting", label: "License plate spotting guide" },
};

export const metadata: Metadata = {
  title: "Car Spotting (Carspotting) — Upload & Browse Car Spots",
  description: "Free car spotting: upload photos of cars, tag make, model and generation, keep the number plate with each spot and browse by country.",
  alternates: { canonical: content.path },
};

export default function Page() {
  return <SpottingGuide content={content} />;
}
