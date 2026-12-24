import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getPublicTeamMembers } from '@/lib/dal/public-modules';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Profil Tim Nahdlatut Turats',
  description:
    'Dewan penasihat, pengurus harian, peneliti, filolog, dan pegiat khazanah turats ulama Nusantara.',
  alternates: { canonical: '/tim' },
};

export default async function TimPage() {
  const members = await getPublicTeamMembers();
  const advisors = members.filter((m) => m.division === 'penasihat');
  const leaders = members.filter((m) => m.division === 'pengurus');
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Profil Tim', path: '/tim' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Profil Tim</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Khadim Khazanah: Pengurus &amp; Tim Peneliti
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Para asatidz, akademisi, filolog, kurator, dan pegiat yang berkhidmat merawat khazanah
            turats ulama Nusantara.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] space-y-10 px-5 py-9">
        <section>
          <h2 className="font-serif mb-4 text-2xl font-semibold text-fg">
            Dewan Penasihat &amp; Pakar (Majelis Mustasyar)
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {advisors.map((m) => (
              <div
                key={m.name}
                className="rounded-2xl border border-line bg-surface p-6 text-center shadow-sm"
              >
                <Image
                  src={m.portrait}
                  alt={m.name}
                  width={120}
                  height={120}
                  className="mx-auto mb-3 h-20 w-20 rounded-full border-2 border-gold-400 object-cover object-top"
                />
                <h3 className="font-serif text-lg font-semibold text-fg">{m.name}</h3>
                <p className="mt-1 text-xs font-semibold text-accent-gold">{m.roleTitle}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-serif mb-4 text-2xl font-semibold text-fg">
            Pengurus Harian &amp; Koordinator Bidang
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {leaders.map((m) => (
              <div
                key={m.name}
                className="rounded-2xl border border-line bg-surface p-5 text-center shadow-sm"
              >
                <Image
                  src={m.portrait}
                  alt={m.name}
                  width={120}
                  height={120}
                  className="mx-auto mb-3 h-20 w-20 rounded-full border-2 border-gold-400 object-cover object-top"
                />
                <h3 className="text-sm font-bold text-fg">{m.name}</h3>
                <p className="mt-1 text-xs text-fg-muted">{m.roleTitle}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gold-500 bg-gradient-to-br from-emerald-900 to-emerald-950 p-7 text-parchment-50">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-xs font-bold tracking-wider text-gold-300 uppercase">Visi Kami</p>
              <p className="mt-2 text-sm leading-relaxed text-parchment-50/90">
                Menjadi pusat rujukan, preservasi, dan transformasi khazanah keilmuan ulama
                Nusantara yang unggul, terpercaya, dan mendunia.
              </p>
            </div>
            <div>
              <p className="text-xs font-bold tracking-wider text-gold-300 uppercase">
                3 Pilar Khidmah
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-parchment-50/90">
                <li>Penyelamatan &amp; Preservasi (Digitalisasi &amp; Restorasi)</li>
                <li>Penelitian &amp; Transkripsi (Filologi &amp; Kajian Sanad)</li>
                <li>Edukasi &amp; Penerbitan (Transformasi Keilmuan)</li>
              </ol>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
