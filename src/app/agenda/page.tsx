import type { Metadata } from 'next';
import Link from 'next/link';
import { AgendaClient } from '@/components/features/AgendaClient';
import { getPublicEvents } from '@/lib/dal/public-modules';
import { buildBreadcrumbJsonLd, buildEventJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kalender Agenda, Kajian & Workshop Filologi',
  description:
    'Jadwal kajian kitab turats, webinar daring, workshop aksara Pegon, dan Festival Manuskrip Nusantara.',
  alternates: { canonical: '/agenda' },
};

export default async function AgendaPage() {
  const eventList = await getPublicEvents();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Agenda', path: '/agenda' },
  ]);
  const eventsLd = eventList.map((ev) =>
    buildEventJsonLd({
      name: ev.title,
      startDate: ev.startDateIso,
      locationName: ev.location,
      description: ev.description,
    }),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([breadcrumb, ...eventsLd]) }}
      />
      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Agenda &amp; Kajian</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Kalender Agenda, Kajian &amp; Workshop Filologi
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Ikuti majelis kajian kitab turats, pelatihan konservasi manuskrip, dan seminar nasional.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <AgendaClient events={eventList} />
      </main>
    </>
  );
}
