import Link from 'next/link';
import type { Config, Data } from '@puckeditor/core';

export interface TuratsPuckProps {
  HeroBanner: {
    badge: string;
    heading: string;
    subheading: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
  };
  StatsStrip: {
    stat1Value: string;
    stat1Label: string;
    stat2Value: string;
    stat2Label: string;
    stat3Value: string;
    stat3Label: string;
    stat4Value: string;
    stat4Label: string;
  };
  EditorialSection: {
    eyebrow: string;
    heading: string;
    body: string;
    align: 'left' | 'center';
  };
  FeatureGrid: {
    heading: string;
    card1Title: string;
    card1Desc: string;
    card2Title: string;
    card2Desc: string;
    card3Title: string;
    card3Desc: string;
  };
  ArabicQuoteBanner: {
    arabicText: string;
    translation: string;
    source: string;
  };
  FaqItem: {
    question: string;
    answer: string;
  };
  CtaBanner: {
    heading: string;
    description: string;
    buttonLabel: string;
    buttonHref: string;
  };
  OrnamentSpacer: {
    variant: 'ornament' | 'line';
  };
}

function safeHref(url: string): string {
  const trimmed = (url ?? '').trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  return '/';
}

export const INITIAL_PUCK_DATA: Data = {
  root: { props: {} },
  content: [
    {
      type: 'HeroBanner',
      props: {
        id: 'HeroBanner-default',
        badge: 'NAHDLATUT TURATS NUSANTARA',
        heading: 'Merawat Sanad, Mendigitalisasi Khazanah Ulama Nusantara',
        subheading:
          'Ruang kolaborasi filolog, santri, dan pegiat manuskrip untuk melestarikan karya tulis ulama klasik dari abad ke-16 hingga kontemporer.',
        primaryLabel: 'Jelajahi Maktabah Kitab',
        primaryHref: '/kitab',
        secondaryLabel: 'Gabung Kontributor',
        secondaryHref: '/kontributor',
      },
    },
    {
      type: 'FeatureGrid',
      props: {
        id: 'FeatureGrid-default',
        heading: 'Pilar Utama Khidmah Turats',
        card1Title: 'Digitalisasi Manuskrip',
        card1Desc:
          'Pemindaian resolusi tinggi dan alih aksara digital untuk naskah tua pesantren agar dapat dibaca generasi mendatang.',
        card2Title: 'Maktabah Kitab Terbuka',
        card2Desc:
          'Akses ribuan kitab klasik berbahasa Arab & Pegon dengan tampilan kertas putih modern dan fihris hierarkis.',
        card3Title: 'Pemetaan Sanad & Ulama',
        card3Desc:
          'Direktori terstruktur ulama Nusantara lintas wilayah dan abad beserta inventaris karya monumentalnya.',
      },
    },
  ],
};

