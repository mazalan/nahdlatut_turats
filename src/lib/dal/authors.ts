import 'server-only';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { categories, posts, users, type AuthorSocialLinks } from '@/db/schema';
import { WACANA_ARTICLES, type WacanaCategory } from '@/lib/data/seed-content';
import { slugifyAuthorName } from '@/lib/editorial/toc';

export interface AuthorArticleSummary {
  slug: string;
  title: string;
  excerpt: string;
  category: WacanaCategory;
  categoryLabel: string;
  publishedAt: string;
  publishedLabel: string;
  readMinutes: number;
  imagePath: string;
  featured: boolean;
}

export interface PublicAuthorProfile {
  source: 'database' | 'fallback';
  slug: string;
  name: string;
  titleRole: string;
  institution: string;
  bio: string;
  portraitUrl: string;
  isVerified: boolean;
  expertise: string[];
  socialLinks: AuthorSocialLinks;
  joinedLabel: string;
  stats: {
    articleCount: number;
    totalReadMinutes: number;
    categoriesCount: number;
  };
  articles: AuthorArticleSummary[];
}

export interface OwnAuthorProfileData {
  username: string;
  titleRole: string;
  institution: string;
  bio: string;
  avatarKey: string;
  expertise: string[];
  socialLinks: AuthorSocialLinks;
  isVerifiedAuthor: boolean;
}

const SEED_AUTHOR_DOSSIERS: Record<
  string,
  {
    name: string;
    titleRole: string;
    institution: string;
    bio: string;
    portraitUrl: string;
    isVerified: boolean;
    expertise: string[];
    socialLinks: AuthorSocialLinks;
    joinedLabel: string;
  }
> = {
  'kh-zulfa-mustofa': {
    name: 'KH. Zulfa Mustofa',
    titleRole: 'Ketua Dewan Penasihat · Pakar Sanad Nusantara',
    institution: 'Lajnah Turats & Jaringan Ulama Nusantara',
    bio: 'Ulama, penulis produktif kitab berbahasa Arab dan Indonesia, serta pegiat pelacakan mata rantai sanad keilmuan ulama Nusantara dari jaringan Haramain hingga pesantren klasik di Jawa, Sumatra, dan Kalimantan.',
    portraitUrl: '/images/portrait-ulama-1.jpg',
    isVerified: true,
    expertise: ['Sanad Haramain', 'Fikih Syafi’iyah', 'Turats Banten', 'Tahqiq Manuskrip'],
    socialLinks: { website: 'https://nahdlatutturats.id' },
    joinedLabel: 'Anggota Pendiri',
  },
  'dr-zainul-milal': {
    name: 'Dr. Zainul Milal',
    titleRole: 'Peneliti Senior Filologi Nusantara',
    institution: 'Pusat Kajian Manuskrip & Filologi Klasik',
    bio: 'Filolog dan peneliti naskah Melayu Jawi serta aksara Pegon yang berfokus pada kritik teks, stematologi salinan kitab pesantren abad ke-18 hingga ke-20, dan konservasi kertas dluwang.',
    portraitUrl: '/images/portrait-ulama-3.jpg',
    isVerified: true,
    expertise: ['Filologi Jawi', 'Kritik Teks', 'Kodikologi Nusantara', 'Sabilal Muhtadin'],
    socialLinks: { website: 'https://nahdlatutturats.id' },
    joinedLabel: 'Peneliti Utama',
  },
  'redaksi-nahdlatut-turats': {
    name: 'Redaksi Nahdlatut Turats',
    titleRole: 'Tim Liputan, Dokumentasi & Kurasi Editorial',
    institution: 'Nahdlatut Turats Indonesia',
    bio: 'Meja redaksi kolektif Nahdlatut Turats yang mendokumentasikan gerakan digitalisasi manuskrip, festival turats pesantren, serta rilis edisi kritis bersama para filolog dan pustakawan se-Nusantara.',
    portraitUrl: '/images/portrait-ulama-2.jpg',
    isVerified: true,
    expertise: ['Liputan Turats', 'Digitalisasi Naskah', 'Agenda Pesantren', 'Pustaka Klasik'],
    socialLinks: { website: 'https://nahdlatutturats.id' },
    joinedLabel: 'Tim Redaksi Resmi',
  },
};

function formatDateId(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function estimateReadMinutes(html: string): number {
  const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 200));
}

