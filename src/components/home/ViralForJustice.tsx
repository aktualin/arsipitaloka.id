import Image from "next/image";
import { cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/site-settings";
import { tiktokEmbedUrl, tiktokVideoUrl } from "@/lib/tiktok";
import { sanitizeRichText, RICH_TEXT_CLASS } from "@/lib/sanitize-html";
import { isDataUrl } from "@/lib/file-to-data-url";

/**
 * Slot kartu miring pada section #ViralForJustice (sesuai desain PDF).
 */
const SLOTS = [
  {
    className:
      "absolute left-0 top-4 h-[300px] w-[70%] -rotate-3 overflow-hidden rounded-card opacity-70 shadow-card-hover",
  },
  {
    className:
      "absolute right-0 top-4 h-[300px] w-[70%] rotate-3 overflow-hidden rounded-card opacity-70 shadow-card-hover",
  },
  {
    className:
      "absolute inset-x-8 top-0 h-[360px] overflow-hidden rounded-card shadow-pop ring-1 ring-black/5",
  },
] as const;

export default async function ViralForJustice() {
  "use cache";
  cacheTag("content");

  const [settings, posts] = await Promise.all([
    getSettings(),
    prisma.tiktokPost.findMany({
      where: { published: true },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      take: 3,
      select: { id: true, videoId: true, title: true, author: true },
    }),
  ]);

  const socials = [
    { label: "TikTok", href: settings["company.social.tiktok"] },
    { label: "YouTube", href: settings["company.social.youtube"] },
    { label: "Instagram", href: settings["company.social.instagram"] },
  ];

  const image = settings["home.viral.image"];

  return (
    <section className="bg-surface py-16 lg:py-20">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 md:grid-cols-2 md:gap-14 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-maroon">
            {settings["home.viral.eyebrow"]}
          </p>
          <h2 className="font-heading mt-2 text-balance text-3xl font-bold leading-tight text-ink lg:text-4xl">
            {settings["home.viral.title"]}
            <br />
            {settings["home.viral.subtitle"]}
          </h2>
          <div
            className={`mt-5 text-base leading-relaxed text-ink-soft ${RICH_TEXT_CLASS}`}
            dangerouslySetInnerHTML={{
              __html: sanitizeRichText(settings["home.viral.body"]),
            }}
          />
          <ul className="mt-7 flex flex-wrap items-center gap-2.5">
            {socials.map((social) => (
              <li key={social.label}>
                {social.href ? (
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-medium text-ink transition-colors hover:border-maroon/40 hover:bg-maroon-50 hover:text-maroon"
                  >
                    {social.label}
                  </a>
                ) : (
                  <span className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-medium text-ink-mute">
                    {social.label}
                  </span>
                )}
              </li>
            ))}
          </ul>

        </div>

        <div className="relative mx-auto h-[360px] w-full max-w-sm">
          {SLOTS.map((slot, index) => {
            const post = posts[index];

            return (
              <div key={slot.className} className={slot.className}>
                {post ? (
                  <>
                    <iframe
                      src={tiktokEmbedUrl(post.videoId)}
                      title={post.title}
                      className="h-full w-full border-0"
                      loading="lazy"
                      allow="encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                    <a
                      href={tiktokVideoUrl(post.videoId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2 text-xs font-medium text-white"
                    >
                      <span className="line-clamp-2">{post.title}</span>
                      {post.author ? (
                        <span className="block text-[10px] text-white/70">
                          {post.author}
                        </span>
                      ) : null}
                    </a>
                  </>
                ) : (
                  <Image
                    src={image}
                    alt="#ViralForJustice"
                    fill
                    sizes="(max-width: 768px) 70vw, 320px"
                    unoptimized={isDataUrl(image)}
                    className="object-cover"
                  />
                )}
              </div>
            );
          })}
          <div className="absolute -bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-maroon-200" />
            <span className="h-1.5 w-4 rounded-full bg-maroon-dark" />
            <span className="h-1.5 w-1.5 rounded-full bg-maroon-200" />
          </div>
        </div>
      </div>
    </section>
  );
}
