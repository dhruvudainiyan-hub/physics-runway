import PolicyPage from "@/components/PolicyPage";
import { PRICE_PER_FILE } from "@/lib/freeResources";

export const metadata = { title: "Refund and Cancellation Policy | Physics Runway" };

const sections = [
  { title: "What this covers", text: `This policy applies to paid downloads on this website, currently ₹${PRICE_PER_FILE} per file. Classroom course fees are paid in person and follow the institute's admission terms.` },
  { title: "Cancellation", text: "Every purchase is a one-time payment for a single digital file. There is no subscription, so there is nothing to cancel later. Once a payment succeeds and the file is unlocked, the order is complete." },
  {
    title: "When we give a refund",
    items: [
      "Your payment was taken, but the file was not unlocked and we cannot unlock it.",
      "You were charged more than once for the same file.",
      "The file is corrupted or missing and we cannot replace it with a working copy.",
    ],
  },
  {
    title: "When we do not give a refund",
    items: [
      "You changed your mind after the file was unlocked or downloaded, because digital files cannot be returned.",
      "You bought a file by mistake and have already downloaded it.",
      "The content was not what you expected, when its title and chapter were shown clearly before payment.",
    ],
  },
  {
    title: "How to ask for a refund",
    items: [
      "Contact us within 7 days of the payment, using the phone or email below.",
      "Tell us your mobile number, the file you bought, the date, and your payment ID.",
      "We will check your request and reply with our decision.",
    ],
  },
  { title: "How refunds are paid", text: "An approved refund goes back to the original payment method, usually within 5 to 7 working days. Your bank or card provider may take a little longer to show it." },
];

export default function Page() {
  return <PolicyPage title="Refund and Cancellation Policy" updated="30 November 2026" sections={sections} />;
  }
