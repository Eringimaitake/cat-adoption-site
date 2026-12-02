import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  supabase,
  formatGender,
  formatTestResult,
  hasTestResult,
  type Cat,
  CAT_STATUS_LABEL,
  CAT_STATUS_BADGE,
} from "@/lib/supabase";
import { baseOG } from "@/lib/og";
import PhotoGallery from "./PhotoGallery";
import AdoptionSection from "./AdoptionSection";
import CatStatsBar from "./CatStatsBar";

export const revalidate = 3600; // ISR: 1時間ごとにバックグラウンド再生成

export async function generateStaticParams() {
  const { data } = await supabase
    .from("cats")
    .select("id")
    .in("status", ["available", "trial"]);
  return (data ?? []).map((cat) => ({ id: String(cat.id) }));
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Gradient classes listed explicitly so Tailwind's scanner includes them
const COLOR_THEMES: Record<string, { from: string; to: string }> = {
  orange:      { from: "from-orange-100", to: "to-peach-light" },
  sky:         { from: "from-sky-100",    to: "to-sage-light"  },
  blue:        { from: "from-blue-50",    to: "to-paw-light"   },
  amber:       { from: "from-amber-100",  to: "to-orange-50"   },
  pink:        { from: "from-pink-100",   to: "to-paw-light"   },
  rose:        { from: "from-rose-100",   to: "to-peach-light" },
  yellow:      { from: "from-yellow-100", to: "to-orange-50"   },
  amber_light: { from: "from-amber-50",   to: "to-yellow-50"   },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await supabase
    .from("cats")
    .select("name, description, image_url, age, gender, personality, location")
    .eq("id", Number(id))
    .single();

  const name = data?.name ?? "猫の詳細";

  let desc: string;
  let searchTitle: string;
  if (!data) {
    desc = "里親を募集している保護猫です。詳しいプロフィールをご覧ください。";
    searchTitle = "保護猫の詳細プロフィール";
  } else {
    const genderStr = data.gender ? formatGender(data.gender) : null;
    const ageGender = [data.age, genderStr].filter(Boolean).join("・");
    const intro = ageGender ? `${name}（${ageGender}）` : name;
    const body = data.personality?.trim()
      ? data.personality.trim().slice(0, 60)
      : data.description?.trim()
        ? data.description.trim().slice(0, 60)
        : null;
    const location = data.location
      ? `${data.location}在住の保護主が里親を募集しています`
      : "里親を募集しています";
    desc = [intro, body, location].filter(Boolean).join("。") + "。";
    searchTitle = data.location
      ? `${name}｜里親募集中の保護猫プロフィール・${data.location}在住の保護主より`
      : `${name}｜里親募集中の保護猫プロフィール`;
  }

  return {
    title: searchTitle,
    description: desc,
    alternates: {
      canonical: `${SITE_URL}/cats/${id}`,
    },
    openGraph: {
      ...baseOG,
      title: `${name}（里親募集中）`,
      description: desc,
      ...(data?.image_url && { images: [{ url: data.image_url, alt: name }] }),
    },
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-3xl border border-caramel-light shadow-sm overflow-hidden mb-5">
      <div className="px-6 py-3 border-b border-caramel-light/70 bg-ivory/60">
        <p className="text-xs font-semibold tracking-wide text-paw">{title}</p>
      </div>
      {children}
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-4 px-6 py-3 even:bg-ivory/40">
      <dt className="text-xs text-latte-light w-20 shrink-0">{label}</dt>
      <dd className="text-sm text-latte font-medium">{value}</dd>
    </div>
  );
}

type TriState = boolean | null;

function StatusBadge({
  value,
  trueLabel,
  falseLabel,
  trueIsGood,
}: {
  value: TriState;
  trueLabel: string;
  falseLabel: string;
  trueIsGood: boolean;
}) {
  if (value === null) {
    return (
      <span className="inline-flex items-center text-xs bg-latte-pale text-latte-light font-medium px-3 py-1 rounded-full">
        不明
      </span>
    );
  }
  const good = trueIsGood ? value : !value;
  const label = value ? trueLabel : falseLabel;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${
        good
          ? "bg-sage-light text-sage-dark"
          : "bg-amber-100 text-amber-700"
      }`}
    >
      {good ? "✓" : "–"} {label}
    </span>
  );
}

// FIV / FeLV の検査結果バッジ。値は boolean ではなく文字列なので StatusBadge は使わない。
function TestResultBadge({ value }: { value: string | null }) {
  const { label, tone } = formatTestResult(value);

  if (tone === "unknown") {
    return (
      <span className="inline-flex items-center text-xs bg-latte-pale text-latte-light font-medium px-3 py-1 rounded-full">
        {label}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${
        tone === "negative"
          ? "bg-sage-light text-sage-dark"
          : "bg-amber-100 text-amber-700"
      }`}
    >
      {tone === "negative" ? "✓" : "※"} {label}
    </span>
  );
}

