import PolicyPage from "@/components/PolicyPage";

export const metadata = { title: "Delivery Policy | Physics Runway" };

const sections = [
  { title: "Digital delivery only", text: "Everything sold on this website is a digital file (notes, presentations, question sets and answer sets). Nothing is posted, so there is no shipping and no delivery charge." },
  {
    title: "How you get your file",
    items: [
      "After a successful payment, the file is unlocked in your account straight away, usually within a few minutes.",
      "Open the chapter page while logged in and tap Download.",
      "Unlocked files stay linked to your mobile number, so you can download them again later.",
    ],
  },
  {
    title: "If your file does not unlock",
    items: [
      "Wait a few minutes and refresh the chapter page.",
      "If it is still locked after 30 minutes, contact us with your mobile number, the file name and your payment ID. We will unlock it or refund you.",
    ],
  },
  { title: "Technical requirements", text: "You need a phone, tablet or computer with an internet connection and software that can open PDF and PowerPoint files." },
];

export default function Page() {
  return <PolicyPage title="Delivery Policy" updated="30 November 2026" sections={sections} />;
}
