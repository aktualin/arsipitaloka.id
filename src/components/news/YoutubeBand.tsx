import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import SocialEmbedPlayer from "@/components/social/SocialEmbedPlayer";
import InfiniteList from "@/components/InfiniteList";
import { findSocialPosts } from "@/components/social/SocialMediaCatalog";
import { loadMoreYoutube } from "@/components/infinite/load-more-content";
import { INFINITE_PAGE_SIZE } from "@/lib/pagination";

/**
 * Band video YouTube di halaman News & Views.
 *
 * Menampilkan postingan media sosial berplatform `youtube` yang tayang.
 * 5 video pertama dirender server, sisanya dimuat per 5 saat di-scroll
 * (`InfiniteList` + `loadMoreYoutube`). Komponen luar (sinkron) membungkus
 * `<Suspense>`; isi dinamis memakai `connection()`.
 *
 * `searchParams` tidak dipakai lagi (dulu `ytPage`/`ytPer`), prop-nya tetap
 * diterima supaya pemanggil tidak perlu diubah.
 */
export default function YoutubeBand(_props: { searchParams?: Promise<unknown> }) {
  return (
    <Suspense fallback={<YoutubeBandFallback />}>
      <YoutubeBandContent />
    </Suspense>
  );
}

function YoutubeBandFallback() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-12 md:px-10">
      <p className="text-sm text-neutral-500">Memuat video…</p>
    </section>
  );
}

async function YoutubeBandContent() {
  await connection();

  const where = { published: true, platform: "youtube" } as const;
  const [total, posts] = await Promise.all([
    prisma.socialMedia.count({ where }),
    findSocialPosts("youtube", 0, INFINITE_PAGE_SIZE),
  ]);

  // Kalau belum ada video YouTube, band ini tidak dirender (seperti semula).
  if (total === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-12 md:px-10">
      <header className="border-b border-neutral-200 pb-4">
        <p className="text-sm font-medium text-maroon">Tonton</p>
        <h2 className="font-heading mt-1 text-2xl font-bold text-black md:text-3xl">
          Video YouTube
        </h2>
      </header>

      <div className="mt-6">
        <InfiniteList
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          initialCount={posts.length}
          total={total}
          loadMore={loadMoreYoutube}
          label="video"
        >
          {posts.map((post) => (
            <YoutubeTile key={post.id} post={post} />
          ))}
        </InfiniteList>
      </div>
    </section>
  );
}

/** Satu video di band YouTube. */
export function YoutubeTile({
  post,
}: {
  post: {
    title: string;
    platform: string;
    videoId: string;
    embedUrl: string | null;
    coverUrl: string | null;
    caption: string | null;
    author: string | null;
  };
}) {
  return (
    <div className="min-w-0">
      <SocialEmbedPlayer
        platform={post.platform}
        videoId={post.videoId}
        embedUrl={post.embedUrl}
        title={post.title}
        author={post.author}
        caption={post.caption}
        poster={post.coverUrl}
        defer
        showOverlay={false}
      />
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-black">
        {post.title}
      </h3>
      {post.author ? (
        <p className="mt-1 text-xs text-neutral-500">oleh {post.author}</p>
      ) : null}
    </div>
  );
}