function ConditionBadge({ value }: { value: TriState }) {
  if (value === null) {
    return (
      <span className="inline-flex items-center text-xs bg-latte-pale text-latte-light font-medium px-3 py-1 rounded-full">
        不明
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${
        value
          ? "bg-sage-light text-sage-dark"
          : "bg-peach-light text-peach-dark"
      }`}
    >
      {value ? "✓ 可" : "✕ 不可"}
    </span>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default async function CatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) notFound();

  const [{ data, error }, { data: imageRows }] = await Promise.all([
    supabase.from("cats").select("*").eq("id", numId).single(),
    supabase
      .from("cat_images")
      .select("image_url")
      .eq("cat_id", numId)
      .order("sort_order", { ascending: true }),
  ]);

  if (error || !data) notFound();

  const cat = data as Cat;
  const images =
    imageRows && imageRows.length > 0
      ? imageRows.map((row) => row.image_url)
      : cat.image_url
        ? [cat.image_url]
        : [];
  const { from, to } = COLOR_THEMES[cat.color_theme] ?? COLOR_THEMES.orange;

  const hasProfile = cat.breed !== null || cat.location !== null;
  const hasPersonality = !!cat.personality?.trim();
  const hasRescueStory = !!cat.rescue_story?.trim();
  const hasHealth =
    cat.has_vaccine !== null ||
    cat.is_neutered !== null ||
    hasTestResult(cat.fiv_status) ||
    hasTestResult(cat.felv_status);
  const hasConditions =
    cat.single_applicant_allowed !== null ||
    cat.elderly_applicant_allowed !== null;

  return (
    <>
      {/* Back link */}
      <div className="max-w-2xl mx-auto px-4 pt-6">
        <Link
          href="/cats"
          className="inline-flex items-center gap-1 text-sm text-latte-light hover:text-peach transition-colors"
        >
          ← 猫一覧に戻る
        </Link>
      </div>

      {/* Photo gallery */}
      <div className="max-w-3xl mx-auto px-4 mt-4">
        <PhotoGallery
          images={images}
          catName={cat.name}
          emoji={cat.emoji}
          colorTheme={cat.color_theme}
          coverFocusX={cat.cover_focus_x}
          coverFocusY={cat.cover_focus_y}
        />
      </div>

      <section className="max-w-2xl mx-auto px-4 py-8">
        {/* ── Name header ── */}
        <div className="mb-5">
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <h1 className="text-3xl font-bold text-latte">{cat.name}</h1>
            {/* Status badge */}
            <span
              className={`text-sm font-bold px-3 py-1 rounded-full ${
                CAT_STATUS_BADGE[cat.status ?? "available"] ?? CAT_STATUS_BADGE.available
              }`}
            >
              {CAT_STATUS_LABEL[cat.status ?? "available"] ?? "募集中"}
            </span>
            <span className="bg-caramel-light text-latte text-sm font-medium px-3 py-1 rounded-full">
              {cat.age}
            </span>
            <span
              className={`bg-gradient-to-r ${from} ${to} text-latte text-sm font-medium px-3 py-1 rounded-full`}
            >
              {formatGender(cat.gender)}
            </span>
            {cat.location && (
              <span className="flex items-center gap-1 text-sm text-latte-light">
                <span>📍</span>
                {cat.location}
              </span>
            )}
          </div>

          {/* Views & favorites (ブラウザ側で取得・加算) */}
          <CatStatsBar catId={cat.id} />

          {/* Rescuer */}
          <p className="text-sm text-latte-light mb-3">
            保護主: <span className="font-medium text-latte">{cat.rescuer_name ?? "運営事務局"}</span>
          </p>

          {/* Tags */}
          {cat.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {cat.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-sm bg-paw-light text-paw font-medium px-3 py-1 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ── Profile info ── */}
        {hasProfile && (
          <SectionCard title="プロフィール">
            <dl className="divide-y divide-caramel-light/40">
              <ProfileRow label="種類" value={cat.breed} />
              <ProfileRow label="所在地" value={cat.location} />
            </dl>
          </SectionCard>
        )}

        {/* ── Personality ── */}
        {hasPersonality && (
          <SectionCard title="性格">
            <p className="px-6 py-5 text-latte text-sm leading-relaxed whitespace-pre-wrap">
              {cat.personality}
            </p>
          </SectionCard>
        )}

        {/* ── Health info ── */}
        {hasHealth && (
          <SectionCard title="健康情報">
            <div className="grid grid-cols-2 gap-px bg-caramel-light/40 divide-caramel-light/40">
              {/* has_vaccine */}
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">ワクチン</p>
                <StatusBadge
                  value={cat.has_vaccine}
                  trueLabel="接種済み"
                  falseLabel="未接種"
                  trueIsGood={true}
                />
              </div>

              {/* is_neutered */}
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">去勢・避妊</p>
                <StatusBadge
                  value={cat.is_neutered}
                  trueLabel="手術済み"
                  falseLabel="未手術"
                  trueIsGood={true}
                />
              </div>

              {/* fiv_status */}
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">猫エイズ (FIV)</p>
                <TestResultBadge value={cat.fiv_status} />
              </div>

              {/* felv_status */}
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">猫白血病 (FeLV)</p>
                <TestResultBadge value={cat.felv_status} />
              </div>
            </div>
          </SectionCard>
        )}

        {/* ── Rescue story ── */}
        {hasRescueStory && (
          <SectionCard title="保護の経緯">
            <p className="px-6 py-5 text-latte text-sm leading-relaxed whitespace-pre-wrap">
              {cat.rescue_story}
            </p>
          </SectionCard>
        )}

        {/* ── Applicant conditions ── */}
        {hasConditions && (
          <SectionCard title="応募条件">
            <div className="grid grid-cols-2 gap-px bg-caramel-light/40">
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">単身者の応募</p>
                <ConditionBadge value={cat.single_applicant_allowed} />
              </div>
              <div className="bg-white px-5 py-4">
                <p className="text-xs text-latte-light mb-2">高齢者の応募</p>
                <ConditionBadge value={cat.elderly_applicant_allowed} />
              </div>
            </div>
          </SectionCard>
        )}

        {/* ── Adoption CTA ── */}
        <AdoptionSection catName={cat.name} status={cat.status} />
      </section>

      {/* ItemPage 構造化データ */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemPage",
            name: `${cat.name}（里親募集中）`,
            description: cat.description ?? `${cat.name}は里親を募集している保護猫です。`,
            url: `${SITE_URL}/cats/${cat.id}`,
            ...(cat.image_url && { image: cat.image_url }),
            breadcrumb: {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "ホーム",     item: SITE_URL },
                { "@type": "ListItem", position: 2, name: "猫を探す",   item: `${SITE_URL}/cats` },
                { "@type": "ListItem", position: 3, name: cat.name,     item: `${SITE_URL}/cats/${cat.id}` },
              ],
            },
          }),
        }}
      />
    </>
  );
}
