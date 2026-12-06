import SocialCard from "@/components/social/SocialCard";
import type { SocialPostData } from "@/components/social/types";
import type { findSocialPosts } from "@/components/social/SocialMediaCatalog";

type Row = Awaited<ReturnType<typeof findSocialPosts>>[number];

/** Kartu `/sosmed`: baris `SocialMedia` + relasi → `SocialCard`. */
export default function SosmedCard({ row: p }: { row: Row }) {
  const post: SocialPostData = {
    id: p.id, title: p.title, platform: p.platform, videoId: p.videoId,
    embedUrl: p.embedUrl, coverUrl: p.coverUrl, caption: p.caption, author: p.author,
  };
  const bookLink = p.book ? { id: p.book.id, title: p.book.title, slug: p.book.slug, tabSlug: "e-book" } : undefined;
  const docLink = p.documentation ? { id: p.documentation.id, title: p.documentation.title } : undefined;
  const articleLink = p.article ? { id: p.article.id, title: p.article.title, slug: p.article.slug } : undefined;
  return <SocialCard post={post} book={bookLink} documentation={docLink} article={articleLink} />;
}
