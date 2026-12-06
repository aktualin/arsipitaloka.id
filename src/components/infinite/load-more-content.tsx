"use server";

import ArticleCard from "@/components/articles/ArticleCard";
import { ARTICLE_TYPES, findArticles, type ArticleType } from "@/components/articles/ArticleCatalog";
import {
  EngagementCard,
  findSocialPosts,
  SOCIAL_PLATFORMS,
  type SocialPlatform,
} from "@/components/social/SocialMediaCatalog";
import { findTiktokPosts, TikTokCard } from "@/components/social/TikTokCatalog";
import SosmedCard from "@/components/social/SosmedCard";
import { YoutubeTile } from "@/components/news/YoutubeBand";
import { DocumentationCard, findDocs } from "@/components/home/DocumentationSection";
import type { InfiniteChunk } from "@/components/InfiniteList";
import { INFINITE_PAGE_SIZE, parseOffset } from "@/lib/pagination";

/*
 * Server action infinite scroll untuk konten publik (artikel, media sosial,
 * TikTok). Argumen datang dari klien, jadi selalu divalidasi terhadap
 * daftar tertutup sebelum masuk query. Hanya data `published` yang dibaca.
 */

export async function loadMoreArticles(type: string, offset: number): Promise<InfiniteChunk> {
  if (!ARTICLE_TYPES.includes(type as ArticleType)) return { items: null, count: 0 };
  const rows = await findArticles(type as ArticleType, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((a) => <ArticleCard key={a.id} article={a} />) };
}

export async function loadMoreSocialPosts(platform: string, offset: number): Promise<InfiniteChunk> {
  const p = SOCIAL_PLATFORMS.includes(platform as SocialPlatform) ? (platform as SocialPlatform) : undefined;
  const rows = await findSocialPosts(p, parseOffset(offset), INFINITE_PAGE_SIZE);
  return {
    count: rows.length,
    items: rows.map((post) => (
      <EngagementCard key={post.id} post={post} bookTabSlug={post.book ? "e-book" : null} />
    )),
  };
}

export async function loadMoreTiktokPosts(offset: number): Promise<InfiniteChunk> {
  const rows = await findTiktokPosts(parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((post) => <TikTokCard key={post.id} post={post} />) };
}

/** `/social` — semua platform, kartu `SocialCard`. */
export async function loadMoreSosmed(offset: number): Promise<InfiniteChunk> {
  const rows = await findSocialPosts(undefined, parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((p) => <SosmedCard key={p.id} row={p} />) };
}

/** Band YouTube di `/news-and-views`. */
export async function loadMoreYoutube(offset: number): Promise<InfiniteChunk> {
  const rows = await findSocialPosts("youtube", parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((p) => <YoutubeTile key={p.id} post={p} />) };
}

/** Section dokumentasi (beranda & `/news-and-views`). */
export async function loadMoreDocs(offset: number): Promise<InfiniteChunk> {
  const rows = await findDocs(parseOffset(offset), INFINITE_PAGE_SIZE);
  return { count: rows.length, items: rows.map((d) => <DocumentationCard key={d.id} doc={d} />) };
}