export const turatsPuckConfig: Config<TuratsPuckProps> = {
  categories: {
    hero: { title: 'Hero & Sorotan', components: ['HeroBanner', 'StatsStrip', 'CtaBanner'] },
    editorial: {
      title: 'Editorial & Turats',
      components: ['EditorialSection', 'FeatureGrid', 'ArabicQuoteBanner', 'FaqItem', 'OrnamentSpacer'],
    },
  },
  components: {
    HeroBanner: {
      label: 'Hero Banner Turats',
      fields: {
        badge: { type: 'text', label: 'Label Kecil (Badge)' },
        heading: { type: 'text', label: 'Judul Utama' },
        subheading: { type: 'textarea', label: 'Subjudul / Deskripsi' },
        primaryLabel: { type: 'text', label: 'Teks Tombol Utama' },
        primaryHref: { type: 'text', label: 'URL Tombol Utama' },
        secondaryLabel: { type: 'text', label: 'Teks Tombol Sekunder' },
        secondaryHref: { type: 'text', label: 'URL Tombol Sekunder' },
      },
      defaultProps: {
        badge: 'PROGRAM KHIDMAH TURATS',
        heading: 'Judul Hero Laman Anda',
        subheading: 'Tuliskan narasi pembuka yang ringkas, kuat, dan mengundang pembaca.',
        primaryLabel: 'Jelajahi Maktabah',
        primaryHref: '/kitab',
        secondaryLabel: 'Hubungi Kami',
        secondaryHref: '/kontributor',
      },
      render: ({ badge, heading, subheading, primaryLabel, primaryHref, secondaryLabel, secondaryHref }) => (
        <section className="hero-pattern border-b-2 border-gold-500/45 py-14 text-parchment-50 sm:py-20">
          <div className="mx-auto max-w-[1040px] px-5 text-center">
            {badge ? (
              <span className="inline-block rounded-full border border-gold-400/45 bg-gold-500/15 px-3.5 py-1 text-[11px] font-bold tracking-wider text-gold-300 uppercase">
                {badge}
              </span>
            ) : null}
            <h1 className="font-serif mx-auto mt-4 max-w-4xl text-3xl leading-tight font-semibold sm:text-5xl">
              {heading}
            </h1>
            {subheading ? (
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-parchment-50/85 sm:text-base">
                {subheading}
              </p>
            ) : null}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {primaryLabel ? (
                <Link
                  href={safeHref(primaryHref)}
                  className="inline-flex h-11 items-center rounded-xl bg-gold-400 px-6 text-sm font-semibold text-emerald-950 shadow-sm transition hover:bg-gold-300"
                >
                  {primaryLabel}
                </Link>
              ) : null}
              {secondaryLabel ? (
                <Link
                  href={safeHref(secondaryHref)}
                  className="inline-flex h-11 items-center rounded-xl border border-white/25 bg-white/10 px-6 text-sm font-semibold text-parchment-50 backdrop-blur-xs transition hover:bg-white/15"
                >
                  {secondaryLabel}
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      ),
    },

    StatsStrip: {
      label: 'Baris Statistik (4 KPI)',
      fields: {
        stat1Value: { type: 'text', label: 'Angka 1' },
        stat1Label: { type: 'text', label: 'Label 1' },
        stat2Value: { type: 'text', label: 'Angka 2' },
        stat2Label: { type: 'text', label: 'Label 2' },
        stat3Value: { type: 'text', label: 'Angka 3' },
        stat3Label: { type: 'text', label: 'Label 3' },
        stat4Value: { type: 'text', label: 'Angka 4' },
        stat4Label: { type: 'text', label: 'Label 4' },
      },
      defaultProps: {
        stat1Value: '8.000+',
        stat1Label: 'Kitab Maktabah',
        stat2Value: '1.800+',
        stat2Label: 'Ulama Nusantara',
        stat3Value: '38',
        stat3Label: 'Provinsi Terdata',
        stat4Value: '100%',
        stat4Label: 'Akses Terbuka',
      },
      render: (props) => {
        const items = [
          { v: props.stat1Value, l: props.stat1Label },
          { v: props.stat2Value, l: props.stat2Label },
          { v: props.stat3Value, l: props.stat3Label },
          { v: props.stat4Value, l: props.stat4Label },
        ].filter((i) => i.v || i.l);
        return (
          <section className="mx-auto max-w-[1120px] px-5 py-8">
            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-6 shadow-sm md:grid-cols-4">
              {items.map((item, idx) => (
                <div key={idx} className="text-center">
                  <div className="font-serif text-2xl font-bold text-brand sm:text-3xl">
                    {item.v}
                  </div>
                  <div className="mt-1 text-xs font-medium text-fg-muted">{item.l}</div>
                </div>
              ))}
            </div>
          </section>
        );
      },
    },

    EditorialSection: {
      label: 'Seksi Teks Editorial',
      fields: {
        eyebrow: { type: 'text', label: 'Label Atas (Eyebrow)' },
        heading: { type: 'text', label: 'Judul Seksi' },
        body: { type: 'textarea', label: 'Isi Paragraf (pisahkan baris baru)' },
        align: {
          type: 'radio',
          label: 'Perataan',
          options: [
            { label: 'Kiri', value: 'left' },
            { label: 'Tengah', value: 'center' },
          ],
        },
      },
      defaultProps: {
        eyebrow: 'PROFIL LEMBAGA',
        heading: 'Mengapa Nahdlatut Turats Hadir?',
        body: 'Warisan intelektual ulama Nusantara tersebar di ratusan pesantren dan koleksi pribadi. Kami membangun infrastruktur digital modern agar khazanah ini tetap hidup, terverifikasi, dan mudah dikaji peneliti dunia.',
        align: 'left',
      },
      render: ({ eyebrow, heading, body, align }) => (
        <section className="mx-auto max-w-[920px] px-5 py-10">
          <div
            className={`rounded-2xl border border-line bg-surface p-6 shadow-xs sm:p-10 ${
              align === 'center' ? 'text-center' : 'text-left'
            }`}
          >
            {eyebrow ? (
              <p className="text-[11px] font-bold tracking-widest text-accent-gold uppercase">
                {eyebrow}
              </p>
            ) : null}
            <h2 className="font-serif mt-2 text-2xl font-semibold text-fg sm:text-3xl">
              {heading}
            </h2>
            <div className="mt-4 space-y-3 text-[15.5px] leading-[1.85] text-fg-secondary">
              {body
                .split(/\n+/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
            </div>
          </div>
        </section>
      ),
    },

    FeatureGrid: {
      label: 'Grid Fitur (3 Kartu)',
      fields: {
        heading: { type: 'text', label: 'Judul Seksi' },
        card1Title: { type: 'text', label: 'Judul Kartu 1' },
        card1Desc: { type: 'textarea', label: 'Deskripsi Kartu 1' },
        card2Title: { type: 'text', label: 'Judul Kartu 2' },
        card2Desc: { type: 'textarea', label: 'Deskripsi Kartu 2' },
        card3Title: { type: 'text', label: 'Judul Kartu 3' },
        card3Desc: { type: 'textarea', label: 'Deskripsi Kartu 3' },
      },
      defaultProps: {
        heading: 'Keunggulan Platform',
        card1Title: 'Terverifikasi Pentashih',
        card1Desc: 'Setiap naskah dan terjemahan melewati proses kurasi berjenjang.',
        card2Title: 'Tipografi Kitab Asli',
        card2Desc: 'Nyaman dibaca di desktop, tablet, hingga mobile PWA.',
        card3Title: 'Terbuka untuk Peneliti',
        card3Desc: 'Sitasi cepat, pencarian Arab terindeks, dan referensi silang.',
      },
      render: (props) => {
        const cards = [
          { t: props.card1Title, d: props.card1Desc },
          { t: props.card2Title, d: props.card2Desc },
          { t: props.card3Title, d: props.card3Desc },
        ];
        return (
          <section className="mx-auto max-w-[1120px] px-5 py-10">
            {props.heading ? (
              <h2 className="font-serif mb-6 text-center text-2xl font-semibold text-fg sm:text-3xl">
                {props.heading}
              </h2>
            ) : null}
            <div className="grid gap-5 md:grid-cols-3">
              {cards.map((c, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-line bg-surface p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-gold-400/75"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft font-serif text-sm font-bold text-brand">
                    0{idx + 1}
                  </span>
                  <h3 className="font-serif mt-4 text-xl font-semibold text-fg">{c.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-fg-secondary">{c.d}</p>
                </div>
              ))}
            </div>
          </section>
        );
      },
    },

    ArabicQuoteBanner: {
      label: 'Banner Kutipan Arab (RTL)',
      fields: {
        arabicText: { type: 'textarea', label: 'Teks Arab' },
        translation: { type: 'textarea', label: 'Terjemahan Indonesia' },
        source: { type: 'text', label: 'Sumber / Kitab' },
      },
      defaultProps: {
        arabicText: 'حِفْظُ التُّرَاثِ حِفْظُ الْهُوِيَّةِ وَالْعِلْمِ',
        translation: 'Merawat khazanah turats adalah merawat jati diri dan peradaban ilmu.',
        source: 'Kaidah Khidmah Turats Nusantara',
      },
      render: ({ arabicText, translation, source }) => (
        <section className="mx-auto max-w-[920px] px-5 py-8">
          <div className="rounded-2xl border border-gold-400/70 bg-surface-soft px-6 py-8 text-center shadow-xs sm:px-10">
            <p
              lang="ar"
              dir="rtl"
              className="font-arab text-2xl leading-[2.1] font-semibold text-fg sm:text-3xl"
            >
              {arabicText}
            </p>
            {translation ? (
              <p className="mt-3 text-sm italic text-fg-secondary">“{translation}”</p>
            ) : null}
            {source ? (
              <p className="mt-2 text-xs font-semibold tracking-wide text-accent-gold uppercase">
                — {source}
              </p>
            ) : null}
          </div>
        </section>
      ),
    },

    FaqItem: {
      label: 'Item Tanya-Jawab (FAQ)',
      fields: {
        question: { type: 'text', label: 'Pertanyaan' },
        answer: { type: 'textarea', label: 'Jawaban' },
      },
      defaultProps: {
        question: 'Bagaimana cara bergabung sebagai kontributor Nahdlatut Turats?',
        answer:
          'Anda dapat mendaftar melalui halaman Gabung Kontributor dengan melampirkan bidang kepakaran dan contoh karya tulis atau katalog naskah.',
      },
      render: ({ question, answer }) => (
        <div className="mx-auto max-w-[920px] px-5 py-2">
          <details className="group rounded-2xl border border-line bg-surface p-5 shadow-xs">
            <summary className="cursor-pointer list-none font-serif text-base font-semibold text-fg">
              {question}
            </summary>
            <p className="mt-3 border-t border-dashed border-line pt-3 text-sm leading-relaxed text-fg-secondary">
              {answer}
            </p>
          </details>
        </div>
      ),
    },

    CtaBanner: {
      label: 'Banner Ajak Aksi (CTA)',
      fields: {
        heading: { type: 'text', label: 'Judul Ajakan' },
        description: { type: 'textarea', label: 'Keterangan' },
        buttonLabel: { type: 'text', label: 'Teks Tombol' },
        buttonHref: { type: 'text', label: 'URL Tombol' },
      },
      defaultProps: {
        heading: 'Mari Berkhidmah Merawat Manuskrip Nusantara',
        description:
          'Daftarkan koleksi pesantren Anda atau berkontribusi sebagai peneliti dan pentashih digital.',
        buttonLabel: 'Daftar Sekarang',
        buttonHref: '/kontributor',
      },
      render: ({ heading, description, buttonLabel, buttonHref }) => (
        <section className="mx-auto max-w-[1120px] px-5 py-10">
          <div className="hero-pattern flex flex-col items-start justify-between gap-5 rounded-3xl border border-gold-400/50 p-7 text-parchment-50 shadow-md sm:flex-row sm:items-center sm:p-10">
            <div className="max-w-2xl">
              <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{heading}</h2>
              <p className="mt-2 text-sm text-parchment-50/85">{description}</p>
            </div>
            <Link
              href={safeHref(buttonHref)}
              className="inline-flex h-11 shrink-0 items-center rounded-xl bg-gold-400 px-6 text-sm font-semibold text-emerald-950 transition hover:bg-gold-300"
            >
              {buttonLabel}
            </Link>
          </div>
        </section>
      ),
    },

    OrnamentSpacer: {
      label: 'Pembatas Zukhruf / Garis',
      fields: {
        variant: {
          type: 'radio',
          label: 'Gaya Pembatas',
          options: [
            { label: 'Ornamen Zukhruf (۞)', value: 'ornament' },
            { label: 'Garis Halus', value: 'line' },
          ],
        },
      },
      defaultProps: { variant: 'ornament' },
      render: ({ variant }) => (
        <div className="mx-auto max-w-[920px] px-5 py-4">
          {variant === 'ornament' ? (
            <div className="cms-ornament-divider">
              <span>❖ ۞ ❖</span>
            </div>
          ) : (
            <hr className="border-line" />
          )}
        </div>
      ),
    },
  },
};

export function isValidPuckData(value: unknown): value is Data {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return Array.isArray(obj.content);
}
