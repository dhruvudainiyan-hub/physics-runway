"use client";
import PageHeader from "@/components/PageHeader";
import { useContent } from "@/lib/content";

export default function PolicyPage({ title, updated, sections }) {
  const { site } = useContent();
  return (
    <main>
      <PageHeader title={title} subtitle={`Last updated: ${updated}`} crumbs={[{ label: title }]} />
      <section className="bg-white py-12">
        <div className="container-page max-w-3xl space-y-8">
          {sections.map((s) => (
            <div key={s.title}>
              <h2 className="text-xl font-bold">{s.title}</h2>
              {s.text && <p className="mt-2 text-slate-600">{s.text}</p>}
              {s.items && (
                <ul className="mt-2 list-disc space-y-2 pl-5 text-slate-600">
                  {s.items.map((it) => <li key={it}>{it}</li>)}
                </ul>
              )}
            </div>
          ))}
          <div>
            <h2 className="text-xl font-bold">Contact us</h2>
            <p className="mt-2 text-slate-600">
              {site.name}<br />
              {site.address}<br />
              Phone: {site.phone}<br />
              Email: {site.email}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
            }
