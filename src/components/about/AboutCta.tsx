import NewsletterForm from "@/components/home/NewsletterForm";
import Reveal from "@/components/ui/Reveal";

/**
 * Ajakan berlangganan di halaman `/about` — form newsletter sungguhan
 * (`POST /api/newsletter/subscribe`), bukan lagi gambar dengan form tiruan.
 *
 * Teks judul/subjudul mengikuti desain apa adanya (termasuk ejaan di PDF).
 */
export default function AboutCta() {
  return (
    <section id="cta" className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-panel bg-maroon-dark px-6 py-14 text-center text-white shadow-pop sm:px-12 sm:py-16">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                "radial-gradient(60% 100% at 50% 0%, color-mix(in srgb, var(--color-maroon) 75%, transparent) 0%, transparent 70%)",
            }}
          />
          <h2 className="font-heading mx-auto max-w-3xl text-balance text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
            Dont Miss Out - Millions Have Joined PITALOKA!
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/80 sm:text-lg">
            Join the PIITALOKA today and be part of the milliions who have already
            embraced a brigter future
          </p>
          <div className="mx-auto mt-8 max-w-md text-left">
            <NewsletterForm
              placeholder="Your email address"
              buttonLabel="Submit"
              consentText="Dengan mengirim email, Anda setuju menerima kabar terbaru dari Pitaloka."
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