export async function getOwnAuthorProfile(userId: string): Promise<OwnAuthorProfileData> {
  try {
    const [row] = await db
      .select({
        name: users.name,
        username: users.username,
        titleRole: users.titleRole,
        institution: users.institution,
        bio: users.bio,
        avatarKey: users.avatarKey,
        expertise: users.expertise,
        socialLinks: users.socialLinks,
        isVerifiedAuthor: users.isVerifiedAuthor,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (row) {
      return {
        username: row.username ?? slugifyAuthorName(row.name),
        titleRole: row.titleRole ?? '',
        institution: row.institution ?? '',
        bio: row.bio ?? '',
        avatarKey: row.avatarKey ?? '',
        expertise: Array.isArray(row.expertise) ? row.expertise : [],
        socialLinks: row.socialLinks ?? {},
        isVerifiedAuthor: row.isVerifiedAuthor,
      };
    }
  } catch {
    // Graceful fallback before migration 0010 is applied.
  }

  return {
    username: '',
    titleRole: '',
    institution: '',
    bio: '',
    avatarKey: '',
    expertise: [],
    socialLinks: {},
    isVerifiedAuthor: false,
  };
}

export async function getPublicAuthorProfile(slug: string): Promise<PublicAuthorProfile | null> {
  const normalizedSlug = slugifyAuthorName(decodeURIComponent(slug));

  try {
    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        image: users.image,
        avatarKey: users.avatarKey,
        bio: users.bio,
        titleRole: users.titleRole,
        institution: users.institution,
        expertise: users.expertise,
        socialLinks: users.socialLinks,
        isVerifiedAuthor: users.isVerifiedAuthor,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.isActive, true))
      .limit(200);

    const matched = allUsers.find(
      (u) =>
        (u.username && slugifyAuthorName(u.username) === normalizedSlug) ||
        slugifyAuthorName(u.name) === normalizedSlug,
    );

    if (matched) {
      const authoredPosts = await db
        .select({
          slug: posts.slug,
          title: posts.title,
          excerpt: posts.excerpt,
          bodyHtml: posts.bodyHtml,
          coverKey: posts.coverKey,
          isFeatured: posts.isFeatured,
          publishedAt: posts.publishedAt,
          categoryType: categories.type,
          categoryName: categories.name,
        })
        .from(posts)
        .innerJoin(categories, eq(posts.categoryId, categories.id))
        .where(eq(posts.authorId, matched.id))
        .orderBy(desc(posts.publishedAt))
        .limit(50);

      const articles: AuthorArticleSummary[] = authoredPosts.map((p) => {
        const pub = p.publishedAt ?? new Date();
        return {
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          category: p.categoryType,
          categoryLabel: p.categoryName,
          publishedAt: pub.toISOString().slice(0, 10),
          publishedLabel: formatDateId(pub),
          readMinutes: estimateReadMinutes(p.bodyHtml),
          imagePath: p.coverKey || '/images/hero-manuscript.jpg',
          featured: p.isFeatured,
        };
      });

      const distinctCats = new Set(articles.map((a) => a.categoryLabel));
      const totalReadMinutes = articles.reduce((sum, a) => sum + a.readMinutes, 0);

      return {
        source: 'database',
        slug: matched.username || slugifyAuthorName(matched.name),
        name: matched.name,
        titleRole: matched.titleRole || 'Kontributor & Peneliti Nahdlatut Turats',
        institution: matched.institution || 'Nahdlatut Turats Nusantara',
        bio:
          matched.bio ||
          `${matched.name} adalah kontributor dan peneliti khazanah keilmuan Islam Nusantara di platform Nahdlatut Turats.`,
        portraitUrl: matched.avatarKey || matched.image || '/images/portrait-ulama-1.jpg',
        isVerified:
          matched.isVerifiedAuthor ||
          (matched.role !== 'kontributor' && matched.role !== 'pembaca'),
        expertise:
          Array.isArray(matched.expertise) && matched.expertise.length > 0
            ? matched.expertise
            : ['Turats Nusantara', 'Kajian Kitab'],
        socialLinks: matched.socialLinks ?? {},
        joinedLabel: `Bergabung ${matched.createdAt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`,
        stats: {
          articleCount: articles.length,
          totalReadMinutes,
          categoriesCount: distinctCats.size,
        },
        articles,
      };
    }
  } catch {
    // Fall back gracefully to seed dossiers when DB is unavailable or pre-migration.
  }

  // Fallback to seed authors from WACANA_ARTICLES
  const seedArticles = WACANA_ARTICLES.filter(
    (a) => slugifyAuthorName(a.authorName) === normalizedSlug,
  );
  const seedDossier = SEED_AUTHOR_DOSSIERS[normalizedSlug];

  if (seedArticles.length === 0 && !seedDossier) {
    return null;
  }

  const first = seedArticles[0];
  const articles: AuthorArticleSummary[] = seedArticles.map((a) => ({
    slug: a.slug,
    title: a.title,
    excerpt: a.excerpt,
    category: a.category,
    categoryLabel: a.categoryLabel,
    publishedAt: a.publishedAt,
    publishedLabel: a.publishedLabel,
    readMinutes: a.readMinutes,
    imagePath: a.imagePath,
    featured: Boolean(a.featured),
  }));

  const distinctCats = new Set(articles.map((a) => a.categoryLabel));
  const totalReadMinutes = articles.reduce((sum, a) => sum + a.readMinutes, 0);

  return {
    source: 'fallback',
    slug: normalizedSlug,
    name: seedDossier?.name ?? first?.authorName ?? 'Penulis Nahdlatut Turats',
    titleRole: seedDossier?.titleRole ?? first?.authorRole ?? 'Kontributor Nahdlatut Turats',
    institution: seedDossier?.institution ?? 'Nahdlatut Turats Nusantara',
    bio:
      seedDossier?.bio ??
      'Penulis dan peneliti khazanah manuskrip serta jaringan sanad keilmuan ulama Nusantara.',
    portraitUrl: seedDossier?.portraitUrl ?? first?.authorPortrait ?? '/images/portrait-ulama-1.jpg',
    isVerified: seedDossier?.isVerified ?? true,
    expertise: seedDossier?.expertise ?? ['Turats Nusantara', 'Filologi', 'Sanad Keilmuan'],
    socialLinks: seedDossier?.socialLinks ?? {},
    joinedLabel: seedDossier?.joinedLabel ?? 'Tim Kontributor',
    stats: {
      articleCount: articles.length,
      totalReadMinutes,
      categoriesCount: distinctCats.size,
    },
    articles,
  };
}
