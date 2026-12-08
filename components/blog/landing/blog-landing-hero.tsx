import enter from "@/components/blog/blog-enter.module.css";
import { SafeImage } from "@/components/ui/safe-image";
import styles from "./blog-landing.module.css";

type BlogLandingHeroProps = {
  imageSrc: string;
};

export function BlogLandingHero({ imageSrc }: BlogLandingHeroProps) {
  return (
    <section
      className={`${styles.hero} ${enter.enter}`}
      style={{ animationDelay: "0.04s" }}
      aria-label="블로그"
    >
      <h1 className="sr-only">블로그</h1>
      <SafeImage
        src={imageSrc}
        alt=""
        fill
        priority
        sizes="(max-width: 1120px) 100vw, 1120px"
        className={`${styles.heroMedia} ${styles.heroMediaMotion}`}
      />
      <div className={styles.heroOverlay} aria-hidden />
    </section>
  );
}
