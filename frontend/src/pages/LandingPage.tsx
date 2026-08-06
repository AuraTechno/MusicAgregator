import { Header } from "../components/layout/Header";
import { Footer } from "../components/layout/Footer";
import { FeatureCard } from "../components/FeatureCard";
import { FadeUp } from "../components/motion/FadeUp";
import { ButtonLink } from "../components/ui/Button";
import { AnalyticsIcon, RoyaltyIcon, UploadIcon } from "../components/icons";
import styles from "./LandingPage.module.css";

const features = [
  {
    icon: <UploadIcon size={24} />,
    title: "Мгновенная загрузка",
    description: "Загружайте аудио и обложки за секунды — без сжатия и потери качества.",
  },
  {
    icon: <RoyaltyIcon size={24} />,
    title: "Честные роялти",
    description: "Прозрачные отчёты и выплаты — вы всегда видите, сколько зарабатываете.",
  },
  {
    icon: <AnalyticsIcon size={24} />,
    title: "Продвинутая аналитика",
    description: "Стримы, слушатели и география по каждому релизу в реальном времени.",
  },
];

export function LandingPage() {
  return (
    <div className={styles.page}>
      <Header />

      <section className={styles.hero}>
        <FadeUp>
          <h1 className={styles.title}>
            Your Sound. <span className={styles.accent}>Global Distribution.</span>
          </h1>
          <p className={styles.subtitle}>
            Доставляйте музыку на все стриминговые площадки мира и получайте честные
            выплаты за каждый стрим.
          </p>
          <ButtonLink to="/auth?tab=register" className={styles.cta}>
            Начать
          </ButtonLink>
        </FadeUp>
      </section>

      <section className={styles.features}>
        {features.map((feature, index) => (
          <FadeUp key={feature.title} delay={index * 0.1}>
            <FeatureCard
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
            />
          </FadeUp>
        ))}
      </section>

      <Footer />
    </div>
  );
}