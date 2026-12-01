import PolicyPage from "@/components/PolicyPage";
import { PRICE_PER_FILE } from "@/lib/freeResources";

export const metadata = { title: "Terms and Conditions | Physics Runway" };

const sections = [
  { title: "About these terms", text: "These terms apply when you use this website. By using it, or by creating an account, you agree to them. If you do not agree, please do not use the website." },
  {
    title: "Your account",
    items: [
      "You log in with your mobile number and a one-time password (OTP) sent by SMS. You may also create a password.",
      "You must give a mobile number that belongs to you, and you are responsible for everything done through your account.",
      "Keep your OTP and password private. Tell us at once if you think someone else has used your account.",
      "We may suspend an account that is misused.",
    ],
  },
  {
    title: "Free Resources",
    items: [
      "After logging in, the Chapter 1 Notes of each category (Class 11, Class 12, JEE Mains and NEET) can be downloaded free of charge.",
      `Every other file costs ₹${PRICE_PER_FILE}. The price shown at checkout is the price you pay.`,
      "A file you have already unlocked can be downloaded again at no extra cost.",
      "Videos on the website are shared through YouTube and follow YouTube's own terms.",
    ],
  },
  {
    title: "Using the content",
    items: [
      "Notes, presentations, questions and answers are for your own study only.",
      "You may not copy, share, resell, upload elsewhere or publish them without our written permission.",
      "All content belongs to the institute or its teachers.",
    ],
  },
  { title: "Batch materials", text: "Study materials, assignments and announcements inside the student dashboard are available only to students enrolled in that batch. Access can end when an enrolment ends." },
  { title: "Class fees", text: "Fees for classroom courses are paid in person at the institute. They are not collected on this website, and are governed by the institute's admission terms." },
  {
    title: "Things you must not do",
    items: [
      "Do not try to get around the download limits, share your login, or use more than one account to avoid payment.",
      "Do not upload harmful files, or try to damage or break into the website.",
    ],
  },
  { title: "Availability", text: "We try to keep the website running but cannot promise it will always be available or free of errors. We may change or remove content at any time." },
  { title: "Our responsibility", text: "The content is for study support and we cannot guarantee exam results. To the extent the law allows, the institute is not responsible for losses that result from using the website." },
  { title: "Law", text: "These terms follow the laws of India. Any dispute will be handled by the courts of the city where the institute is based." },
  { title: "Changes", text: "We may update these terms. The date at the top shows when they were last changed. Continuing to use the website means you accept the updated terms." },
];

export default function Page() {
  return <PolicyPage title="Terms and Conditions" updated="30 November 2026" sections={sections} />;
}
