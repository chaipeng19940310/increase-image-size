import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq, FaqFigure, Sections, type FaqItem, type Section } from "./ContentBlocks";
import { Section as LayoutSection } from "@/components/Layout";
import type { NativeRouteProps } from "./registry";

const media = "/images/resolution-guide";
const examples = [
  { file: "input", width: 360, height: 240, label: "Input JPEG", alt: "Original framing of the red kitten photo" },
  { file: "proportional", width: 1080, height: 720, label: "Height only: 720", alt: "The whole kitten photo enlarged to 1080 × 720 with the original framing intact" },
  { file: "crop", width: 720, height: 720, label: "Width and height: 720", alt: "Square 720 × 720 crop of the kitten photo with the sides removed" },
];

export function IncreaseResolutionOfImagePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = (content.sections ?? []) as Section[];
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main">
        <section className="ss-hero ss-hero-flat" aria-labelledby="resolution-title">
          <div className="ss-hero-inner">
            <div className="ss-hero-head">
              <h1 id="resolution-title">{content.h1}</h1>
              <p className="ss-hero-lead">{renderCopy(content.heroText)}</p>
              {cta ? <p><a className="ss-primary" href={cta.href}>{cta.label}</a></p> : null}
            </div>
          </div>
        </section>
        <Sections sections={sections.slice(0, 1)} headingIds={{ "what-it-returns": "two-different-numbers" }} />
        <LayoutSection
          id="what-the-tool-changes"
          title={<span id="resolution-demo-title">See what changes in each output</span>}
          lead="Both results below come from running this actual 360 × 240 px JPEG through the homepage tool and opening the downloaded files."
        >
          <ul>
            <li>
              <strong>Height only: 720</strong> — leaving width blank returns the whole picture at
              1080 × 720 px (720 ÷ 240 = 3, so 360 × 3 = 1080).
            </li>
            <li>
              <strong>Width and height: 720</strong> — entering 720 for both returns a 720 × 720 px
              crop of the middle.
            </li>
          </ul>
          <p>
            The tool scales one side proportionally or crops to an exact width and height, and the
            pixel dimensions it prints before the download are the numbers to check against the
            form.
          </p>
            <div className="resolution-examples">
              {examples.map(({ file, width, height, label, alt }) => (
                <figure key={file}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${media}/${file}.jpg`} width={width} height={height} alt={alt} loading="lazy" />
                  <figcaption>{label}: {width} × {height} px</figcaption>
                </figure>
              ))}
            </div>
            <figure className="resolution-video">
              <video controls playsInline preload="none" poster={`${media}/input.jpg`} width={960} height={540} aria-label="Silent demo comparing the input and both homepage outputs">
                <source src={`${media}/demo.mp4`} type="video/mp4" />
              </video>
              <figcaption>Silent demo: start with the 360 × 240 JPEG. Set width to 720 and leave height blank for 720 × 480. Enter 720 in both fields for a 720 × 720 square crop. Check the actual pixel dimensions in the result before downloading.</figcaption>
            </figure>
            <p>Photo: <a href="https://commons.wikimedia.org/wiki/File:Red_Kitten_01.jpg">Red Kitten 01</a> by Mathias Erhart. The original was resized to 360 × 240; the tool then enlarged it with and without cropping. The adapted images and video are licensed under <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>.</p>
        </LayoutSection>
        <Sections sections={sections.slice(1)} headingIds={{
          "what-enlarging-pixels-does-not-do": "what-not-to-expect",
          "worked-example": "when-higher-resolution-is-the-real-fix",
        }} />
        <section className="band" id="related-guides">
          <div className="wrap">
            <p>
              If the job is a minimum file size rather than more pixels, the guide to{" "}
              <Link href="/increase-image-size-in-kb/">increasing image size in KB</Link>{" "}
              covers the byte side; for a form that asks for a minimum in megapixels rather than
              pixels on one side, see{" "}
              <Link href="/how-to-make-images-bigger/">how to increase the megapixels of a picture</Link>;
              for a bigger picture that still looks clean at its new size, see{" "}
              <Link href="/image-enlarger-without-losing-quality/">image enlarger without losing quality</Link>.
            </p>
          </div>
        </section>
        <Faq items={(content.faq ?? []) as FaqItem[]} heading={t.faqHeading} figure={<FaqFigure />} />
      </main>
      <SiteFooter config={config} path={route.path} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
