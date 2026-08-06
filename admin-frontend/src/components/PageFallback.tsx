import { Skeleton } from "./Skeleton";
import styles from "./PageFallback.module.css";

export function PageFallback() {
  return (
    <div className={styles.fallback}>
      <div className={styles.lines}>
        <Skeleton width={176} height={26} />
        <Skeleton width={260} height={14} />
      </div>
      <div className={styles.cards}>
        {[0, 1, 2].map((index) => (
          <div key={index} className={styles.card}>
            <Skeleton width={44} height={44} radius={10} />
            <div className={styles.cardLines}>
              <Skeleton width="60%" height={16} />
              <Skeleton width="40%" height={13} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}